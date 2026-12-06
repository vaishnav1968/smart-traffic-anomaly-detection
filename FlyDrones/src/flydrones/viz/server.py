"""FLYBRAIN Simulation Server.

Provides a unified HTTP + WebSocket server for the real-time 3D
computational neuroscience visualization and flight simulation.
Streams MaleCNS connectome activity, decoded motor states, and 3D drone telemetry.
"""

from __future__ import annotations

import asyncio
import json
import math
import mimetypes
import os
from pathlib import Path
import threading
import time
from typing import Any
import webbrowser

import numpy as np

from ..brain import Brain, load_connectome
from ..config import load_config
from ..drones import Room, SimDrone
from ..motor import FlightCommand
from ..runtime import Pilot
from ..senses import ScriptedGestures, demo_timeline


class SimulationEngine:
    """Manages the real-time MaleCNS LIF neural simulation and 3D drone physics."""

    def __init__(self, cfg_path: str = "configs/malecns.yaml", env_name: str = "bedroom", mode: str = "neural"):
        self.cfg = load_config(cfg_path)
        self.connectome = load_connectome(self.cfg["brain"]["source"])
        self.brain = Brain(self.connectome, self.cfg)

        self.env_name = env_name
        self.mode = mode
        self.paused = False
        self.lock = threading.Lock()

        # Load 3D CNS dataset representative neurons for activity matching
        cns_json_path = Path("docs/live/cns_data.json")
        if not cns_json_path.exists():
            cns_json_path = Path("src/flydrones/viz/static/cns_data.json")

        self.sampled_ids: np.ndarray = np.zeros(0, dtype=np.int64)
        self.sampled_categories: np.ndarray = np.zeros(0, dtype=np.int32)
        self.cat_meta: list[dict] = []

        if cns_json_path.exists():
            try:
                cns_info = json.loads(cns_json_path.read_text(encoding="utf-8"))
                neurons = cns_info.get("neurons", [])
                self.sampled_ids = np.array([n["id"] for n in neurons], dtype=np.int64)
                self.sampled_categories = np.array([n["c"] for n in neurons], dtype=np.int32)
                self.cat_meta = cns_info.get("categories", [])
            except Exception as e:
                print(f"[Engine] Warning: failed to parse {cns_json_path}: {e}")

        # Build category neuron index maps for fast firing rate aggregation
        self.cat_indices: dict[int, np.ndarray] = {}
        for c_idx in range(8):
            self.cat_indices[c_idx] = self.sampled_ids[self.sampled_categories == c_idx]

        self._init_drone_and_pilot()

        self.t = 0.0
        self.last_tick_time = time.perf_counter()
        self.current_state: dict[str, Any] = {}

    def _init_drone_and_pilot(self):
        if self.env_name == "arena":
            room = Room.research_arena()
            start = (-2.0, 0.0, 1.0)
        elif self.env_name == "course":
            room = Room.obstacle_course()
            start = (-3.5, 0.0, 1.0)
        else:
            room = Room.bedroom()
            start = (-1.5, 0.0, 1.0)

        self.room = room
        self.start_pos = start
        self.drone = SimDrone(room=room, start=start)
        self.drone.flying = True
        self.drone.pos[:] = np.array(start, dtype=float)
        gestures = ScriptedGestures(demo_timeline())
        self.pilot = Pilot(self.brain, self.drone, self.cfg, gestures=gestures, mode=self.mode)
        if getattr(self.pilot.decoder, "cruise", 0.0) <= 0.05:
            self.pilot.decoder.cruise = 0.35

    def reset(self):
        with self.lock:
            self._init_drone_and_pilot()
            self.t = 0.0
            print("[Engine] Drone and simulation reset.")

    def set_mode(self, mode: str):
        with self.lock:
            if mode in ("neural", "baseline", "manual"):
                self.mode = mode
                self.pilot.mode = mode
                print(f"[Engine] Mode set to {mode.upper()}")

    def set_env(self, env_name: str):
        with self.lock:
            if env_name in ("bedroom", "arena", "course"):
                self.env_name = env_name
                self._init_drone_and_pilot()
                print(f"[Engine] Environment switched to {self.room.name}")

    def poke(self, target: str = "LC4_L", hz: float = 200.0, ms: float = 60.0):
        with self.lock:
            print(f"[Engine] Poking {target} at {hz} Hz for {ms} ms")
            if target in self.brain.input_specs or target in self.brain.output_specs:
                self.brain.stimulate(target, hz, ms)
            else:
                self.brain.stimulate("LC4_L", hz, ms)

    def manual_input(self, throttle: float = 0.0, yaw: float = 0.0, forward: float = 0.0, lateral: float = 0.0):
        with self.lock:
            self.pilot.manual_cmd = FlightCommand(
                throttle=throttle,
                yaw=yaw,
                forward=forward,
                lateral=lateral,
                note="manual web input"
            )

    def derive_behavior(self, cmd: FlightCommand, tel: Any, rates: dict[str, float]) -> tuple[str, str]:
        # Biologically grounded decision tree based on MaleCNS descending readout
        if cmd.escape or rates.get("DNp01_L", 0) > 150 or rates.get("DNp01_R", 0) > 150:
            return (
                "GIANT FIBER ESCAPE",
                "Bilateral LC4/LPLC2 visual expansion triggered giant fiber DNp01 jump-and-flight reflex."
            )
        if tel.dist_obstacle_m < 0.95 or rates.get("DNp03_L", 0) > 120 or rates.get("DNp03_R", 0) > 120:
            return (
                "OBSTACLE RESPONSE",
                "Optical looming detected by LPLC2 in peripheral vision triggers evasive DNp03 saccade."
            )
        if cmd.yaw > 0.12 or (rates.get("DNg02_R", 0) - rates.get("DNg02_L", 0)) > 8.0:
            return (
                "TURNING RIGHT",
                "Differential DNg02 right wing activation increases right stroke amplitude for yaw torque."
            )
        if cmd.yaw < -0.12 or (rates.get("DNg02_L", 0) - rates.get("DNg02_R", 0)) > 8.0:
            return (
                "TURNING LEFT",
                "Differential DNg02 left wing activation increases left stroke amplitude for yaw torque."
            )
        if cmd.throttle > 0.12:
            return (
                "ASCENDING",
                "T4c upward optic flow stimulates bilateral DNg02 descending elevation drive."
            )
        if cmd.throttle < -0.12:
            return (
                "DESCENDING",
                "T4d downward optic flow suppresses descending motor drive for controlled descent."
            )
        if abs(tel.vx_mps) < 0.08 and abs(tel.vy_mps) < 0.08 and abs(cmd.forward) < 0.08:
            return (
                "HOVERING",
                "Balanced optic flow and haltere mechanosensory feedback maintain hover equilibrium."
            )
        return (
            "SCANNING",
            "Coordinated wide-field optic flow (T4/T5) and haltere gyroscopic stabilization."
        )

    def step(self, dt: float = 0.05) -> dict[str, Any]:
        with self.lock:
            if not self.paused:
                self.t += dt
                info = self.pilot.tick(self.t, dt)
                # Step physics substeps on SimDrone so it actually moves in 3D space
                physics_substeps = 4
                sub_dt = dt / physics_substeps
                for _ in range(physics_substeps):
                    self.drone.step(sub_dt)
            else:
                info = None

            tel = self.drone.telemetry()
            rates = self.brain.last_rates
            counts = getattr(self.brain, "last_counts", None)

            # Active sampled neuron indices for 3D visualization pulses
            active_sampled_indices: list[int] = []
            if counts is not None and len(self.sampled_ids):
                sampled_counts = counts[self.sampled_ids]
                active_mask = sampled_counts > 0
                active_indices = np.flatnonzero(active_mask)
                if len(active_indices) > 300:
                    # Top firing neurons
                    active_indices = active_indices[np.argsort(-sampled_counts[active_indices])[:300]]
                active_sampled_indices = active_indices.tolist()

            # Compute firing rate (Hz) and activity fraction (0..1) for the 8 canonical categories
            cat_stats: dict[str, dict[str, float]] = {}
            total_active_neurons = int((counts > 0).sum()) if counts is not None else 0
            neural_activity_pct = round(100.0 * total_active_neurons / max(1, self.brain.n_neurons), 1)

            # Category firing aggregation
            for c_idx, cm in enumerate(self.cat_meta):
                c_name = cm["name"]
                ids = self.cat_indices.get(c_idx, np.zeros(0, dtype=np.int64))
                if counts is not None and len(ids):
                    c_counts = counts[ids]
                    mean_hz = float(c_counts.mean() * (1.0 / max(1e-4, dt)))
                    activity = float(np.clip(mean_hz / 60.0, 0.0, 1.0))
                else:
                    mean_hz = 0.0
                    activity = 0.0

                # Augment with named population readouts if available
                if c_name == "Optic lobes":
                    optic_keys = [k for k in rates if k.startswith(("T4", "T5", "LPLC", "LC"))]
                    if optic_keys:
                        mean_hz = max(mean_hz, float(np.mean([rates[k] for k in optic_keys])))
                        activity = float(np.clip(mean_hz / 60.0, 0.0, 1.0))
                elif c_name == "Central complex":
                    cx_keys = [k for k in rates if k.startswith("R16")]
                    if cx_keys:
                        mean_hz = max(mean_hz, float(np.mean([rates[k] for k in cx_keys])))
                        activity = float(np.clip(mean_hz / 60.0, 0.0, 1.0))
                elif c_name == "Descending neurons":
                    dn_keys = [k for k in rates if k.startswith("DN")]
                    if dn_keys:
                        mean_hz = max(mean_hz, float(np.mean([rates[k] for k in dn_keys])))
                        activity = float(np.clip(mean_hz / 60.0, 0.0, 1.0))
                elif c_name == "Haltere-related populations":
                    hal_keys = [k for k in rates if k.startswith("HAL")]
                    if hal_keys:
                        mean_hz = max(mean_hz, float(np.mean([rates[k] for k in hal_keys])))
                        activity = float(np.clip(mean_hz / 60.0, 0.0, 1.0))

                cat_stats[c_name] = {
                    "hz": round(mean_hz, 1),
                    "activity": round(activity, 3),
                }

            cmd = self.pilot.manual_cmd if self.mode == "manual" else getattr(self.drone, "last_cmd", FlightCommand())
            if info is not None:
                cmd = info.cmd

            behavior, explanation = self.derive_behavior(cmd, tel, rates)

            speed_mps = math.hypot(tel.vx_mps or 0.0, tel.vy_mps or 0.0, getattr(tel, "vz_mps", 0.0) or 0.0)

            # Build packet
            self.current_state = {
                "type": "state",
                "t": round(self.t, 2),
                "status": "PAUSED" if self.paused else "LIVE",
                "mode": self.mode,
                "env": self.env_name,
                "behavior": behavior,
                "explanation": explanation,
                "telemetry": {
                    "alt_m": round(float(tel.alt_m if tel.alt_m is not None else 0.0), 2),
                    "speed_mps": round(float(speed_mps), 2),
                    "vx_mps": round(float(tel.vx_mps), 2),
                    "vy_mps": round(float(tel.vy_mps), 2),
                    "dist_obstacle_m": round(float(tel.dist_obstacle_m if tel.dist_obstacle_m is not None else 9.9), 2),
                    "dist_target_m": round(float(tel.dist_target_m if tel.dist_target_m is not None else 0.0), 2),
                    "collisions": int(tel.collisions),
                    "neural_activity_pct": neural_activity_pct,
                    "rtf": round(float(self.brain.realtime_factor), 2) if not np.isnan(self.brain.realtime_factor) else 1.0,
                },
                "drone": {
                    "pos": [round(float(x), 3) for x in self.drone.pos],
                    "vel": [round(float(v), 3) for v in self.drone.vel],
                    "yaw": round(float(self.drone.yaw), 3),
                    "throttle": round(float(cmd.throttle), 3),
                    "forward": round(float(cmd.forward), 3),
                    "lateral": round(float(cmd.lateral), 3),
                    "escape": bool(cmd.escape),
                },
                "categories": cat_stats,
                "active_neurons": active_sampled_indices,
            }

            return self.current_state


class WebVizServer:
    """Combines an HTTP static file server and WebSocket live data broadcast."""

    def __init__(self, engine: SimulationEngine, http_port: int = 8080, ws_port: int = 8765):
        self.engine = engine
        self.http_port = http_port
        self.ws_port = ws_port
        self.clients: set[Any] = set()
        self.running = False
        self._loop: asyncio.AbstractEventLoop | None = None

    def start(self, open_browser: bool = True):
        self.running = True

        # Start HTTP server thread
        http_thread = threading.Thread(target=self._run_http, daemon=True)
        http_thread.start()

        # Start WebSocket server and simulation loop in an asyncio thread
        sim_thread = threading.Thread(target=self._run_async, daemon=True)
        sim_thread.start()

        time.sleep(0.5)
        url = f"http://localhost:{self.http_port}"
        print(f"\n==================================================================")
        print(f" FLYBRAIN Live Visualization Console")
        print(f" Web UI:       {url}")
        print(f" WebSocket:    ws://localhost:{self.ws_port}")
        print(f" Connectome:   MaleCNS v1.0 (166,700 neurons, 10.5M connections)")
        print(f" Mode:         {self.engine.mode.upper()} | Env: {self.engine.env_name.upper()}")
        print(f"==================================================================\n")

        if open_browser:
            webbrowser.open(url)

    def _run_http(self):
        from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

        docs_dir = Path("docs").resolve()

        class CustomHandler(SimpleHTTPRequestHandler):
            def __init__(self, *args, **kwargs):
                super().__init__(*args, directory=str(docs_dir), **kwargs)

            def log_message(self, format, *args):
                # Suppress noisy HTTP asset logs
                pass

            def end_headers(self):
                self.send_header("Access-Control-Allow-Origin", "*")
                self.send_header("Cache-Control", "no-cache, no-store, must-revalidate")
                super().end_headers()

        # Try binding http_port, fallback if busy
        for port in range(self.http_port, self.http_port + 20):
            try:
                server = ThreadingHTTPServer(("0.0.0.0", port), CustomHandler)
                self.http_port = port
                server.serve_forever()
                break
            except OSError:
                continue

    def _run_async(self):
        asyncio.run(self._async_main())

    async def _handle_ws(self, websocket):
        self.clients.add(websocket)
        try:
            # Send initial state and config
            init_packet = {
                "type": "init",
                "categories": self.engine.cat_meta,
                "n_neurons": self.engine.brain.n_neurons,
                "mode": self.engine.mode,
                "env": self.engine.env_name,
            }
            await websocket.send(json.dumps(init_packet))

            async for message in websocket:
                try:
                    data = json.loads(message)
                    action = data.get("action")
                    if action == "pause":
                        self.engine.paused = True
                    elif action == "resume":
                        self.engine.paused = False
                    elif action == "toggle_pause":
                        self.engine.paused = not self.engine.paused
                    elif action == "reset":
                        self.engine.reset()
                    elif action == "mode":
                        self.engine.set_mode(data.get("mode", "neural"))
                    elif action == "env":
                        self.engine.set_env(data.get("env", "bedroom"))
                    elif action == "poke":
                        self.engine.poke(
                            target=data.get("target", "LC4_L"),
                            hz=float(data.get("hz", 200.0)),
                            ms=float(data.get("ms", 60.0)),
                        )
                    elif action == "manual_cmd":
                        self.engine.manual_input(
                            throttle=float(data.get("throttle", 0.0)),
                            yaw=float(data.get("yaw", 0.0)),
                            forward=float(data.get("forward", 0.0)),
                            lateral=float(data.get("lateral", 0.0)),
                        )
                except Exception as e:
                    print(f"[WS] Error handling message: {e}")
        except websockets.exceptions.ConnectionClosed:
            pass
        finally:
            self.clients.discard(websocket)

    async def _async_main(self):
        import websockets

        # Bind websocket server
        ws_server = None
        for port in range(self.ws_port, self.ws_port + 20):
            try:
                ws_server = await websockets.serve(self._handle_ws, "0.0.0.0", port)
                self.ws_port = port
                break
            except OSError:
                continue

        if ws_server is None:
            print("[WS] Error: could not bind WebSocket server on any port.")
            return

        dt = 0.05  # 50 ms simulation steps (~20 Hz tick rate)
        while self.running:
            t_start = time.perf_counter()
            state = self.engine.step(dt)

            if self.clients:
                msg = json.dumps(state)
                # Broadcast to all connected clients
                websockets.broadcast(self.clients, msg)

            elapsed = time.perf_counter() - t_start
            sleep_time = max(0.005, dt - elapsed)
            await asyncio.sleep(sleep_time)


def run_server(cfg_path: str = "configs/malecns.yaml", env_name: str = "bedroom", mode: str = "neural", open_browser: bool = True):
    """Entry point to launch the FLYBRAIN visual simulation server."""
    engine = SimulationEngine(cfg_path=cfg_path, env_name=env_name, mode=mode)
    server = WebVizServer(engine)
    server.start(open_browser=open_browser)
    try:
        while True:
            time.sleep(1.0)
    except KeyboardInterrupt:
        print("\n[FLYBRAIN] Shutting down simulation server.")
