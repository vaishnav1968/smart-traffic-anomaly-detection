# FLYBRAIN: Connectome-Driven Autonomous Flight Simulation

[![Python 3.10+](https://img.shields.io/badge/python-3.10%2B-10b981?style=flat-square&labelColor=080c14)](#)
[![License: MIT](https://img.shields.io/badge/license-MIT-00e5ff?style=flat-square&labelColor=080c14)](LICENSE)
[![Connectome: MaleCNS v1.0](https://img.shields.io/badge/connectome-MaleCNS%20v1.0-ff2a85?style=flat-square&labelColor=080c14)](https://storage.googleapis.com/flyem-male-cns/v1.0/connectome-data/flat-connectome)
[![Tests: 39 Passed](https://img.shields.io/badge/tests-39%20passed%20(100%25)-10b981?style=flat-square&labelColor=080c14)](#5-test-results)

**FLYBRAIN** is a computational neuroscience-inspired autonomous drone simulation platform. A virtual quadcopter is controlled in real time by a spiking neural model of the fruit fly (*Drosophila melanogaster*) central nervous system, built directly from the **MaleCNS v1.0** whole-brain and ventral nerve cord (VNC) connectome, and visualized in an interactive Three.js 3D research console.

```
Camera / 3D Virtual Arena
  ↓
Visual Feature Extraction (Optic Flow & Looming)
  ↓
Compound Eye & Sensory Stimulation (R1-R6, T4/T5, LPLC2, LC4, Haltere)
  ↓
Computational Connectome Simulation (166,700 neurons, 10.5M connections, LIF dynamics)
  ↓
Neural Activity & Motor Decoding (DNg02 steering, DNp03 saccade, DNp01 giant fiber)
  ↓
Drone Flight Controller & Safety Governor (Neural / Baseline APF / Manual)
  ↓
WebSocket Stream (20 Hz) → Three.js 3D CNS & Expandable Drone PIP Console
```

---

## 1. Quick Start

### Prerequisites & Setup

Install the package and dependencies (Python 3.10+):

```bash
pip install -e ".[data,vision,dev]"
```

Download and compile the MaleCNS v1.0 connectome (the `data/` directory is excluded from Git due to file size):

```bash
python main.py download malecns
python main.py build-brain --out data/malecns_brain.npz
python main.py calibrate --out readout_malecns.json
python tools/build_cns_3d.py
```

### Single-Command Launch

Launch the real-time **Three.js 3D Central Nervous System & Drone Flight Console**:

```bash
python main.py
```

This starts the unified Python HTTP + WebSocket simulation server (`http://localhost:8080` and `ws://localhost:8765`), runs the MaleCNS spiking LIF simulation and 3D drone physics engine, and opens the interactive console in your browser.

---

## 2. 3D Research Visualization Console

The primary web interface ([`docs/index.html`](docs/index.html) & [`docs/live/cns_app.js`](docs/live/cns_app.js)) streams live state from [`src/flydrones/viz/server.py`](src/flydrones/viz/server.py) (with automatic client-side fallback when opened standalone):

- **3D Fruit Fly Central Nervous System**: Renders **12,053 representative neurons** positioned using authentic `somaLocation` coordinates from MaleCNS v1.0 (brain structures on the left; thoracic/abdominal ventral nerve cord extending horizontally to the right) and **24,000 synaptic connection lines** with toggleable `UnrealBloomPass` glow (`GLOW: ON/OFF`) and sparse active-set spike pulses.
- **Cluster Hover Inspection**: Hovering over neural clusters displays cell type, functional population category, anatomical locus, live firing rate (Hz), and MaleCNS body index.
- **8-Column Neural Population Legend**: Tracks live firing rates (Hz) and activity bars for `Optic lobes`, `Mushroom body`, `Central complex`, `Descending neurons`, `Leg neuropils`, `Antennal lobe`, `Wing motor circuitry`, and `Haltere-related populations`. Clicking any category isolates and focuses the camera on that population.
- **Dominant Behavior Readout**: Displays the live behavioral state (`SCANNING`, `TURNING LEFT`, `TURNING RIGHT`, `ASCENDING`, `DESCENDING`, `OBSTACLE RESPONSE`, `HOVERING`, or `GIANT FIBER ESCAPE`) derived directly from descending neural activity and controller telemetry.
- **Expandable Drone Flight PIP**: Floating 3D quadcopter viewport in the room/arena with **Minimize (`_`)**, **Standard (`□`)**, and **Maximize (`⛶`)** window modes, plus **Chase**, **Free Orbit**, and **Top-Down** cameras.
- **Live Performance Telemetry**: Bottom bar reports frontend **FPS**, neural **Real-Time Factor (RTF)**, active neuron percentage, altitude, speed, obstacle distance, and simulation status.

### Web Console Hotkeys

| Hotkey | Action | Description |
|---|---|---|
| `SPACE` | **Pause / Resume** | Toggle connectome and drone physics simulation |
| `R` | **Reset** | Reset drone coordinates, velocity, and neural history |
| `V` | **Cycle Drone View** | Cycle Drone PIP window size (`Normal` → `Maximized` → `Minimized`) |
| `C` | **Cycle Camera** | Cycle Drone PIP camera (`Chase` → `Free Orbit` → `Top-Down`) |
| `M` | **Cycle Control Mode** | Switch between `NEURAL`, `BASELINE` (APF), and `MANUAL` |
| `E` | **Cycle Environment** | Switch between `Bedroom` (6×6 m), `Arena` (8×8 m), and `Obstacle Course` (10×6 m) |
| `P` | **Poke Eye** | Inject motion stimulus into lobula plate (`LC4_L`) circuits |
| `S` | **Swat Looming** | Trigger looming stimulus to evoke giant fiber (`DNp01`) escape |
| `W`/`S`/`A`/`D`/`I`/`K` | **Manual Flight** | Forward/back, yaw, and climb/descend when in `MANUAL` mode |

*(Legacy Matplotlib/OpenCV dashboard mode via `python main.py --dash` also supports `N` Neural, `B` Baseline, `M` Manual, `E` Environment, `R` Reset, `W/A/S/D/I/K` manual flight, and `Q` Quit.)*

---

## 3. Core Capabilities & Architecture

```
┌────────────────────────────────────────────────────────────────────────┐
│                               FLYBRAIN                                 │
├───────────────────┬───────────────────┬────────────────────────────────┤
│      SENSORS      │   NEURAL BRAIN    │       CONTROL & FLIGHT         │
│                   │                   │                                │
│ • Ray-Cast Camera │ • MaleCNS Connect │ • Calibrated Linear Readout    │
│ • Retina Ommatidia│ • LIF Dynamics    │ • Multi-Mode Selector          │
│ • Optic Flow (T4) │ • Neurotransmitters│  - Neural (MaleCNS LIF)       │
│ • Looming (LPLC2) │ • Sparse Matrix   │  - Baseline (APF Autopilot)    │
│ • Haltere (IMU)   │ • WebSocket Sync  │  - Manual (User Keyboard)      │
│                   │ • 3D Soma Atlas   │ • Safety Governor & Geofence   │
│                   │                   │ • 4x Substep 3D Physics        │
└───────────────────┴───────────────────┴────────────────────────────────┘
```

### Biological Connectome Circuitry
- **166,700 Neurons** and **10,520,377 directed synaptic connections** derived from the MaleCNS v1.0 electron microscopy dataset.
- **Signed Synaptic Weights**: Neurotransmitter predictions incorporate acetylcholine (excitatory), GABA (inhibitory), glutamate via GluCl (inhibitory), and histamine (inhibitory photoreceptor transmission).
- **Sub-Threshold Biologically Tuned LIF Dynamics**: Follows Shiu et al. (*Nature* 2024) ($V_{rest} = -52$ mV, $V_{th} = -45$ mV, $\tau_m = 20$ ms, $\tau_{syn} = 5$ ms, refractory period $2.2$ ms). `DNg02` tonic flight bias is tuned to `6.0 mV` (`configs/malecns.yaml`) to prevent epileptiform recurrent cascades and maintain responsive real-time simulation.
- **Dual Hemisphere Side Resolution**: `connectome.py` coalesces `somaSide` with `rootSide` and supports `subclass` matching (resolving haltere afferents via `haltere` / `DMetaN`).

### Resolved Biological Populations

| Group | Population Size | Functional Role in Drosophila |
|---|---|---|
| `R16_L` / `R16_R` | 1,112 / 2,265 | Outer photoreceptors; visual scene illuminance |
| `T4a/T5a` L/R | 1,661 / 1,687 | Direction-selective motion (Front-to-Back) |
| `T4b/T5b` L/R | 1,707 / 1,698 | Direction-selective motion (Back-to-Front) |
| `T4c/T5c` L/R | 1,757 / 1,741 | Direction-selective motion (Upward; drives lift) |
| `T4d/T5d` L/R | 1,662 / 1,667 | Direction-selective motion (Downward; suppresses lift) |
| `LPLC2` L/R | 94 / 91 | Radial expansion & looming detection |
| `LC4` L/R | 71 / 55 | Looming speed detectors |
| `HAL` L/R | 104 / 101 | Haltere mechanosensory afferents (yaw damping) |
| `DNg02` L/R | 15 / 14 | Descending steering neurons; wing-stroke amplitude (Namiki et al. 2022) |
| `DNp03` L/R | 1 / 1 | Evasive flight saccades (Current Biology 2025) |
| `DNp01` L/R | 1 / 1 | Giant fiber escape takeoff (Ache et al. 2019) |

### Calibrated Motor Decoding
The linear decoder maps descending population rates into normalized flight commands (`readout_malecns.json`, default cruise `0.35 m/s`):
$$\text{command} = \text{gain} \times \sum_{i} w_i \times (\text{rate}_i - \text{baseline}_i)$$
- **Throttle $R^2 = 0.883$**: Upward optic flow drives `DNg02` elevation; downward flow suppresses it.
- **Yaw $R^2 = 0.488$**: Scene rotation drives differential wing-stroke amplitude between `DNg02_L` and `DNg02_R`.
- **Giant Fiber Escape**: Looming hazards trigger `DNp01` and `DNp03` burst firing (>180–350 Hz), executing an immediate escape climb.

---

## 4. Command Line Interface

```bash
# Launch Three.js 3D Web console + WebSocket simulation server
python main.py

# Launch Web console in a specific mode or environment
python main.py --mode baseline --env arena
python main.py --mode manual --env course
python main.py --no-browser

# Launch legacy Matplotlib/OpenCV window dashboard
python main.py --dash

# Run population inspection and poke test across all inputs
python main.py inspect

# Fit descending neuron motor readout on the connectome
python main.py calibrate --out readout_malecns.json

# Benchmark neural simulation execution speed
python main.py bench --ms 1000

# Rebuild 3D CNS point cloud and synaptic lines from MaleCNS annotations
python tools/build_cns_3d.py
```

---

## 5. Test Results

The test suite verifies connectome mapping, neural stimulation propagation, calibration readouts, navigation controllers, multi-mode switching, 3D CNS dataset integrity, and the WebSocket simulation server:

```bash
pytest -v
```

- **39 tests passing**:
  - `tests/test_brain.py`, `tests/test_lif.py`, `tests/test_control.py`, `tests/test_senses.py`, `tests/test_malecns_loader.py`, `tests/test_sim_and_cli.py`
  - `tests/test_flybrain_integration.py` (7 integration checks covering MaleCNS non-zero groups, optomotor/looming propagation, $R^2 > 0.5$ throttle / $R^2 > 0.3$ yaw calibration, APF baseline avoidance, mode switching, proximity telemetry, and dashboard rendering)
  - `tests/test_server_and_cns.py` (3 checks covering `cns_data.json` 3D anatomical coordinates & 8 categories, `SimulationEngine` stepping, and mode/env/behavior controls)

---

## 6. Scientific Limitations & Disclosures

1. **Computational Model**: This simulation is a computational model executing on classical hardware, not a living biological organism.
2. **Neuron Dynamics**: Neurons are modeled as point Leaky Integrate-and-Fire units. Complex dendritic morphology, local graded potentials, and neuromodulatory diffusion are abstracted.
3. **Engineered Sensorimotor Bridge**: Mapping camera optic flow to specific photoreceptors and scaling descending spike rates to normalized drone commands are engineering approximations based on published literature.
4. **Flight Stabilization**: High-frequency attitude stabilization (keeping the quadcopter level) is handled by simulated onboard flight dynamics; the neural network provides high-level navigational and reflex commands.

---

## 7. Attribution & License

- **Software**: Released under the [MIT License](LICENSE).
- **3D Rendering**: Three.js r170 ([MIT License](docs/vendor/THREE_LICENSE)).
- **MaleCNS v1.0 Dataset**: HHMI Janelia, Cambridge University, MRC Laboratory of Molecular Biology, Google Research. Licensed under [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **Shiu et al. (2024)**: *A Drosophila computational brain model reveals sensorimotor processing*, Nature 634, 210–219.
- **Namiki et al. (2022)**: *The functional organization of descending motor control in Drosophila*, Current Biology.
- **Ache et al. (2019)**: *Neural basis for looming size detection in Drosophila*, Current Biology.
