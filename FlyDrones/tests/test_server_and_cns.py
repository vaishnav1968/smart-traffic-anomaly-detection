"""Tests for FLYBRAIN Simulation Server and 3D CNS Connectome Dataset."""

import json
from pathlib import Path
import pytest
import numpy as np

from flydrones.viz.server import SimulationEngine
from flydrones.motor import FlightCommand
from flydrones.safety import Telemetry


def test_cns_3d_dataset_integrity():
    """Verify that cns_data.json conforms to the 3D neuroscience visualization specification."""
    paths = [
        Path("docs/live/cns_data.json"),
        Path("src/flydrones/viz/static/cns_data.json"),
    ]
    for p in paths:
        assert p.exists(), f"Missing dataset file: {p}"
        data = json.loads(p.read_text(encoding="utf-8"))

        assert data["version"] == "1.0"
        assert "MaleCNS" in data["dataset"]
        assert data["n_neurons"] >= 10000
        assert data["n_lines"] >= 20000
        assert len(data["categories"]) == 8

        # Verify all 8 categories
        cat_names = [c["name"] for c in data["categories"]]
        expected_cats = [
            "Optic lobes",
            "Mushroom body",
            "Central complex",
            "Descending neurons",
            "Leg neuropils",
            "Antennal lobe",
            "Wing motor circuitry",
            "Haltere-related populations",
        ]
        assert cat_names == expected_cats

        # Verify brain is on the left and VNC extends to the right
        neurons = data["neurons"]
        assert len(neurons) == data["n_neurons"]

        xs = [n["p"][0] for n in neurons]
        # Brain structures (Optic lobes, Central complex) have x < 0
        ol_xs = [n["p"][0] for n in neurons if n["c"] == 0]
        vnc_xs = [n["p"][0] for n in neurons if n["c"] in (4, 7)]  # Legs, Haltere
        assert np.mean(ol_xs) < -2.0, "Brain optic lobes must be on the left (x < -2.0)"
        assert np.mean(vnc_xs) > 1.0, "VNC leg and haltere neuropils must be on the right (x > 1.0)"

        # Verify connection lines reference valid neuron indices
        lines = data["lines"]
        assert len(lines) == data["n_lines"]
        for line in lines[:500]:
            assert 0 <= line[0] < data["n_neurons"]
            assert 0 <= line[1] < data["n_neurons"]


def test_simulation_engine_step_and_categories():
    """Verify SimulationEngine runs real MaleCNS LIF simulation and populates state."""
    engine = SimulationEngine(cfg_path="configs/malecns.yaml", env_name="bedroom", mode="neural")
    assert engine.brain.n_neurons == 166700
    assert len(engine.sampled_ids) > 10000

    state = engine.step(dt=0.033)
    assert state["type"] == "state"
    assert state["status"] == "LIVE"
    assert state["mode"] == "neural"
    assert state["env"] == "bedroom"
    assert isinstance(state["behavior"], str) and len(state["behavior"]) > 0
    assert isinstance(state["explanation"], str) and len(state["explanation"]) > 0

    # Verify telemetry
    tel = state["telemetry"]
    assert "alt_m" in tel
    assert "speed_mps" in tel
    assert "neural_activity_pct" in tel
    assert "dist_obstacle_m" in tel

    # Verify drone state
    drone = state["drone"]
    assert len(drone["pos"]) == 3
    assert len(drone["vel"]) == 3
    assert "yaw" in drone

    # Verify 8 categories are all computed
    cats = state["categories"]
    assert len(cats) == 8
    for cat_name in [
        "Optic lobes", "Mushroom body", "Central complex", "Descending neurons",
        "Leg neuropils", "Antennal lobe", "Wing motor circuitry", "Haltere-related populations"
    ]:
        assert cat_name in cats
        assert cats[cat_name]["hz"] >= 0.0
        assert 0.0 <= cats[cat_name]["activity"] <= 1.0


def test_simulation_engine_controls_and_modes():
    """Verify mode switching, reset, and behavior derivation."""
    engine = SimulationEngine(cfg_path="configs/malecns.yaml")

    # Mode switching
    engine.set_mode("baseline")
    assert engine.mode == "baseline"
    assert engine.pilot.mode == "baseline"

    engine.set_mode("manual")
    assert engine.mode == "manual"
    engine.manual_input(throttle=0.3, yaw=0.5, forward=0.2)
    assert engine.pilot.manual_cmd.throttle == 0.3

    # Env switching
    engine.set_env("arena")
    assert engine.env_name == "arena"
    assert "8m x 8m" in engine.room.name or "Arena" in engine.room.name

    # Reset
    engine.drone.pos[:] = np.array([5.0, 5.0, 5.0])
    engine.reset()
    assert np.allclose(engine.drone.pos, engine.start_pos)

    # Behavior derivation
    tel = Telemetry(dist_obstacle_m=2.5, vx_mps=0.0, vy_mps=0.0)
    rates = {"DNp01_L": 250.0}
    cmd = FlightCommand(escape=True)
    beh, expl = engine.derive_behavior(cmd, tel, rates)
    assert beh == "GIANT FIBER ESCAPE"
    assert "giant fiber" in expl.lower()
