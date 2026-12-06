"""Baseline conventional flight controller (Artificial Potential Field & Obstacle Avoidance).

Provides a classic, non-neural baseline controller to compare directly against
the biological connectome neural network.
"""

from __future__ import annotations

import math
import numpy as np

from .command import FlightCommand
from ..safety import Telemetry


class BaselineController:
    """Conventional autopilot using Artificial Potential Fields (APF) and reactive obstacle avoidance.

    Generates flight commands by balancing:
    1. Attractive force towards the goal / forward cruise direction.
    2. Repulsive force from nearby obstacles and room boundaries.
    3. Height regulation (holding target altitude).
    """

    def __init__(self, target_alt: float = 1.0, cruise_speed: float = 0.35):
        self.target_alt = target_alt
        self.cruise_speed = cruise_speed

    def update(self, tel: Telemetry, room=None) -> FlightCommand:
        if not tel.flying:
            return FlightCommand.hover("baseline: grounded")

        px = tel.x_m if tel.x_m is not None else 0.0
        py = tel.y_m if tel.y_m is not None else 0.0
        pz = tel.alt_m if tel.alt_m is not None else 0.0
        yaw_rad = math.radians(tel.yaw_deg) if tel.yaw_deg is not None else 0.0

        # 1. Height regulation (throttle)
        alt_err = self.target_alt - pz
        throttle = float(np.clip(alt_err * 1.5, -0.6, 0.6))

        # 2. Attractive force toward target (or forward exploration)
        if room is not None and getattr(room, "target", None) is not None:
            tx, ty, tz = room.target
            f_att_x = tx - px
            f_att_y = ty - py
            dist_t = math.hypot(f_att_x, f_att_y)
            if dist_t > 1e-3:
                f_att_x = (f_att_x / dist_t) * self.cruise_speed
                f_att_y = (f_att_y / dist_t) * self.cruise_speed
        else:
            f_att_x = math.cos(yaw_rad) * self.cruise_speed
            f_att_y = math.sin(yaw_rad) * self.cruise_speed

        # 3. Repulsive force from obstacles and walls
        f_rep_x = 0.0
        f_rep_y = 0.0
        rep_radius = 1.2  # meters

        if room is not None:
            hx = room.size_x / 2.0
            hy = room.size_y / 2.0

            # Wall repulsion
            if px > hx - rep_radius:
                f_rep_x -= (rep_radius - (hx - px)) / rep_radius
            elif px < -hx + rep_radius:
                f_rep_x += (rep_radius - (px - (-hx))) / rep_radius

            if py > hy - rep_radius:
                f_rep_y -= (rep_radius - (hy - py)) / rep_radius
            elif py < -hy + rep_radius:
                f_rep_y += (rep_radius - (py - (-hy))) / rep_radius

            # Box obstacles repulsion
            for b in getattr(room, "boxes", []):
                lo, hi = b.lo, b.hi
                bx = (lo[0] + hi[0]) / 2.0
                by = (lo[1] + hi[1]) / 2.0
                dx = px - bx
                dy = py - by
                d = math.hypot(dx, dy)
                radius_obs = max(hi[0] - lo[0], hi[1] - lo[1]) / 2.0 + 0.3
                if d < radius_obs + rep_radius and d > 1e-3:
                    strength = ((radius_obs + rep_radius) - d) / rep_radius
                    f_rep_x += (dx / d) * strength * 1.5
                    f_rep_y += (dy / d) * strength * 1.5

        # Combine forces
        f_total_x = f_att_x + f_rep_x
        f_total_y = f_att_y + f_rep_y

        # Convert global force to body frame (forward, lateral, yaw)
        heading_x = math.cos(yaw_rad)
        heading_y = math.sin(yaw_rad)
        right_x = math.sin(yaw_rad)
        right_y = -math.cos(yaw_rad)

        fwd_cmd = f_total_x * heading_x + f_total_y * heading_y
        lat_cmd = f_total_x * right_x + f_total_y * right_y

        # If obstacle is directly ahead (repulsive force opposes heading), actively brake
        rep_along_heading = f_rep_x * heading_x + f_rep_y * heading_y
        if rep_along_heading < 0:
            fwd_cmd = max(-0.2, fwd_cmd + rep_along_heading)

        # Desired heading points along total force
        desired_yaw = math.atan2(f_total_y, f_total_x)
        yaw_err = (desired_yaw - yaw_rad + math.pi) % (2 * math.pi) - math.pi
        yaw_cmd = float(np.clip(-yaw_err * 1.5, -0.6, 0.6))

        return FlightCommand(
            throttle=throttle,
            yaw=yaw_cmd,
            forward=float(np.clip(fwd_cmd, -0.4, 0.4)),
            lateral=float(np.clip(lat_cmd, -0.3, 0.3)),
            note="baseline: APF autopilot",
        )
