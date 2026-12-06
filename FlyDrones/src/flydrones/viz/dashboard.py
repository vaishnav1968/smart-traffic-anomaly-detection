"""FLYBRAIN High-Fidelity Research Console & Simulation Dashboard.

Provides:
- 3D Drone & Obstacle Environment Viewport with trajectory, rotor dynamics, target beacon.
- Compound Eye / Camera Retina View with ommatidia grid.
- Connectome Spike Raster (Sensory inputs, Central interneurons, Descending outputs).
- Descending Motor Neuron Firing Rates (Hz).
- Comprehensive Flight Telemetry & Proximity Radar.
- Active Control Mode (Neural MaleCNS / Baseline APF / Manual).
"""

from __future__ import annotations

import math
from collections import deque

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from mpl_toolkits.mplot3d.art3d import Poly3DCollection
import numpy as np

# Dark research-lab aesthetic palette
BG = "#080c14"          # Deep cosmic obsidian
PANEL = "#0e1420"       # Carbon surface
GRID = "#1a2536"        # Subtle grid
TEXT = "#e2e8f0"        # Primary text
MUTED = "#64748b"       # Secondary text
NEON_CYAN = "#00e5ff"   # Sensory input / target / optic flow
NEON_GREEN = "#10b981"  # Connectome interneurons / stable flight
NEON_PINK = "#ff2a85"   # Descending motor outputs / escape
WARN = "#f59e0b"        # Obstacle proximity warning / alert
DANGER = "#ef4444"      # Collision / safety limit
MODE_NEURAL = "#10b981"
MODE_BASELINE = "#00e5ff"
MODE_MANUAL = "#f59e0b"


class Dashboard:
    def __init__(
        self,
        brain,
        pilots: list,
        title: str = "FLYBRAIN · Connectome-Driven Autonomous Drone Simulation",
        history_s: float = 2.0,
        width_in: float = 15.0,
        height_in: float = 8.5,
    ):
        self.brain = brain
        self.pilots = pilots
        self.title = title
        self.history_s = history_s
        self.raster: deque = deque()
        self.trails_3d = [deque(maxlen=300) for _ in pilots]
        self.alts = [deque(maxlen=200) for _ in pilots]

        c = brain.connectome
        rec = brain.record
        roles = np.zeros(rec.size, dtype=int)  # 0 hidden, 1 input, 2 output
        for name in brain.input_specs:
            roles[np.isin(rec, c.group(name))] = 1
        for name in brain.output_specs:
            roles[np.isin(rec, c.group(name))] = 2
        order = np.argsort(roles, kind="stable")
        self.row_of = np.empty_like(order)
        self.row_of[order] = np.arange(order.size)
        self.roles = roles
        self.fig = plt.figure(figsize=(width_in, height_in), dpi=100, facecolor=BG)

    def _style(self, ax, title: str) -> None:
        ax.set_facecolor(PANEL)
        for s in ax.spines.values():
            s.set_color(GRID)
        ax.tick_params(colors=MUTED, labelsize=7.5)
        ax.set_title(title, color=TEXT, fontsize=8.5, fontweight="bold", loc="left", pad=4, fontfamily="monospace")

    def push(self, infos: list) -> None:
        """Collect spikes and 3D trajectories from a tick without drawing."""
        info = infos[0]
        t = info.t
        for tt, pos in info.raster:
            self.raster.append((t + (tt - info.brain_ms) / 1000.0, pos))
        while self.raster and self.raster[0][0] < t - self.history_s:
            self.raster.popleft()
        for i, inf in enumerate(infos):
            if inf.tel.x_m is not None and inf.tel.y_m is not None and inf.tel.alt_m is not None:
                self.trails_3d[i].append((inf.tel.x_m, inf.tel.y_m, inf.tel.alt_m))
            self.alts[i].append((inf.t, inf.tel.alt_m or 0.0))

    def render(self, infos: list, push: bool = True) -> np.ndarray:
        if push:
            self.push(infos)
        info = infos[0]
        t = info.t
        fig = self.fig
        fig.clf()

        # 3x3 Grid layout:
        # Col 0: Eyes / Vision (top), Flight Telemetry HUD (bottom)
        # Col 1: Main 3D Simulation Viewport (top 2 rows), Descending Neurons (bottom)
        # Col 2: Connectome Spike Raster (top 2 rows), Flight Actuation / Mode (bottom)
        gs = fig.add_gridspec(
            3,
            3,
            width_ratios=[1.05, 1.45, 1.05],
            height_ratios=[1.05, 1.0, 0.85],
            left=0.03,
            right=0.985,
            top=0.91,
            bottom=0.06,
            wspace=0.18,
            hspace=0.35,
        )

        n = self.brain.n_neurons
        syn = self.brain.connectome.n_connections
        mode_str = getattr(info, "mode", "neural").upper()
        mode_color = MODE_NEURAL if mode_str == "NEURAL" else (MODE_BASELINE if mode_str == "BASELINE" else MODE_MANUAL)

        # Top Header Bar
        fig.text(0.03, 0.965, "FLYBRAIN", color=NEON_CYAN, fontsize=14, fontweight="bold", fontfamily="monospace")
        fig.text(0.125, 0.968, "CONNECTOME-DRIVEN AUTONOMOUS FLIGHT SIMULATION", color=TEXT, fontsize=10, fontfamily="monospace")
        fig.text(
            0.03,
            0.932,
            f"{n:,} neurons · {syn:,} connections · {self.brain.connectome.name}",
            color=MUTED,
            fontsize=8,
            fontfamily="monospace",
        )

        # Mode Badge & Telemetry pill
        fig.text(
            0.68,
            0.955,
            f"MODE: [{mode_str} CONTROL]",
            color=mode_color,
            fontsize=10,
            fontweight="bold",
            ha="right",
            fontfamily="monospace",
            bbox={"boxstyle": "round,pad=0.3", "facecolor": PANEL, "edgecolor": mode_color, "lw": 1.2},
        )
        rtf = info.rtf
        rtf_str = f"SPEED: {rtf:3.1f}x" if np.isfinite(rtf) else "SPEED: --"
        fig.text(
            0.985,
            0.955,
            f"T = {t:5.1f}s  |  {rtf_str}",
            color=NEON_GREEN,
            fontsize=10,
            fontweight="bold",
            ha="right",
            fontfamily="monospace",
            bbox={"boxstyle": "round,pad=0.3", "facecolor": PANEL, "edgecolor": GRID, "lw": 1.0},
        )

        # =====================================================================
        # 1. EYES (Drone Camera & Compound Eye Grid)
        # =====================================================================
        ax_cam = fig.add_subplot(gs[0, 0])
        self._style(ax_cam, "EYES // ONBOARD RETINA")
        if info.frame is not None:
            img = info.frame[..., ::-1] if info.frame.ndim == 3 else info.frame
            ax_cam.imshow(img, cmap="gray", aspect="auto")
            h, w = img.shape[:2]
            ax_cam.axvline(w / 2 - 0.5, color=NEON_CYAN, lw=0.9, alpha=0.6)
            for k in range(1, 6):
                ax_cam.axhline(h * k / 6, color=NEON_CYAN, lw=0.4, alpha=0.3)
            for k in range(1, 16):
                ax_cam.axvline(w * k / 16, color=NEON_CYAN, lw=0.4, alpha=0.3)
        ax_cam.set_xticks([])
        ax_cam.set_yticks([])
        label = info.illusion if info.gesture is not None else "Optic flow (front-to-back, looming)"
        ax_cam.text(
            0.03,
            0.05,
            label,
            transform=ax_cam.transAxes,
            color=WARN if "loom" in label.lower() else TEXT,
            fontsize=7.5,
            fontfamily="monospace",
            bbox={"facecolor": BG, "alpha": 0.8, "edgecolor": "none"},
        )

        # =====================================================================
        # 2. FLIGHT TELEMETRY HUD & PROXIMITY RADAR
        # =====================================================================
        ax_tel = fig.add_subplot(gs[1:, 0])
        self._style(ax_tel, "FLIGHT TELEMETRY // SENSOR SUITE")
        ax_tel.set_xticks([])
        ax_tel.set_yticks([])
        tel = info.tel

        # Format Telemetry Readouts
        px = tel.x_m or 0.0
        py = tel.y_m or 0.0
        pz = tel.alt_m or 0.0
        vx = getattr(tel, "vx_mps", 0.0)
        vy = getattr(tel, "vy_mps", 0.0)
        vz = tel.vz_mps or 0.0
        speed = math.hypot(vx, vy)
        yaw_deg = tel.yaw_deg or 0.0
        batt = tel.battery_pct if tel.battery_pct is not None else 100.0
        coll = getattr(tel, "collisions", 0)
        dist_obs = getattr(tel, "dist_obstacle_m", None)
        dist_tgt = getattr(tel, "dist_target_m", None)

        y_cursor = 0.92
        line_step = 0.088

        def hud_line(k, v, color_v=TEXT):
            nonlocal y_cursor
            ax_tel.text(0.06, y_cursor, k, color=MUTED, fontsize=8, fontfamily="monospace")
            ax_tel.text(0.94, y_cursor, v, color=color_v, fontsize=8.5, fontweight="bold", ha="right", fontfamily="monospace")
            y_cursor -= line_step

        hud_line("POSITION [X, Y, Z]:", f"{px:+.2f}, {py:+.2f}, {pz:.2f} m", NEON_CYAN)
        hud_line("ALTITUDE AGL:", f"{pz:.2f} m", NEON_GREEN if 0.4 <= pz <= 2.0 else WARN)
        hud_line("GROUND SPEED:", f"{speed:.2f} m/s")
        hud_line("VERTICAL SPEED Vz:", f"{vz:+.2f} m/s", NEON_GREEN if abs(vz) < 0.4 else WARN)
        hud_line("HEADING (YAW):", f"{yaw_deg:5.1f}°")
        hud_line("BATTERY LEVEL:", f"{batt:4.1f}%", NEON_GREEN if batt > 30 else DANGER)
        hud_line("COLLISIONS:", f"{coll:d}", NEON_GREEN if coll == 0 else DANGER)

        # Proximity Radar Warning
        y_cursor -= 0.02
        if dist_obs is not None:
            status_obs = "SAFE"
            obs_col = NEON_GREEN
            if dist_obs < 0.5:
                status_obs = "CRITICAL"
                obs_col = DANGER
            elif dist_obs < 0.9:
                status_obs = "CAUTION"
                obs_col = WARN
            hud_line("OBSTACLE PROXIMITY:", f"{dist_obs:.2f} m [{status_obs}]", obs_col)

        if dist_tgt is not None:
            hud_line("DISTANCE TO TARGET:", f"{dist_tgt:.2f} m", NEON_CYAN)

        # Draw Miniature Compass Indicator
        compass_cx, compass_cy = 0.5, 0.14
        r_comp = 0.085
        theta = np.linspace(0, 2 * np.pi, 30)
        ax_tel.plot(compass_cx + r_comp * np.cos(theta), compass_cy + r_comp * np.sin(theta) * 1.8, color=GRID, lw=1)
        yaw_rad = np.radians(yaw_deg)
        dx_head = r_comp * 0.9 * np.sin(yaw_rad)
        dy_head = r_comp * 0.9 * np.cos(yaw_rad) * 1.8
        ax_tel.arrow(
            compass_cx,
            compass_cy,
            dx_head,
            dy_head,
            color=NEON_CYAN,
            head_width=0.03,
            length_includes_head=True,
            lw=1.5,
        )
        ax_tel.text(compass_cx, compass_cy - 0.11, "HEADING", color=MUTED, fontsize=6.5, ha="center", fontfamily="monospace")

        # =====================================================================
        # 3. MAIN 3D SIMULATION VIEWPORT (Drone, Arena, Obstacles, Target)
        # =====================================================================
        ax_3d = fig.add_subplot(gs[0:2, 1], projection="3d")
        ax_3d.set_facecolor(PANEL)
        try:
            ax_3d.xaxis.set_pane_color((0.05, 0.08, 0.12, 1.0))
            ax_3d.yaxis.set_pane_color((0.05, 0.08, 0.12, 1.0))
            ax_3d.zaxis.set_pane_color((0.04, 0.06, 0.10, 1.0))
            ax_3d.xaxis._axinfo["grid"]["color"] = GRID
            ax_3d.yaxis._axinfo["grid"]["color"] = GRID
            ax_3d.zaxis._axinfo["grid"]["color"] = GRID
        except Exception:
            pass

        room = getattr(self.pilots[0].drone, "room", None)
        sx = room.size_x if room else 6.0
        sy = room.size_y if room else 6.0
        sz = room.height if room else 2.7
        hx, hy = sx / 2.0, sy / 2.0

        # Floor Grid
        for gx in np.linspace(-hx, hx, int(sx) + 1):
            ax_3d.plot([gx, gx], [-hy, hy], [0, 0], color=GRID, lw=0.6, alpha=0.8)
        for gy in np.linspace(-hy, hy, int(sy) + 1):
            ax_3d.plot([-hx, hx], [gy, gy], [0, 0], color=GRID, lw=0.6, alpha=0.8)

        # 3D Boxes / Obstacles
        if room is not None and getattr(room, "boxes", None):
            for b in room.boxes:
                lo, hi = np.array(b.lo), np.array(b.hi)
                # Extrude 3D box faces: top, front, side
                faces = [
                    [[lo[0], lo[1], hi[2]], [hi[0], lo[1], hi[2]], [hi[0], hi[1], hi[2]], [lo[0], hi[1], hi[2]]],
                    [[lo[0], lo[1], lo[2]], [hi[0], lo[1], lo[2]], [hi[0], lo[1], hi[2]], [lo[0], lo[1], hi[2]]],
                    [[hi[0], lo[1], lo[2]], [hi[0], hi[1], lo[2]], [hi[0], hi[1], hi[2]], [hi[0], lo[1], hi[2]]],
                    [[lo[0], hi[1], lo[2]], [hi[0], hi[1], lo[2]], [hi[0], hi[1], hi[2]], [lo[0], hi[1], hi[2]]],
                    [[lo[0], lo[1], lo[2]], [lo[0], hi[1], lo[2]], [lo[0], hi[1], hi[2]], [lo[0], lo[1], hi[2]]],
                ]
                poly = Poly3DCollection(faces, facecolors="#1e293b", edgecolors="#334155", linewidths=0.6, alpha=0.85)
                ax_3d.add_collection3d(poly)
                bx_c = (lo[0] + hi[0]) / 2.0
                by_c = (lo[1] + hi[1]) / 2.0
                ax_3d.text(bx_c, by_c, hi[2] + 0.1, b.name, color=MUTED, fontsize=6, ha="center", fontfamily="monospace")

        # 3D Target Destination Beacon
        if room is not None and getattr(room, "target", None):
            tx, ty, tz = room.target
            # Glowing rings
            r_tgt = 0.25
            theta = np.linspace(0, 2 * np.pi, 20)
            ax_3d.plot(tx + r_tgt * np.cos(theta), ty + r_tgt * np.sin(theta), np.full(20, 0.05), color=NEON_CYAN, lw=1.2)
            ax_3d.plot(tx + r_tgt * 0.6 * np.cos(theta), ty + r_tgt * 0.6 * np.sin(theta), np.full(20, tz), color=NEON_CYAN, lw=1.5)
            ax_3d.plot([tx, tx], [ty, ty], [0, tz], color=NEON_CYAN, lw=2.0, alpha=0.8)
            ax_3d.text(tx, ty, tz + 0.25, "TARGET BEACON", color=NEON_CYAN, fontsize=6.5, fontweight="bold", ha="center")

        # 3D Drone & Trajectory
        for i, p in enumerate(self.pilots):
            tr = np.array(self.trails_3d[i]) if self.trails_3d[i] else None
            col = NEON_CYAN if i == 0 else NEON_GREEN
            if tr is not None and len(tr) > 1:
                ax_3d.plot(tr[:, 0], tr[:, 1], tr[:, 2], color=col, lw=1.2, alpha=0.65)

            # Drone 3D body
            dp = p.drone.pos
            dyaw = p.drone.yaw
            arm = 0.22
            c_y, s_y = math.cos(dyaw), math.sin(dyaw)
            # Quadcopter X-arms
            a1 = np.array([c_y - s_y, s_y + c_y, 0]) * arm / math.sqrt(2)
            a2 = np.array([-c_y - s_y, -s_y + c_y, 0]) * arm / math.sqrt(2)

            ax_3d.plot([dp[0] - a1[0], dp[0] + a1[0]], [dp[1] - a1[1], dp[1] + a1[1]], [dp[2], dp[2]], color=TEXT, lw=2.2)
            ax_3d.plot([dp[0] - a2[0], dp[0] + a2[0]], [dp[1] - a2[1], dp[1] + a2[1]], [dp[2], dp[2]], color=TEXT, lw=2.2)

            # Rotor discs
            for tip in [a1, -a1, a2, -a2]:
                r_tip = dp + tip
                r_disc = 0.09
                th = np.linspace(0, 2 * np.pi, 12)
                ax_3d.plot(r_tip[0] + r_disc * np.cos(th), r_tip[1] + r_disc * np.sin(th), np.full(12, dp[2]), color=NEON_CYAN, lw=1.0)

            # Heading arrow
            fwd_len = 0.35
            ax_3d.quiver(dp[0], dp[1], dp[2], fwd_len * c_y, fwd_len * s_y, 0, color=NEON_CYAN, lw=1.5, arrow_length_ratio=0.3)

            # Vertical altitude tether & floor shadow
            ax_3d.plot([dp[0], dp[0]], [dp[1], dp[1]], [0, dp[2]], color=MUTED, lw=0.8, linestyle=":")
            ax_3d.plot([dp[0]], [dp[1]], [0], "o", color=NEON_CYAN, ms=6, alpha=0.5)

        ax_3d.set_xlim(-hx, hx)
        ax_3d.set_ylim(-hy, hy)
        ax_3d.set_zlim(0, sz)
        ax_3d.set_xticklabels([])
        ax_3d.set_yticklabels([])
        ax_3d.set_zticklabels([])
        ax_3d.view_init(elev=28, azim=-62)
        ax_3d.set_title("3D ARENA // DRONE KINEMATICS", color=TEXT, fontsize=8.5, fontweight="bold", loc="left", pad=0, fontfamily="monospace")

        # =====================================================================
        # 4. DESCENDING NEURON FIRING (Hz)
        # =====================================================================
        ax_desc = fig.add_subplot(gs[2, 1])
        self._style(ax_desc, "DESCENDING MOTOR NEURONS // FIRING RATE (Hz)")
        dn_names = list(self.brain.output_specs)
        vals = [info.rates.get(k, 0.0) for k in dn_names]
        colors = [
            NEON_PINK if "p01" in k else ("#fb7185" if "p03" in k else NEON_GREEN)
            for k in dn_names
        ]
        bars = ax_desc.bar(range(len(dn_names)), vals, color=colors, width=0.6, edgecolor=GRID)
        for b, v in zip(bars, vals):
            if v > 0.5:
                ax_desc.text(b.get_x() + b.get_width() / 2, v + 2, f"{v:.1f}", ha="center", color=TEXT, fontsize=7, fontfamily="monospace")
        ax_desc.set_xticks(range(len(dn_names)))
        ax_desc.set_xticklabels(dn_names, fontsize=7.5, color=TEXT, fontfamily="monospace")
        ax_desc.set_ylim(0, max(50, max(vals + [10]) * 1.25))
        ax_desc.grid(axis="y", color=GRID, lw=0.5)

        # =====================================================================
        # 5. CONNECTOME SPIKE RASTER
        # =====================================================================
        ax_rast = fig.add_subplot(gs[0:2, 2])
        self._style(ax_rast, "CONNECTOME SPIKE RASTER // NEURAL ACTIVITY")
        if self.raster:
            ts = np.concatenate([np.full(p.size, tt) for tt, p in self.raster])
            ps = np.concatenate([p for _, p in self.raster])
            rows = self.row_of[ps]
            cols = np.where(self.roles[ps] == 1, NEON_CYAN, np.where(self.roles[ps] == 2, NEON_PINK, NEON_GREEN))
            ax_rast.scatter(ts, rows, s=1.2, c=cols, marker="|", linewidths=0.6)
        ax_rast.set_xlim(t - self.history_s, t + 0.02)
        ax_rast.set_ylim(-2, self.roles.size + 2)
        ax_rast.set_yticks([])
        ax_rast.set_xlabel("Time (s)", color=MUTED, fontsize=7.5)
        ax_rast.text(
            0.03,
            0.96,
            f"Active Spikes: {info.spikes:,}",
            transform=ax_rast.transAxes,
            color=NEON_GREEN,
            fontsize=7.5,
            fontfamily="monospace",
        )

        # =====================================================================
        # 6. FLIGHT COMMANDS & CONTROL BAR
        # =====================================================================
        ax_cmd = fig.add_subplot(gs[2, 2])
        self._style(ax_cmd, f"MOTOR ACTUATION // [{mode_str}]")
        c = info.cmd
        axes_names = ["throttle", "yaw", "forward", "lateral"]
        cmd_vals = [getattr(c, a, 0.0) for a in axes_names]
        cmd_colors = [NEON_CYAN if v >= 0 else NEON_PINK for v in cmd_vals]
        ax_cmd.barh(range(4), cmd_vals, color=cmd_colors, height=0.55, edgecolor=GRID)
        ax_cmd.set_yticks(range(4))
        ax_cmd.set_yticklabels(axes_names, fontsize=7.5, color=TEXT, fontfamily="monospace")
        ax_cmd.set_xlim(-1, 1)
        ax_cmd.axvline(0, color=GRID, lw=1)
        ax_cmd.grid(axis="x", color=GRID, lw=0.5)

        if c.escape:
            ax_cmd.text(
                0.98,
                0.12,
                "GIANT FIBER ESCAPE",
                transform=ax_cmd.transAxes,
                ha="right",
                color=DANGER,
                fontsize=8,
                fontweight="bold",
                fontfamily="monospace",
            )

        # Controls helper
        fig.text(
            0.5,
            0.015,
            "[N] Neural Mode   [B] Baseline Mode   [M] Manual Mode   [E] Next Arena   [SPACE] Pause   [R] Reset   [Q] Quit",
            color=MUTED,
            fontsize=7.5,
            ha="center",
            fontfamily="monospace",
        )

        fig.canvas.draw()
        buf = np.asarray(fig.canvas.buffer_rgba())[..., :3]
        return buf.copy()

    def close(self) -> None:
        plt.close(self.fig)


def save_gif(frames: list[np.ndarray], path: str, fps: int = 10, scale: float = 0.62) -> None:
    from PIL import Image

    imgs = []
    for f in frames:
        im = Image.fromarray(f)
        if scale != 1.0:
            im = im.resize((int(im.width * scale), int(im.height * scale)), Image.LANCZOS)
        imgs.append(im.convert("P", palette=Image.ADAPTIVE, colors=128))
    imgs[0].save(path, save_all=True, append_images=imgs[1:], duration=int(1000 / fps), loop=0, optimize=True)


class LiveWindow:
    """Shows dashboard frames in an OpenCV window if available.
    
    Captures keyboard events:
    - 'n': Neural mode
    - 'b': Baseline mode
    - 'm': Manual mode
    - 'w'/'s'/'a'/'d'/'i'/'k': Manual piloting
    - 'r': Reset
    - 'q': Quit
    """

    def __init__(self, name: str = "FLYBRAIN"):
        try:
            import cv2

            self.cv2 = cv2
        except ImportError:
            self.cv2 = None
            print("OpenCV not installed: no live window (pip install 'flydrones[vision]')")
        self.name = name
        self.last_key = -1

    def show(self, rgb: np.ndarray) -> bool:
        if self.cv2 is None:
            return True
        self.cv2.imshow(self.name, rgb[..., ::-1])
        key = self.cv2.waitKey(1) & 0xFF
        self.last_key = key if key != 255 else -1
        return key != ord("q")

    def close(self) -> None:
        if self.cv2 is not None:
            self.cv2.destroyAllWindows()
