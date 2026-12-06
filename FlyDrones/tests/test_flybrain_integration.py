"""End-to-end integration and verification tests for FLYBRAIN.

Validates:
1. Real MaleCNS connectome group mappings (zero-group bug resolution).
2. Neural stimulation and spike propagation to descending motor neurons.
3. Calibration readouts and positive R^2 metrics.
4. Conventional baseline APF autopilot navigation and obstacle avoidance.
5. Multi-mode control switching (Neural, Baseline, Manual).
6. 3D simulation telemetry and obstacle proximity radar.
"""

from pathlib import Path
import math
import numpy as np
import pytest

from flydrones.brain import Brain, Connectome, load_connectome
from flydrones.config import load_config
from flydrones.drones import Room, SimDrone
from flydrones.motor import BaselineController, FlightCommand, MotorDecoder
from flydrones.runtime import Pilot
from flydrones.safety import SafetyGovernor, Telemetry
from flydrones.viz import Dashboard


@pytest.fixture(scope="module")
def malecns_config():
    return load_config("configs/malecns.yaml")


@pytest.fixture(scope="module")
def malecns_brain(malecns_config):
    brain_path = Path("data/malecns_brain.npz")
    if not brain_path.exists():
        pytest.skip("data/malecns_brain.npz not found")
    c = load_connectome(brain_path)
    return Brain(c, malecns_config)


def test_malecns_groups_all_nonzero(malecns_brain):
    """Verify that every single sensory input and motor output group has non-zero neurons."""
    c = malecns_brain.connectome

    # Required sensory input populations
    expected_inputs = [
        "R16_L", "R16_R",
        "T4a_L", "T4a_R", "T4b_L", "T4b_R", "T4c_L", "T4c_R", "T4d_L", "T4d_R",
        "LPLC2_L", "LPLC2_R", "LC4_L", "LC4_R",
        "HAL_L", "HAL_R",
    ]
    for g in expected_inputs:
        size = c.group(g).size
        assert size > 0, f"Input group {g} unexpectedly returned 0 neurons in MaleCNS"

    # Required descending motor output populations
    expected_outputs = [
        "DNg02_L", "DNg02_R",
        "DNp03_L", "DNp03_R",
        "DNp01_L", "DNp01_R",
    ]
    for g in expected_outputs:
        size = c.group(g).size
        assert size > 0, f"Output group {g} unexpectedly returned 0 neurons in MaleCNS"

    # Specific biological population checks
    assert c.group("T4a_L").size >= 1000
    assert c.group("T4a_R").size >= 1000
    assert c.group("LPLC2_L").size >= 50
    assert c.group("HAL_L").size >= 50
    assert c.group("DNg02_L").size >= 10
    assert c.group("DNp03_L").size == 1
    assert c.group("DNp01_L").size == 1


def test_malecns_neural_stimulation_propagation(malecns_brain):
    """Verify that stimulating visual input groups produces measurable descending activity."""
    # Sinking / scene upward motion (T4c) drives DNg02 lift
    r_up = malecns_brain.tick({"T4c_L": 80.0, "T4c_R": 80.0}, ms=300)
    assert r_up["DNg02_L"] > 5.0 or r_up["DNg02_R"] > 5.0

    # Looming speed detector (LC4) drives giant fiber (DNp01) and evasive saccade (DNp03)
    r_loom = malecns_brain.tick({"LC4_L": 150.0}, ms=400)
    assert r_loom["DNp03_L"] > 0.0 or r_loom["DNp01_L"] > 0.0


def test_calibration_readout_positive_r2():
    """Verify that readout_malecns.json contains meaningful weights and R^2 > 0."""
    readout_file = Path("readout_malecns.json")
    assert readout_file.exists(), "readout_malecns.json does not exist"

    import json
    data = json.loads(readout_file.read_text(encoding="utf-8"))
    assert "axes" in data
    assert "throttle" in data["axes"]
    assert "yaw" in data["axes"]

    thr = data["axes"]["throttle"]
    yaw = data["axes"]["yaw"]

    assert thr["r2"] > 0.5, f"Throttle R^2 ({thr['r2']}) should be > 0.5"
    assert yaw["r2"] > 0.3, f"Yaw R^2 ({yaw['r2']}) should be > 0.3"
    assert len(thr["terms"]) > 0
    assert len(yaw["terms"]) > 0


def test_baseline_controller_navigation():
    """Verify the conventional baseline APF autopilot steers away from obstacles."""
    room = Room.research_arena()
    ctrl = BaselineController(target_alt=1.0, cruise_speed=0.4)

    # Place drone approaching the central divider from the south at (0.0, -1.2, 1.0), heading +y
    tel = Telemetry(
        alt_m=1.0,
        x_m=0.0,
        y_m=-1.2,
        yaw_deg=90.0,  # facing toward +y (into the divider)
        flying=True,
    )
    cmd = ctrl.update(tel, room)

    # Repulsive force must push drone away or steer it away from the obstacle
    assert abs(cmd.yaw) > 0.05 or abs(cmd.lateral) > 0.05
    assert cmd.forward < 0.35  # should brake or turn away


def test_multimode_pilot_switching(malecns_brain, malecns_config):
    """Verify pilot operates and cleanly switches across Neural, Baseline, and Manual modes."""
    drone = SimDrone(start=(-1.5, 0.0, 0.0))
    pilot = Pilot(malecns_brain, drone, malecns_config, mode="neural")
    pilot.warmup(0.1, 0.05)

    # 1. Neural mode
    info_neural = pilot.tick(0.0, 0.05)
    assert info_neural.mode == "neural"

    # 2. Baseline mode
    pilot.mode = "baseline"
    info_baseline = pilot.tick(0.05, 0.05)
    assert info_baseline.mode == "baseline"
    assert "baseline" in info_baseline.cmd.note.lower()

    # 3. Manual mode
    pilot.mode = "manual"
    pilot.manual_cmd = FlightCommand(throttle=0.5, forward=0.3, note="manual input")
    info_manual = pilot.tick(0.1, 0.05)
    assert info_manual.mode == "manual"
    assert info_manual.raw.throttle == 0.5
    assert info_manual.cmd.throttle > 0.1  # Safety slew-rate limited to 2.5/s * 0.05s = 0.125 on first tick


def test_telemetry_proximity_radar():
    """Verify obstacle distance and target distance calculation in 3D telemetry."""
    room = Room.bedroom()
    drone = SimDrone(room=room, start=(0.0, 0.0, 1.0))
    tel = drone.telemetry()

    assert tel.dist_obstacle_m is not None
    assert 0.5 < tel.dist_obstacle_m < 3.0
    assert tel.dist_target_m is not None
    assert tel.dist_target_m > 0.5


def test_dashboard_full_render(malecns_brain, malecns_config):
    """Verify Dashboard.render generates a complete 3D research console without errors."""
    drone = SimDrone(start=(-1.0, 0.0, 0.0))
    pilot = Pilot(malecns_brain, drone, malecns_config)
    pilot.warmup(0.1, 0.05)
    dash = Dashboard(malecns_brain, [pilot])

    info = pilot.tick(0.0, 0.05)
    img = dash.render([info])

    assert img.ndim == 3
    assert img.shape[2] == 3
    assert img.shape[0] > 600
    assert img.shape[1] > 1000
    dash.close()
