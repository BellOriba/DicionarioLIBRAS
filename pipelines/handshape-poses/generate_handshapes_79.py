"""Generate the canonical 79 LIBRAS handshapes dataset (Faria-Nascimento base)
with cross-mappings (Brito 46, Pimenta 61, Felipe 64, SignBank UFSC),
HamNoSys tags, and 15 VRM 1.0 right-hand finger quaternions (`pose_json`).
"""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any


def euler_xyz_to_quat(rx_deg: float, ry_deg: float, rz_deg: float) -> list[float]:
    rx = math.radians(rx_deg) * 0.5
    ry = math.radians(ry_deg) * 0.5
    rz = math.radians(rz_deg) * 0.5

    cx, sx = math.cos(rx), math.sin(rx)
    cy, sy = math.cos(ry), math.sin(ry)
    cz, sz = math.cos(rz), math.sin(rz)

    x = sx * cy * cz + cx * sy * sz
    y = cx * sy * cz - sx * cy * sz
    z = cx * cy * sz + sx * sy * cz
    w = cx * cy * cz - sx * sy * sz

    norm = math.sqrt(x * x + y * y + z * z + w * w) or 1.0
    return [round(x / norm, 5), round(y / norm, 5), round(z / norm, 5), round(w / norm, 5)]


def finger_pose(
    prefix: str,
    prox: float,
    inter: float,
    dist: float,
    spread_z: float = 0.0,
) -> dict[str, list[float]]:
    return {
        f"{prefix}Proximal": euler_xyz_to_quat(prox, 0.0, spread_z),
        f"{prefix}Intermediate": euler_xyz_to_quat(inter, 0.0, 0.0),
        f"{prefix}Distal": euler_xyz_to_quat(dist, 0.0, 0.0),
    }


def build_hand_pose(
    *,
    thumb: tuple[float, float, float, float, float] | tuple[float, float, float, float] = (
        10.0,
        10.0,
        -6.0,
        8.0,
        6.0,
    ),
    index: tuple[float, float, float, float] = (0.0, 0.0, 0.0, 0.0),
    middle: tuple[float, float, float, float] = (0.0, 0.0, 0.0, 0.0),
    ring: tuple[float, float, float, float] = (0.0, 0.0, 0.0, 0.0),
    little: tuple[float, float, float, float] = (0.0, 0.0, 0.0, 0.0),
) -> dict[str, list[float]]:
    """Build 15 right-hand VRM 1.0 finger bone quaternions.

    thumb: (meta_x, meta_y, meta_z, prox_x, dist_x) — or legacy 4-tuple defaulting meta_z=-12
    other fingers: (proximal_x, intermediate_x, distal_x, spread_z)
    """
    if len(thumb) == 5:
        mx, my, mz, px, dx = thumb
    else:
        mx, my, px, dx = thumb
        mz = -12.0

    pose: dict[str, list[float]] = {
        "rightThumbMetacarpal": euler_xyz_to_quat(mx, my, mz),
        "rightThumbProximal": euler_xyz_to_quat(px, 0.0, 0.0),
        "rightThumbDistal": euler_xyz_to_quat(dx, 0.0, 0.0),
    }
    pose.update(finger_pose("rightIndex", *index))
    pose.update(finger_pose("rightMiddle", *middle))
    pose.update(finger_pose("rightRing", *ring))
    pose.update(finger_pose("rightLittle", *little))
    return pose


# Standard finger posture presets (proximal, intermediate, distal, spread_z)
EXT = (0.0, 0.0, 0.0, 0.0)
EXT_L = (0.0, 0.0, 0.0, 10.0)
EXT_R = (0.0, 0.0, 0.0, -10.0)
EXT_W_L = (0.0, 0.0, 0.0, 16.0)
EXT_W_R = (0.0, 0.0, 0.0, -16.0)
CURV = (38.0, 52.0, 42.0, 0.0)
HOOK = (14.0, 78.0, 68.0, 0.0)
BENT = (85.0, 10.0, 5.0, 0.0)
CLOSED = (88.0, 95.0, 70.0, 0.0)
PINCH = (66.0, 62.0, 52.0, 0.0)

# Thumb presets: (meta_x, meta_y, meta_z, prox_x, dist_x)
# Positive meta_x tilts forward (+Z); negative prox_x/dist_x curls thumb tip UP toward fingertips.
# Negative meta_z tilts thumb inward (+X) across palm; positive tilts outward (-X).
THUMB_OUT = (4.0, -10.0, 38.0, 0.0, 0.0)
THUMB_SIDE = (8.0, 4.0, -6.0, 4.0, 4.0)
THUMB_ACROSS = (62.0, 12.0, -64.0, -34.0, -18.0)
THUMB_OPPOSED = (88.0, 12.0, -24.0, -28.0, -30.0)
THUMB_C_ARC = (82.0, 10.0, -16.0, -22.0, -22.0)
THUMB_TUCKED = (44.0, 12.0, -56.0, -18.0, -12.0)


# (num, slug, family, label_pt, brito46, pimenta61, felipe64, signbank, hamnosys, pose_kwargs)
RAW_HANDSHAPES: list[tuple[int, str, str, str, str | None, str | None, str | None, str, str, dict[str, Any]]] = [
    # --- Família 1: Punho Fechado (01-10) ---
    (1, "A", "punho_fechado", "CM 01 — A (punho fechado, polegar lateral)", "01", "01", "01", "CM_A", "hamfist,hamthumboutmod", {"thumb": THUMB_SIDE, "index": CLOSED, "middle": CLOSED, "ring": CLOSED, "little": CLOSED}),
    (2, "S", "punho_fechado", "CM 02 — S (punho fechado, polegar sobre os dedos)", "02", "02", "02", "CM_S", "hamfist,hamthumbacrossmod", {"thumb": THUMB_ACROSS, "index": CLOSED, "middle": CLOSED, "ring": CLOSED, "little": CLOSED}),
    (3, "T", "punho_fechado", "CM 03 — T (polegar entre indicador e médio)", "03", "03", "03", "CM_T", "hamfist,hamthumbacrossmod,hamfinger2", {"thumb": THUMB_TUCKED, "index": (80.0, 92.0, 65.0, 6.0), "middle": CLOSED, "ring": CLOSED, "little": CLOSED}),
    (4, "E", "punho_fechado", "CM 04 — E (dedos curvados sobre o polegar)", "04", "04", "04", "CM_E", "hamfist,hamfingerhookmod", {"thumb": THUMB_TUCKED, "index": (65.0, 85.0, 75.0, 0.0), "middle": (65.0, 85.0, 75.0, 0.0), "ring": (65.0, 85.0, 75.0, 0.0), "little": (65.0, 85.0, 75.0, 0.0)}),
    (5, "A_DEST", "punho_fechado", "CM 05 — A com polegar estendido", "05", "05", "05", "CM_A_POL", "hamfist,hamthumbopenmod", {"thumb": THUMB_OUT, "index": CLOSED, "middle": CLOSED, "ring": CLOSED, "little": CLOSED}),
    (6, "M_FECH", "punho_fechado", "CM 06 — Punho com polegar sob 3 dedos", None, "06", "06", "CM_M_FECH", "hamfist,hamthumbacrossmod", {"thumb": (52.0, 52.0, 35.0, 30.0), "index": (84.0, 90.0, 65.0, 0.0), "middle": (84.0, 90.0, 65.0, 0.0), "ring": (84.0, 90.0, 65.0, 0.0), "little": CLOSED}),
    (7, "N_FECH", "punho_fechado", "CM 07 — Punho com polegar sob 2 dedos", None, "07", "07", "CM_N_FECH", "hamfist,hamthumbacrossmod", {"thumb": (48.0, 48.0, 30.0, 24.0), "index": (82.0, 90.0, 65.0, 0.0), "middle": (82.0, 90.0, 65.0, 0.0), "ring": CLOSED, "little": CLOSED}),
    (8, "A_CURV", "punho_fechado", "CM 08 — A com polegar curvado lateral", None, "08", "08", "CM_A_CURV", "hamfist,hamthumboutmod,hamfingerbendmod", {"thumb": (25.0, 15.0, 35.0, 40.0), "index": CLOSED, "middle": CLOSED, "ring": CLOSED, "little": CLOSED}),
    (9, "S_ALT", "punho_fechado", "CM 09 — Punho compacto com indicador saliente", None, None, "09", "CM_S_IND", "hamfist,hamthumbacrossmod", {"thumb": THUMB_ACROSS, "index": (68.0, 95.0, 75.0, 0.0), "middle": CLOSED, "ring": CLOSED, "little": CLOSED}),
    (10, "A_OPOSTO", "punho_fechado", "CM 10 — Punho com polegar oposto ao indicador", None, None, None, "CM_A_OP", "hamfist,hamthumbopenmod", {"thumb": THUMB_OPPOSED, "index": (75.0, 88.0, 68.0, 0.0), "middle": CLOSED, "ring": CLOSED, "little": CLOSED}),

    # --- Família 2: Mão Aberta / Plana (11-22) ---
    (11, "B_PLANA", "mao_aberta", "CM 11 — B (mão plana, dedos unidos, polegar aduzido)", "06", "09", "10", "CM_B", "hamflathand,hamthumbacrossmod", {"thumb": THUMB_ACROSS, "index": EXT, "middle": EXT, "ring": EXT, "little": EXT}),
    (12, "B_ABERTA", "mao_aberta", "CM 12 — B com polegar estendido", "07", "10", "11", "CM_B_POL", "hamflathand,hamthumboutmod", {"thumb": THUMB_OUT, "index": EXT, "middle": EXT, "ring": EXT, "little": EXT}),
    (13, "5_ABERTA", "mao_aberta", "CM 13 — 5 (mão aberta, dedos estendidos e separados)", "08", "11", "12", "CM_5", "hamfinger2345,hamthumboutmod", {"thumb": THUMB_OUT, "index": EXT_L, "middle": (0.0, 0.0, 0.0, 3.0), "ring": (0.0, 0.0, 0.0, -4.0), "little": EXT_R}),
    (14, "4_ABERTA", "mao_aberta", "CM 14 — 4 (quatro dedos separados, polegar aduzido)", "09", "12", "13", "CM_4", "hamfinger2345,hamthumbacrossmod", {"thumb": THUMB_ACROSS, "index": EXT_L, "middle": (0.0, 0.0, 0.0, 3.0), "ring": (0.0, 0.0, 0.0, -4.0), "little": EXT_R}),
    (15, "B_DOBRADA", "mao_aberta", "CM 15 — B dobrada (90° na articulação proximal)", "10", "13", "14", "CM_B_DOB", "hamflathand,hamfingerbendmod", {"thumb": THUMB_ACROSS, "index": BENT, "middle": BENT, "ring": BENT, "little": BENT}),
    (16, "B_DOBRADA_POL", "mao_aberta", "CM 16 — B dobrada com polegar estendido", "11", "14", "15", "CM_B_DOB_POL", "hamflathand,hamfingerbendmod,hamthumboutmod", {"thumb": THUMB_OUT, "index": BENT, "middle": BENT, "ring": BENT, "little": BENT}),
    (17, "5_DOBRADA", "mao_aberta", "CM 17 — 5 dobrada (dedos separados em ângulo reto)", None, "15", "16", "CM_5_DOB", "hamfinger2345,hamfingerbendmod", {"thumb": THUMB_OUT, "index": (78.0, 12.0, 5.0, 10.0), "middle": (78.0, 12.0, 5.0, 3.0), "ring": (78.0, 12.0, 5.0, -4.0), "little": (78.0, 12.0, 5.0, -10.0)}),
    (18, "B_CONCHA", "mao_aberta", "CM 18 — Mão em concha (dedos unidos levemente curvados)", "12", "16", "17", "CM_CONCHA", "hamflathand,hamfingercurvedmod", {"thumb": THUMB_SIDE, "index": (22.0, 28.0, 22.0, 0.0), "middle": (22.0, 28.0, 22.0, 0.0), "ring": (22.0, 28.0, 22.0, 0.0), "little": (22.0, 28.0, 22.0, 0.0)}),
    (19, "B_SEMI", "mao_aberta", "CM 19 — B semi-inclinada", None, "17", "18", "CM_B_SEMI", "hamflathand,hamfingerstraightmod", {"thumb": THUMB_SIDE, "index": (35.0, 5.0, 0.0, 0.0), "middle": (35.0, 5.0, 0.0, 0.0), "ring": (35.0, 5.0, 0.0, 0.0), "little": (35.0, 5.0, 0.0, 0.0)}),
    (20, "5_AMPLA", "mao_aberta", "CM 20 — 5 hiperestendida (abertura máxima)", None, None, "19", "CM_5_MAX", "hamfinger2345,hamthumbopenmod", {"thumb": (-18.0, -25.0, -5.0, 0.0), "index": EXT_W_L, "middle": (0.0, 0.0, 0.0, 5.0), "ring": (0.0, 0.0, 0.0, -5.0), "little": EXT_W_R}),
    (21, "B_MEDIO_FLET", "mao_aberta", "CM 21 — Mão aberta com dedo médio projetado", "13", "18", "20", "CM_5_MED", "hamfinger2345,hammiddlefinger,hamfingerbendmod", {"thumb": THUMB_OUT, "index": EXT_L, "middle": (55.0, 15.0, 5.0, 0.0), "ring": EXT_R, "little": EXT_R}),
    (22, "B_ANELAR_FLET", "mao_aberta", "CM 22 — Mão aberta com anelar projetado", None, "19", "21", "CM_5_ANE", "hamfinger2345,hamringfinger,hamfingerbendmod", {"thumb": THUMB_OUT, "index": EXT_L, "middle": EXT, "ring": (55.0, 15.0, 5.0, 0.0), "little": EXT_R}),

    # --- Família 3: Um Dedo (23-35) ---
    (23, "1_IND", "um_dedo", "CM 23 — 1 (indicador estendido)", "14", "20", "22", "CM_1", "hamfinger2,hamthumbacrossmod", {"thumb": THUMB_ACROSS, "index": EXT, "middle": CLOSED, "ring": CLOSED, "little": CLOSED}),
    (24, "D", "um_dedo", "CM 24 — D (indicador estendido, polegar toca médio)", "15", "21", "23", "CM_D", "hamfinger2,hamthumbopenmod", {"thumb": THUMB_OPPOSED, "index": EXT, "middle": (62.0, 68.0, 50.0, 0.0), "ring": CLOSED, "little": CLOSED}),
    (25, "G", "um_dedo", "CM 25 — G (indicador e polegar paralelos)", "16", "22", "24", "CM_G", "hamfinger2,hamthumboutmod", {"thumb": (10.0, 5.0, 5.0, 0.0), "index": EXT, "middle": CLOSED, "ring": CLOSED, "little": CLOSED}),
    (26, "L", "um_dedo", "CM 26 — L (indicador e polegar em ângulo reto)", "17", "23", "25", "CM_L", "hamfinger2,hamthumbopenmod", {"thumb": THUMB_OUT, "index": EXT, "middle": CLOSED, "ring": CLOSED, "little": CLOSED}),
    (27, "X", "um_dedo", "CM 27 — X (indicador em gancho)", "18", "24", "26", "CM_X", "hamfinger2,hamfingerhookmod", {"thumb": THUMB_ACROSS, "index": HOOK, "middle": CLOSED, "ring": CLOSED, "little": CLOSED}),
    (28, "X_POL", "um_dedo", "CM 28 — X com polegar estendido (gancho aberto)", "19", "25", "27", "CM_X_POL", "hamfinger2,hamfingerhookmod,hamthumboutmod", {"thumb": THUMB_OUT, "index": HOOK, "middle": CLOSED, "ring": CLOSED, "little": CLOSED}),
    (29, "I", "um_dedo", "CM 29 — I (dedo mínimo estendido)", "20", "26", "28", "CM_I", "hamfinger2,hampinky,hamthumbacrossmod", {"thumb": THUMB_ACROSS, "index": CLOSED, "middle": CLOSED, "ring": CLOSED, "little": EXT}),
    (30, "Y", "um_dedo", "CM 30 — Y (polegar e mínimo estendidos)", "21", "27", "29", "CM_Y", "hamfinger2,hampinky,hamthumboutmod", {"thumb": THUMB_OUT, "index": CLOSED, "middle": CLOSED, "ring": CLOSED, "little": EXT_R}),
    (31, "I_CURV", "um_dedo", "CM 31 — Mínimo curvado em gancho", None, "28", "30", "CM_I_CURV", "hampinky,hamfingerhookmod", {"thumb": THUMB_ACROSS, "index": CLOSED, "middle": CLOSED, "ring": CLOSED, "little": HOOK}),
    (32, "MEDIO_EST", "um_dedo", "CM 32 — Dedo médio estendido isolado", "22", "29", "31", "CM_MED", "hammiddlefinger", {"thumb": THUMB_ACROSS, "index": CLOSED, "middle": EXT, "ring": CLOSED, "little": CLOSED}),
    (33, "MEDIO_CURV", "um_dedo", "CM 33 — Dedo médio curvado com polegar aberto", None, "30", "32", "CM_MED_CURV", "hammiddlefinger,hamfingerbendmod,hamthumboutmod", {"thumb": THUMB_OUT, "index": CLOSED, "middle": (55.0, 20.0, 10.0, 0.0), "ring": CLOSED, "little": CLOSED}),
    (34, "IND_DOBR", "um_dedo", "CM 34 — Indicador dobrado na base (90°)", None, None, "33", "CM_1_DOB", "hamfinger2,hamfingerbendmod", {"thumb": THUMB_ACROSS, "index": BENT, "middle": CLOSED, "ring": CLOSED, "little": CLOSED}),
    (35, "L_CURV", "um_dedo", "CM 35 — L com indicador curvado", None, None, None, "CM_L_CURV", "hamfinger2,hamfingercurvedmod,hamthumboutmod", {"thumb": THUMB_OUT, "index": CURV, "middle": CLOSED, "ring": CLOSED, "little": CLOSED}),

    # --- Família 4: Dois Dedos (36-50) ---
    (36, "V", "dois_dedos", "CM 36 — V / 2 (indicador e médio separados)", "23", "31", "34", "CM_V", "hamfinger23spread,hamthumbacrossmod", {"thumb": THUMB_ACROSS, "index": EXT_L, "middle": EXT_R, "ring": CLOSED, "little": CLOSED}),
    (37, "U", "dois_dedos", "CM 37 — U (indicador e médio unidos)", "24", "32", "35", "CM_U", "hamfinger23,hamthumbacrossmod", {"thumb": THUMB_ACROSS, "index": EXT, "middle": EXT, "ring": CLOSED, "little": CLOSED}),
    (38, "R", "dois_dedos", "CM 38 — R (indicador e médio cruzados)", "25", "33", "36", "CM_R", "hamfinger23,hamfingercrossmod", {"thumb": THUMB_ACROSS, "index": (5.0, 0.0, 0.0, -8.0), "middle": (12.0, 5.0, 0.0, 8.0), "ring": CLOSED, "little": CLOSED}),
    (39, "K", "dois_dedos", "CM 39 — K / P (indicador e médio com polegar entre eles)", "26", "34", "37", "CM_K", "hamfinger23spread,hamthumbopenmod", {"thumb": (36.0, 12.0, -36.0, -18.0, -10.0), "index": (0.0, 0.0, 0.0, 8.0), "middle": (42.0, 8.0, 0.0, -6.0), "ring": CLOSED, "little": CLOSED}),
    (40, "H", "dois_dedos", "CM 40 — H (indicador e médio estendidos com polegar intermediário)", "27", "35", "38", "CM_H", "hamfinger23,hamthumbopenmod", {"thumb": (34.0, 12.0, -34.0, -16.0, -8.0), "index": EXT, "middle": (22.0, 5.0, 0.0, 0.0), "ring": CLOSED, "little": CLOSED}),
    (41, "V_CURV", "dois_dedos", "CM 41 — V curvado (garra dupla)", "28", "36", "39", "CM_V_CURV", "hamfinger23spread,hamfingerhookmod", {"thumb": THUMB_ACROSS, "index": (25.0, 65.0, 55.0, 8.0), "middle": (25.0, 65.0, 55.0, -8.0), "ring": CLOSED, "little": CLOSED}),
    (42, "U_CURV", "dois_dedos", "CM 42 — U curvado (indicador e médio unidos em gancho)", "29", "37", "40", "CM_U_CURV", "hamfinger23,hamfingerhookmod", {"thumb": THUMB_ACROSS, "index": HOOK, "middle": HOOK, "ring": CLOSED, "little": CLOSED}),
    (43, "V_POL", "dois_dedos", "CM 43 — 3 em LIBRAS / V com polegar aberto", "30", "38", "41", "CM_3_LIBRAS", "hamfinger23spread,hamthumboutmod", {"thumb": THUMB_OUT, "index": EXT_L, "middle": EXT_R, "ring": CLOSED, "little": CLOSED}),
    (44, "U_POL", "dois_dedos", "CM 44 — U com polegar estendido", "31", "39", "42", "CM_U_POL", "hamfinger23,hamthumboutmod", {"thumb": THUMB_OUT, "index": EXT, "middle": EXT, "ring": CLOSED, "little": CLOSED}),
    (45, "N_DEDOS", "dois_dedos", "CM 45 — N (indicador e médio unidos estendidos)", "32", "40", "43", "CM_N", "hamfinger23,hamthumbacrossmod", {"thumb": THUMB_ACROSS, "index": EXT, "middle": EXT, "ring": CLOSED, "little": CLOSED}),
    (46, "ILY_2", "dois_dedos", "CM 46 — Indicador e mínimo estendidos (chifres)", "33", "41", "44", "CM_CHIFRES", "hamfinger2,hampinky,hamthumbacrossmod", {"thumb": THUMB_ACROSS, "index": EXT_L, "middle": CLOSED, "ring": CLOSED, "little": EXT_R}),
    (47, "ILY", "dois_dedos", "CM 47 — ILY (polegar, indicador e mínimo estendidos)", "34", "42", "45", "CM_ILY", "hamfinger2,hampinky,hamthumboutmod", {"thumb": THUMB_OUT, "index": EXT_L, "middle": CLOSED, "ring": CLOSED, "little": EXT_R}),
    (48, "V_DOBR", "dois_dedos", "CM 48 — V dobrado em 90°", None, "43", "46", "CM_V_DOB", "hamfinger23spread,hamfingerbendmod", {"thumb": THUMB_ACROSS, "index": (80.0, 10.0, 5.0, 10.0), "middle": (80.0, 10.0, 5.0, -10.0), "ring": CLOSED, "little": CLOSED}),
    (49, "R_POL", "dois_dedos", "CM 49 — R com polegar aberto", None, None, "47", "CM_R_POL", "hamfinger23,hamfingercrossmod,hamthumboutmod", {"thumb": THUMB_OUT, "index": (5.0, 0.0, 0.0, -8.0), "middle": (12.0, 5.0, 0.0, 8.0), "ring": CLOSED, "little": CLOSED}),
    (50, "CHIFRES_CURV", "dois_dedos", "CM 50 — Indicador e mínimo curvados", None, None, None, "CM_CHIFRES_CURV", "hamfinger2,hampinky,hamfingerhookmod", {"thumb": THUMB_ACROSS, "index": HOOK, "middle": CLOSED, "ring": CLOSED, "little": HOOK}),

    # --- Família 5: Três Dedos (51-59) ---
    (51, "W", "tres_dedos", "CM 51 — W / 6 (indicador, médio e anelar separados)", "35", "44", "48", "CM_W", "hamfinger2345,hampinky,hamthumbacrossmod", {"thumb": THUMB_ACROSS, "index": EXT_L, "middle": EXT, "ring": EXT_R, "little": CLOSED}),
    (52, "M", "tres_dedos", "CM 52 — M (indicador, médio e anelar unidos estendidos)", "36", "45", "49", "CM_M", "hamfinger2345,hampinky,hamthumbacrossmod", {"thumb": THUMB_ACROSS, "index": EXT, "middle": EXT, "ring": EXT, "little": CLOSED}),
    (53, "3_UNIDOS", "tres_dedos", "CM 53 — Três dedos unidos estendidos", "37", "46", "50", "CM_3_UN", "hamfinger2345,hampinky", {"thumb": THUMB_ACROSS, "index": EXT, "middle": EXT, "ring": EXT, "little": CLOSED}),
    (54, "W_CURV", "tres_dedos", "CM 54 — W curvado (três dedos em garra)", None, "47", "51", "CM_W_CURV", "hamfinger2345,hampinky,hamfingerhookmod", {"thumb": THUMB_ACROSS, "index": (28.0, 62.0, 50.0, 8.0), "middle": (28.0, 62.0, 50.0, 0.0), "ring": (28.0, 62.0, 50.0, -8.0), "little": CLOSED}),
    (55, "W_POL", "tres_dedos", "CM 55 — Três dedos separados com polegar aberto", None, "48", "52", "CM_W_POL", "hamfinger2345,hampinky,hamthumboutmod", {"thumb": THUMB_OUT, "index": EXT_L, "middle": EXT, "ring": EXT_R, "little": CLOSED}),
    (56, "F", "tres_dedos", "CM 56 — F (médio, anelar e mínimo estendidos; indicador toca polegar)", "38", "49", "53", "CM_F", "hampinch12,hamfinger2345", {"thumb": THUMB_OPPOSED, "index": PINCH, "middle": EXT_L, "ring": EXT, "little": EXT_R}),
    (57, "F_UNIDOS", "tres_dedos", "CM 57 — F com 3 dedos unidos", "39", "50", "54", "CM_F_UN", "hampinch12,hamflathand", {"thumb": THUMB_OPPOSED, "index": PINCH, "middle": EXT, "ring": EXT, "little": EXT}),
    (58, "7_LIBRAS", "tres_dedos", "CM 58 — 7 (polegar e indicador unidos, demais fechados/estendidos)", None, "51", "55", "CM_7", "hampinch12,hamfingerbendmod", {"thumb": THUMB_OPPOSED, "index": (60.0, 35.0, 20.0, 0.0), "middle": CLOSED, "ring": CLOSED, "little": CLOSED}),
    (59, "TRES_MED_ANE_MIN", "tres_dedos", "CM 59 — Médio, anelar e mínimo estendidos (indicador fechado)", None, None, "56", "CM_3_ULT", "hamfinger2345,hamindexfinger", {"thumb": THUMB_ACROSS, "index": CLOSED, "middle": EXT_L, "ring": EXT, "little": EXT_R}),

    # --- Família 6: Quatro Dedos (60-63) ---
    (60, "4_UNIDOS", "quatro_dedos", "CM 60 — Quatro dedos unidos, polegar oposto", None, "52", "57", "CM_4_UN", "hamflathand,hamthumbopenmod", {"thumb": THUMB_OPPOSED, "index": EXT, "middle": EXT, "ring": EXT, "little": EXT}),
    (61, "4_CURV", "quatro_dedos", "CM 61 — Quatro dedos em garra, polegar aduzido", None, "53", "58", "CM_4_CURV", "hamfinger2345,hamfingerhookmod,hamthumbacrossmod", {"thumb": THUMB_ACROSS, "index": (30.0, 62.0, 50.0, 8.0), "middle": (30.0, 62.0, 50.0, 2.0), "ring": (30.0, 62.0, 50.0, -3.0), "little": (30.0, 62.0, 50.0, -8.0)}),
    (62, "4_DOBR", "quatro_dedos", "CM 62 — Quatro dedos separados dobrados a 90°", None, None, None, "CM_4_DOB", "hamfinger2345,hamfingerbendmod,hamthumbacrossmod", {"thumb": THUMB_ACROSS, "index": (80.0, 12.0, 5.0, 10.0), "middle": (80.0, 12.0, 5.0, 3.0), "ring": (80.0, 12.0, 5.0, -3.0), "little": (80.0, 12.0, 5.0, -10.0)}),
    (63, "4_ESCALA", "quatro_dedos", "CM 63 — Quatro dedos em degrau (flexão progressiva)", None, None, None, "CM_4_DEG", "hamfinger2345,hamfingercurvedmod", {"thumb": THUMB_ACROSS, "index": (12.0, 15.0, 10.0, 6.0), "middle": (24.0, 28.0, 20.0, 2.0), "ring": (38.0, 42.0, 30.0, -2.0), "little": (52.0, 55.0, 40.0, -6.0)}),

    # --- Família 7: Curvada / Garra (64-71) ---
    (64, "C", "curvada_garra", "CM 64 — C (mão em C, dedos unidos curvados)", "40", "54", "59", "CM_C", "hamceeall", {"thumb": THUMB_C_ARC, "index": CURV, "middle": CURV, "ring": CURV, "little": CURV}),
    (65, "C_ABERTA", "curvada_garra", "CM 65 — C aberta (garra de 5 dedos separados)", "41", "55", "60", "CM_5_GARRA", "hamceeall,hamfinger2345", {"thumb": (30.0, 45.0, 25.0, 30.0), "index": (35.0, 58.0, 48.0, 10.0), "middle": (35.0, 58.0, 48.0, 3.0), "ring": (35.0, 58.0, 48.0, -4.0), "little": (35.0, 58.0, 48.0, -10.0)}),
    (66, "C_PEQ", "curvada_garra", "CM 66 — C pequena (apenas indicador e polegar em C)", "42", "56", "61", "CM_C_PEQ", "hamcee12", {"thumb": THUMB_OPPOSED, "index": CURV, "middle": CLOSED, "ring": CLOSED, "little": CLOSED}),
    (67, "C_DUP", "curvada_garra", "CM 67 — C com indicador e médio curvados", None, "57", "62", "CM_C_2", "hamcee12,hamfinger23", {"thumb": THUMB_OPPOSED, "index": CURV, "middle": CURV, "ring": CLOSED, "little": CLOSED}),
    (68, "C_ABERTA_AMPLA", "curvada_garra", "CM 68 — C ampla (curvatura suave)", None, None, None, "CM_C_AMPLA", "hamceeopen", {"thumb": (22.0, 40.0, 12.0, 10.0), "index": (20.0, 30.0, 22.0, 0.0), "middle": (20.0, 30.0, 22.0, 0.0), "ring": (20.0, 30.0, 22.0, 0.0), "little": (20.0, 30.0, 22.0, 0.0)}),
    (69, "GARRA_FECH", "curvada_garra", "CM 69 — Garra tensionada (articulações distais flexionadas)", None, None, None, "CM_GARRA_T", "hamfinger2345,hamfingerhookmod", {"thumb": (25.0, 35.0, 38.0, 45.0), "index": (15.0, 72.0, 68.0, 8.0), "middle": (15.0, 72.0, 68.0, 2.0), "ring": (15.0, 72.0, 68.0, -3.0), "little": (15.0, 72.0, 68.0, -8.0)}),
    (70, "C_MEDIO", "curvada_garra", "CM 70 — C com médio destacado", None, None, None, "CM_C_MED", "hamceeall,hammiddlefinger", {"thumb": THUMB_OPPOSED, "index": (28.0, 40.0, 30.0, 4.0), "middle": (48.0, 60.0, 48.0, 0.0), "ring": (28.0, 40.0, 30.0, -4.0), "little": (28.0, 40.0, 30.0, -6.0)}),
    (71, "C_CEDILHA", "curvada_garra", "CM 71 — Ç (base C para micro-animação tremida)", None, None, None, "CM_CEDILHA", "hamceeall", {"thumb": THUMB_C_ARC, "index": CURV, "middle": CURV, "ring": CURV, "little": CURV}),

    # --- Família 8: Pinça / Anel (72-79) ---
    (72, "O", "pinca_anel", "CM 72 — O (todos os dedos tocam o polegar em anel)", "43", "58", "63", "CM_O", "hampinchall", {"thumb": THUMB_OPPOSED, "index": PINCH, "middle": PINCH, "ring": PINCH, "little": PINCH}),
    (73, "O_PEQ", "pinca_anel", "CM 73 — Pinça pequena (indicador e polegar unidos)", "44", "59", "64", "CM_PINCA_1", "hampinch12", {"thumb": THUMB_OPPOSED, "index": PINCH, "middle": CLOSED, "ring": CLOSED, "little": CLOSED}),
    (74, "O_BICO", "pinca_anel", "CM 74 — Bico de pato (dedos estendidos juntos tocando polegar)", "45", "60", None, "CM_BICO", "hampinchall,hamfingerstraightmod", {"thumb": (45.0, 50.0, 12.0, 8.0), "index": (72.0, 12.0, 8.0, 0.0), "middle": (72.0, 12.0, 8.0, 0.0), "ring": (72.0, 12.0, 8.0, 0.0), "little": (72.0, 12.0, 8.0, 0.0)}),
    (75, "O_2_BICO", "pinca_anel", "CM 75 — Pinça achatada (indicador estendido toca polegar)", "46", "61", None, "CM_BICO_2", "hampinch12,hamfingerstraightmod", {"thumb": (42.0, 48.0, 10.0, 5.0), "index": (68.0, 12.0, 8.0, 0.0), "middle": CLOSED, "ring": CLOSED, "little": CLOSED}),
    (76, "PINCA_MED", "pinca_anel", "CM 76 — Pinça com dedo médio (polegar toca médio)", None, None, None, "CM_PINCA_MED", "hampinch12,hammiddlefinger", {"thumb": THUMB_OPPOSED, "index": EXT, "middle": PINCH, "ring": EXT, "little": EXT}),
    (77, "PINCA_ANE", "pinca_anel", "CM 77 — Pinça com dedo anelar", None, None, None, "CM_PINCA_ANE", "hampinch12,hamringfinger", {"thumb": THUMB_OPPOSED, "index": EXT, "middle": EXT, "ring": PINCH, "little": EXT}),
    (78, "PINCA_MIN", "pinca_anel", "CM 78 — Pinça com dedo mínimo", None, None, None, "CM_PINCA_MIN", "hampinch12,hampinky", {"thumb": THUMB_OPPOSED, "index": EXT, "middle": EXT, "ring": EXT, "little": PINCH}),
    (79, "PINCA_DUP", "pinca_anel", "CM 79 — Pinça dupla (indicador e médio tocam polegar)", None, None, None, "CM_PINCA_2", "hampinch12,hamfinger23", {"thumb": THUMB_OPPOSED, "index": PINCH, "middle": PINCH, "ring": CLOSED, "little": CLOSED}),
]


def main() -> None:
    assert len(RAW_HANDSHAPES) == 79, f"Expected 79 handshapes, got {len(RAW_HANDSHAPES)}"
    items: list[dict[str, Any]] = []
    for num, slug, family, label_pt, brito46, pimenta61, felipe64, signbank, hamnosys, pose_kw in RAW_HANDSHAPES:
        items.append(
            {
                "code": f"CM_{num:02d}_{slug}",
                "family": family,
                "label_pt": label_pt,
                "ref_brito_46": brito46,
                "ref_pimenta_61": pimenta61,
                "ref_felipe_64": felipe64,
                "ref_faria_79": f"{num:02d}",
                "ref_signbank_ufsc": signbank,
                "hamnosys_symbol": hamnosys,
                "pose_json": build_hand_pose(**pose_kw),
                "thumbnail_url": None,
            }
        )

    out_path = Path(__file__).resolve().parent / "handshapes_79.json"
    out_path.write_text(json.dumps(items, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {len(items)} handshapes to {out_path}")


if __name__ == "__main__":
    main()
