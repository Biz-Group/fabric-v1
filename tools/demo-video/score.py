"""Fabric: Handover. Original 40-bar underscore and short onboarding cues."""

import json
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io.wavfile import write

here = Path(__file__).resolve().parent / "out" / "review"
sr = 48000
rng = np.random.default_rng(312)
pi = np.pi


def seq(d):
    return np.arange(int(sr * d)) / sr


def smooth(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def freq(n):
    return 440.0 * 2.0 ** ((n - 69) / 12.0)


def put(at, v, x, pan=0):
    start = round(sr * at)
    count = min(len(x), len(bus) - start)
    if count < 1:
        return
    a = (pan + 1) * pi / 4
    bus[start : start + count] += v * x[:count, None] * np.array([np.cos(a), np.sin(a)])


def keys(at, n, v=0.2, life=2.6, pan=0):
    t = seq(life)
    # Felt attack, short tine overtone and two slightly different decay rates.
    phase = 2 * pi * freq(n) * t
    env = smooth(t / 0.012) * np.exp(-t * 3.6 / life) * smooth((life - t) / 0.34)
    p = phase + (0.32 + 0.18 * v) * np.sin(2.003 * phase) * np.exp(-t * 4.3)
    x = (
        np.sin(p)
        + 0.17 * np.sin(2.0007 * phase) * np.exp(-t * 2)
        + 0.044 * np.sin(3.992 * phase) * np.exp(-t * 7)
    ) * env
    put(at, v, x, pan)


def pad(at, n, v, length, p):
    t = seq(length)
    env = smooth(t / 0.58) * smooth((length - t) / 1.02)
    for k in [-1, 1]:
        ph = (
            2 * pi * freq(n) * (1 + k * 0.0014) * t
            + 0.15 * np.sin((1.3 + k * 0.05) * t)
            + rng.uniform(0, 6)
        )
        x = env * (np.sin(ph) + 0.094 * np.sin(2 * ph) + 0.028 * np.sin(3 * ph))
        put(at, v * 0.5, x, p + k * 0.29)


def bass(at, n, v, d):
    t = seq(d)
    ph = 2 * pi * freq(n) * t
    x = (
        (np.sin(ph) + 0.23 * np.sin(2 * ph) + 0.07 * np.sin(3 * ph))
        * smooth(t / 0.055)
        * np.exp(-t * 1.14)
        * smooth((d - t) / 0.25)
    )
    put(at, v, x)


def brush(at, v, pan):
    t = seq(0.16)
    x = sosfilt(butter(2, [3400, 7500], btype="bandpass", fs=sr, output="sos"), rng.normal(size=len(t)))
    put(at, v, x * smooth(t / 0.009) * np.exp(-t * 36), pan)


def air(at, v):
    t = seq(0.88)
    x = sosfilt(butter(2, [370, 1510], btype="bandpass", fs=sr, output="sos"), rng.normal(size=len(t)))
    put(at - 0.54, v, x * smooth(t / 0.54) * smooth((0.88 - t) / 0.34), -0.24)


def signature(at, scale=1):
    for offset, n, v, p in [
        (0, 62, 0.19, -0.22),
        (0.157, 69, 0.135, 0.18),
        (0.39, 76, 0.084, 0.28),
        (0.56, 74, 0.078, 0.05),
    ]:
        keys(at + offset, n, v * scale, 1.75, p)


def start(name):
    global bus, info
    info = json.loads((here / f"cut-{name}.json").read_text(encoding="utf8"))
    bus = np.zeros((int(np.ceil(info["total"] * info["fps"]) * sr / info["fps"]), 2), dtype=np.float64)


def finish(name):
    # Short decorrelated room, a filtered dotted-eighth return, no hard-panned lead.
    dry = bus.copy()
    for ch in [0, 1]:
        t = seq(1.55)
        ir = rng.standard_normal(len(t)) * np.exp(-t * 4.4) * smooth((t - 0.034) / 0.04)
        ir = sosfilt(butter(2, [300, 4100], btype="bandpass", fs=sr, output="sos"), ir)
        ir *= 0.103 / np.linalg.norm(ir)
        bus[:, ch] += fftconvolve(dry[:, ch], ir)[: len(bus)]
        d = round(sr * (0.488 if ch == 0 else 0.491))
        bus[d:, ch] += 0.091 * dry[:-d, 1 - ch]
    bus[:] = sosfilt(butter(2, 48, btype="highpass", fs=sr, output="sos"), bus, axis=0)
    # Soft dips across whole sentences, no per-syllable pumping.
    t = np.arange(len(bus)) / sr
    env = np.zeros(len(t))
    for s in info["vo"].values():
        lo = s["vo"]
        hi = lo + s["dur"]
        a = max(0, int((lo - 0.38) * sr))
        b = min(len(t), int((hi + 0.72) * sr))
        w = smooth((t[a:b] - lo + 0.38) / 0.38) * smooth((hi + 0.72 - t[a:b]) / 0.72)
        env[a:b] = np.maximum(env[a:b], w)
    bus[:] *= (10 ** (-env * (4 if name == "film" else 2.9) / 20) * smooth((t[-1] - t) / 0.7))[:, None]
    bus[:] *= 0.72 / np.max(abs(bus))
    write(here / f"{name}-sound.wav", sr, bus.astype("float32"))


start("film")
beat = 60 / 92
# Bass plus four close voices. Shared tones carry the changes through the handover story.
voicings = {
    "b": (35, 54, 57, 62, 64),
    "g": (43, 55, 59, 62, 69),
    "d": (38, 54, 57, 62, 64),
    "a": (45, 52, 57, 59, 62),
    "e": (40, 55, 59, 62, 66),
    "f": (42, 54, 57, 62, 69),
    "s": (45, 52, 57, 61, 64),
    "r": (38, 54, 57, 62, 66),
}
chart = "bbgg ddff ggaa bbgg ddas ggee bbaa ggdd eeas gdsr".replace(" ", "")
assert len(chart) == 40
for i, c in enumerate(chart):
    at = 0.22 + beat * i * 4
    root, *ch = voicings[c]
    intensity = 0.79 if i < 4 else 0.97 if i < 16 else 1.12 if i < 32 else 0.88
    new = i == 0 or chart[i - 1] != c
    if new:
        length = 2 if i < 39 and chart[i + 1] == c else 1
        for j, n in enumerate(ch):
            pad(max(0.02, at - 0.27), n, 0.058 * intensity, beat * length * 4 + 1.12, (j - 1.5) * 0.19)
            keys(at + j * 0.039, n, 0.15 * intensity * (1 - 0.11 * j), 2.7, (j - 1.5) * 0.21)
    if i < 39:
        bass(at, root, 0.242 * intensity, beat * 3.6)
    if 4 <= i < 35:
        # An offbeat muted pulse to follow the UI.
        if 14 <= i <= 30:
            bass(at + beat * 2.5, root + 12, 0.093, beat * 1.19)
        for k in [0.5, 1.5, 2.5, 3.5]:
            brush(
                at + k * beat + rng.normal(0, 0.008),
                (0.042 if k in (1.5, 3.5) else 0.022) * intensity,
                (-1) ** int(k) * 0.27,
            )
    if 3 <= i < 36:
        pattern = [(1.51, 1), (2.0, 2), (3.5, 0)] if i % 2 == 0 else [(0.03, 2), (0.77, 1), (2.49, 3)]
        if 8 <= i < 14 or 26 <= i < 30:
            pattern = pattern[:1]
        for k, j in pattern:
            keys(
                at + k * beat + rng.normal(0, 0.008),
                ch[j] + (12 if j == 0 else 0),
                0.085 * intensity * rng.uniform(0.8, 1),
                0.93,
                (-1) ** j * 0.32,
            )
for bar, line in [
    (0, [69, 76, 74]),
    (4, [69, 76, 74]),
    (8, [71, 74, 69]),
    (14, [67, 71, 69]),
    (16, [69, 76, 74]),
    (20, [71, 74, 69]),
    (24, [66, 69, 74]),
    (28, [67, 71, 69]),
    (32, [71, 74, 76]),
    (36, [69, 76, 74]),
]:
    for j, (k, n) in enumerate(zip([0.08, 1.52, 3.03], line)):
        keys(0.22 + (bar * 4 + k) * beat, n, [0.134, 0.103, 0.12][j], 2.4, [-0.25, 0.23, 0.05][j])
for at in [10.9, 22.75, 41.33, 62.08, 82.57, 92.75]:
    air(at, 0.065)
for at, n in [
    (3.9, 69),
    (4.88, 64),
    (8.66, 71),
    (16, 69),
    (17.8, 74),
    (39.19, 69),
    (79.95, 74),
    (91.6, 69),
]:
    keys(at, n, 0.085, 1.35, 0.15)
signature(101.95, 1.12)
finish("film")
start("tour")
signature(1.87, 0.82)
signature(100.62, 1.02)
for at, n, v in [
    (15.96, 62, 0.083),
    (36.93, 62, 0.081),
    (39.83, 66, 0.077),
    (42.65, 69, 0.077),
    (49.45, 62, 0.107),
    (49.72, 69, 0.091),
    (73.3, 62, 0.067),
    (74.15, 66, 0.065),
    (75.29, 69, 0.064),
    (80.1, 74, 0.089),
    (89.1, 69, 0.08),
    (90.67, 62, 0.122),
    (90.91, 69, 0.096),
]:
    keys(at, n, v, 1.26, 0.08)
finish("tour")
