"""Extracts authentic 3D fruit fly nervous system anatomy and connectivity from MaleCNS v1.0.

Produces an optimized JSON dataset for Three.js point-cloud and neural connection
rendering, with:
- Brain structures on the left (Optic lobes, Central complex, Mushroom body, Antennal lobe).
- Horizontal nerve cord extending to the right with thoracic and abdominal ganglia (T1, T2, T3, A1-A8).
- Fine synaptic connection lines connecting visual, descending, and motor systems.
- Categorization into 8 canonical populations.
"""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import pyarrow.feather as feather
from scipy import sparse

DATA_DIR = Path("data/malecns_v1")
ANN_FILE = DATA_DIR / "body-annotations-male-cns-v1.0-minconf-0.5.feather"
BRAIN_NPZ = Path("data/malecns_brain.npz")
OUT_PATHS = [
    Path("docs/live/cns_data.json"),
    Path("src/flydrones/viz/static/cns_data.json"),
]


def build_cns_3d(max_total_neurons: int = 14000) -> dict:
    print(f"Reading annotations from {ANN_FILE}...")
    ann = feather.read_table(ANN_FILE).to_pandas()

    # Match build_malecns filtering
    keep = (
        ann["bodyId"].notna()
        & ann["superclass"].notna()
        & (ann["superclass"].astype(str) != "")
        & (~ann["status"].astype(str).isin(["Glia"]))
    )
    ann = ann[keep].reset_index(drop=True)
    n_total = len(ann)
    print(f"Total valid neurons in connectome: {n_total:,}")

    # Load sparse connectome weights
    z = np.load(BRAIN_NPZ, allow_pickle=False)
    W = sparse.csc_matrix((z["data"], z["indices"], z["indptr"]), shape=tuple(z["shape"]))

    types = ann["type"].fillna("").astype(str)
    classes = ann["class"].fillna("").astype(str)
    superclasses = ann["superclass"].fillna("").astype(str)
    subclasses = ann["subclass"].fillna("").astype(str)
    neuromeres = ann["somaNeuromere"].fillna("").astype(str)
    nerves = ann["entryNerve"].fillna("").astype(str)

    # Coalesce sides
    soma_s = ann["somaSide"].fillna("").astype(str).replace("", np.nan)
    root_s = ann["rootSide"].fillna("").astype(str)
    sides = soma_s.fillna(root_s).fillna("").astype(str).str.upper().str[:1].replace({"N": "", "U": ""})

    # Define the 8 canonical population categories
    cat_masks = {
        "Optic lobes": (
            superclasses.isin(["ol_intrinsic", "ol_sensory", "visual_projection"])
            | (classes == "visual")
            | types.str.startswith(("T4", "T5", "LPLC", "LC", "R1-R6"))
        ),
        "Mushroom body": (
            classes.isin(["Kenyon_Cell", "MBON", "DAN"])
            | types.str.startswith(("KC", "MBON", "PAM", "PPL1"))
        ),
        "Central complex": (
            (classes == "CX")
            | types.str.startswith(("EPG", "PEG", "PEN", "PFN", "FB", "EB", "NO", "AB"))
        ),
        "Descending neurons": (
            (superclasses == "descending_neuron")
            | types.str.startswith(("DNg", "DNp", "DNb", "DNd", "DNa"))
        ),
        "Leg neuropils": (
            (neuromeres.isin(["T1", "T2", "T3"]) & (superclasses == "vnc_motor") & (~types.str.contains("wing|haltere", case=False, na=False)))
            | classes.str.contains("proprioceptive|tactile", case=False, na=False)
        ),
        "Antennal lobe": (
            classes.isin(["olfactory", "ALPN", "ALLN"])
            | types.str.startswith(("ORN", "mPN", "adPN", "lPN"))
        ),
        "Wing motor circuitry": (
            types.str.contains("wing|DNg02", case=False, na=False)
            | ((neuromeres == "T2") & (superclasses == "vnc_motor"))
        ),
        "Haltere-related populations": (
            (subclasses == "haltere")
            | types.str.contains("haltere|SApp|SNpp", case=False, na=False)
            | (nerves == "DMetaN")
        ),
    }

    cat_meta = [
        {"name": "Optic lobes", "color": "#00e5ff", "desc": "Motion detection (T4/T5), looming expansion (LPLC2/LC4), and visual processing"},
        {"name": "Mushroom body", "color": "#a855f7", "desc": "Kenyon cells and olfactory learning / state memory"},
        {"name": "Central complex", "color": "#facc15", "desc": "Internal compass (EPG), ring attractor, and spatial orientation"},
        {"name": "Descending neurons", "color": "#ff2a85", "desc": "Motor command pathways (DNg02 steering, DNp03 saccade, DNp01 giant fiber)"},
        {"name": "Leg neuropils", "color": "#94a3b8", "desc": "Prothoracic, mesothoracic, and metathoracic leg motor centers"},
        {"name": "Antennal lobe", "color": "#38bdf8", "desc": "Olfactory glomeruli and sensory projection circuits"},
        {"name": "Wing motor circuitry", "color": "#10b981", "desc": "Mesothoracic flight motor circuits and wing power steering"},
        {"name": "Haltere-related populations", "color": "#f97316", "desc": "Metathoracic gyroscopic mechanosensory afferents for yaw damping"},
    ]

    # Target sampling quotas for visual balance
    cat_quotas = {
        "Optic lobes": 4200,
        "Mushroom body": 1400,
        "Central complex": 1200,
        "Descending neurons": 1322,  # Keep 100%
        "Leg neuropils": 1600,
        "Antennal lobe": 1300,
        "Wing motor circuitry": 204,  # Keep 100%
        "Haltere-related populations": 1420,  # Keep 100%
    }

    rng = np.random.default_rng(42)
    selected_indices = []
    cat_assigned = np.full(n_total, -1, dtype=np.int32)

    for cat_idx, (cat_name, mask_series) in enumerate(cat_masks.items()):
        indices = np.flatnonzero(mask_series.to_numpy())
        quota = cat_quotas[cat_name]
        if len(indices) <= quota:
            chosen = indices
        else:
            chosen = rng.choice(indices, size=quota, replace=False)
        selected_indices.extend(chosen)
        cat_assigned[chosen] = cat_idx

    selected_indices = np.unique(selected_indices)
    print(f"Sampled {len(selected_indices):,} representative neurons across 8 categories.")

    # Compute 3D Coordinates
    # Coordinate system:
    # X (horizontal): Brain (anterior) on LEFT (-), VNC (posterior) on RIGHT (+)
    # Y (vertical): Dorsoventral (ventral down, dorsal up)
    # Z (depth): Bilateral left-right symmetry
    coords = np.zeros((len(selected_indices), 3), dtype=np.float32)

    soma_locs = ann["somaLocation"].to_numpy()
    remap = {old_idx: new_idx for new_idx, old_idx in enumerate(selected_indices)}

    for new_idx, orig_idx in enumerate(selected_indices):
        loc = soma_locs[orig_idx]
        side = sides.iloc[orig_idx]
        side_sign = -1.0 if side == "L" else (1.0 if side == "R" else (1.0 if rng.random() > 0.5 else -1.0))

        if isinstance(loc, (np.ndarray, list)) and len(loc) == 3:
            orig_x, orig_y, orig_z = float(loc[0]), float(loc[1]), float(loc[2])
            # Scale into Three.js world space
            # orig_z: 10,000..135,000 -> horizontal screen X: -4.5 to +4.5
            sx = (orig_z - 75000.0) / 13000.0
            # orig_y: 5,000..69,000 -> vertical screen Y: -1.8 to +1.8
            sy = -(orig_y - 35000.0) / 13000.0
            # orig_x: 2,000..94,000 -> depth screen Z: -2.8 to +2.8
            sz = (orig_x - 48500.0) / 13000.0
        else:
            # Deterministic, anatomically grounded placement for peripheral afferents without segmented somas
            cat_id = cat_assigned[orig_idx]
            jitter = rng.standard_normal(3) * 0.12
            if cat_id == 7:  # Haltere: enters via DMetaN into Metathoracic T3 ganglion
                sx = 3.65 + jitter[0] * 0.5
                sy = -1.55 + jitter[1] * 0.4
                sz = side_sign * (0.85 + abs(jitter[2]) * 0.5)
            elif cat_id == 0:  # Photoreceptors R1-R6: outer retina/lamina of optic lobe
                sx = -3.85 + jitter[0] * 0.6
                sy = 0.15 + jitter[1] * 0.9
                sz = side_sign * (2.4 + abs(jitter[2]) * 0.5)
            elif cat_id == 4:  # Leg neuropils: thoracic neuromeres T1, T2, T3
                neu = neuromeres.iloc[orig_idx]
                tx = 0.2 if neu == "T1" else (1.6 if neu == "T2" else 3.4)
                sx = tx + jitter[0] * 0.4
                sy = -1.35 + jitter[1] * 0.3
                sz = side_sign * (0.65 + abs(jitter[2]) * 0.4)
            elif cat_id == 5:  # Antennal lobe: anterior ventral brain
                sx = -4.1 + jitter[0] * 0.35
                sy = -0.85 + jitter[1] * 0.35
                sz = side_sign * (0.55 + abs(jitter[2]) * 0.35)
            else:
                sx = -3.2 + jitter[0] * 0.5
                sy = 0.0 + jitter[1] * 0.5
                sz = side_sign * (1.2 + abs(jitter[2]) * 0.5)

        coords[new_idx] = [round(float(sx), 3), round(float(sy), 3), round(float(sz), 3)]

    # Extract fine branching synaptic connection lines between sampled neurons
    print("Extracting synaptic connection network...")
    selected_set = set(selected_indices)
    W_sub = W.tocsr()

    lines = []
    # Find strong connections between sampled neurons
    for orig_pre in selected_indices:
        row_start = W_sub.indptr[orig_pre]
        row_end = W_sub.indptr[orig_pre + 1]
        posts = W_sub.indices[row_start:row_end]
        weights = W_sub.data[row_start:row_end]

        for orig_post, w in zip(posts, weights):
            if abs(w) >= 4 and orig_post in selected_set and orig_pre != orig_post:
                idx_a = remap[orig_pre]
                idx_b = remap[orig_post]
                # Distance cull: avoid long visual artifacts across empty space
                dist = np.linalg.norm(coords[idx_a] - coords[idx_b])
                if dist < 2.8:
                    lines.append([int(idx_a), int(idx_b)])
            if len(lines) >= 24000:
                break
        if len(lines) >= 24000:
            break

    print(f"Extracted {len(lines):,} neural connection lines.")

    # Build neuron objects
    neuron_list = []
    for new_idx, orig_idx in enumerate(selected_indices):
        c_id = int(cat_assigned[orig_idx])
        t_name = str(types.iloc[orig_idx]) or str(classes.iloc[orig_idx]) or "neuron"
        s = str(sides.iloc[orig_idx])
        neuron_list.append({
            "id": int(orig_idx),
            "p": coords[new_idx].tolist(),
            "c": c_id,
            "t": t_name,
            "s": s,
        })

    # Record total population counts from full MaleCNS
    for idx, cm in enumerate(cat_meta):
        cat_name = cm["name"]
        cm["total"] = int(cat_masks[cat_name].sum())

    output_data = {
        "version": "1.0",
        "dataset": "MaleCNS v1.0",
        "n_neurons": len(neuron_list),
        "n_lines": len(lines),
        "categories": cat_meta,
        "neurons": neuron_list,
        "lines": lines,
    }

    for p in OUT_PATHS:
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(json.dumps(output_data, separators=(",", ":")), encoding="utf-8")
        print(f"Saved 3D CNS dataset -> {p} ({p.stat().st_size / (1024*1024):.2f} MB)")

    return output_data


if __name__ == "__main__":
    build_cns_3d()
