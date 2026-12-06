"""FLYBRAIN: Connectome-Driven Autonomous Drone Simulator.

Main entry point for launching the simulation, benchmarks, inspections, and calibration.

Usage:
    python main.py                    # Launches the interactive 3D Web visualization console
    python main.py --mode baseline    # Launches conventional APF autopilot
    python main.py --mode manual      # Launches keyboard-controlled flight
    python main.py --env arena        # Launches in the 8m x 8m research arena
    python main.py --dash             # Launches legacy Matplotlib/OpenCV window dashboard
    python main.py inspect            # Inspects neuron populations and poke test
    python main.py calibrate          # Fits descending motor readouts
    python main.py bench              # Measures LIF simulation real-time speed
"""

from __future__ import annotations

import sys
from pathlib import Path

# Add src/ to sys.path so flydrones package is available without editable install
sys.path.insert(0, str(Path(__file__).parent / "src"))

from flydrones.cli import BANNER, build_parser, main as cli_main


def main():
    args = sys.argv[1:]

    # List of known CLI subcommands
    subcmds = {"live", "demo", "swarm", "fly", "download", "build-brain", "inspect", "calibrate", "bench"}

    # Handle --dash or --cli flag to run OpenCV/Matplotlib window demo
    if "--dash" in args or "--cli" in args:
        filtered = [a for a in args if a not in ("--dash", "--cli")]
        sys.argv = [sys.argv[0], "demo", "--config", "configs/malecns.yaml", "--live"] + filtered
        return cli_main()

    # If first argument is not a known subcommand or help/version, default to "live"
    if not args:
        sys.argv = [
            sys.argv[0],
            "live",
            "--config", "configs/malecns.yaml",
        ]
    elif args and args[0].startswith("-"):
        # Options passed without a subcommand (e.g. `python main.py --mode baseline`)
        sys.argv = [sys.argv[0], "live", "--config", "configs/malecns.yaml"] + args
    elif args and args[0] not in subcmds and not args[0].startswith("-"):
        sys.argv = [sys.argv[0], "live", "--config", "configs/malecns.yaml"] + args

    return cli_main()


if __name__ == "__main__":
    sys.exit(main())
