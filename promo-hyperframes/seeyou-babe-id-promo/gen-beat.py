#!/usr/bin/env python3
"""
Synthesizes an energetic, colorful 122 BPM indie-pop groove soundtrack (30.00s, 48kHz stereo)
with punchy kick, crisp clap/hi-hat, bouncy synth bass, euphoric chords, transition whooshes,
shutter clicks, cute pop SFX, and finale chime for seeyou babe photobooth HyperFrames promo.
"""
import math
import random
import struct
import sys
import wave

SR = 48000
DUR = 30.0
N = int(SR * DUR)
BPM = 122.0
BEAT = 60.0 / BPM  # ~0.4918s per beat
BAR = BEAT * 4.0   # ~1.9672s per bar

# Euphoric bright pop progression: Fmaj7 -> G6 -> Em7 -> Am9
CHORDS = [
    [174.61, 220.00, 261.63, 329.63],  # Fmaj7
    [196.00, 246.94, 293.66, 329.63],  # G6
    [164.81, 196.00, 246.94, 293.66],  # Em7
    [220.00, 261.63, 329.63, 493.88],  # Am9
]
BASS = [87.31, 98.00, 82.41, 110.00]
LEAD = [
    [523.25, 659.25, 783.99, 659.25, 880.00, 783.99, 659.25, 523.25],
    [587.33, 783.99, 880.00, 783.99, 987.77, 880.00, 783.99, 659.25],
    [493.88, 659.25, 783.99, 659.25, 783.99, 659.25, 587.33, 493.88],
    [523.25, 659.25, 783.99, 880.00, 1046.5, 880.00, 783.99, 659.25],
]

WHOOSH_TIMES = [4.35, 9.35, 15.35, 21.35, 25.85]
SHUTTER_TIMES = [10.6, 11.4, 13.0, 13.8]
POP_TIMES = [1.4, 5.2, 17.5, 19.5, 22.4]


def main() -> None:
    out_path = sys.argv[1]
    L = [0.0] * N
    R = [0.0] * N
    rng = random.Random(2026)

    # 1. Punchy 4-on-the-floor Kick + Snappy Claps (beats 2 & 4) + Crisp 8th Hi-Hats
    total_beats = int(DUR / BEAT)
    for b in range(total_beats):
        t0 = b * BEAT
        if t0 > 28.6:
            continue
        # Kick on every beat
        s0 = int(t0 * SR)
        s1 = min(N, s0 + int(0.16 * SR))
        for i in range(s0, s1):
            lt = (i - s0) / SR
            freq = 48.0 + 115.0 * math.exp(-lt * 34.0)
            phase = 2.0 * math.pi * (48.0 * lt + (115.0 / 34.0) * (1.0 - math.exp(-lt * 34.0)))
            env = math.exp(-lt * 16.0)
            k = 0.42 * math.sin(phase) * env
            L[i] += k
            R[i] += k

        # Crisp clap/snare on beats 2 & 4
        if b % 2 == 1:
            cs0 = int(t0 * SR)
            cs1 = min(N, cs0 + int(0.11 * SR))
            for i in range(cs0, cs1):
                lt = (i - cs0) / SR
                env = math.exp(-lt * 32.0) * (1.0 if lt > 0.008 else 0.7)
                n_val = rng.uniform(-1.0, 1.0) * 0.22 * env
                body = math.sin(2.0 * math.pi * 210.0 * lt) * 0.1 * math.exp(-lt * 45.0)
                L[i] += n_val * 0.95 + body
                R[i] += n_val * 1.05 + body

        # Off-beat sparkly hi-hat
        hs0 = int((t0 + BEAT * 0.5) * SR)
        hs1 = min(N, hs0 + int(0.045 * SR))
        for i in range(hs0, hs1):
            lt = (i - hs0) / SR
            hat = rng.uniform(-1.0, 1.0) * 0.095 * math.exp(-lt * 75.0)
            L[i] += hat * 1.1
            R[i] += hat * 0.9

    # 2. Bouncy Synth Bass + Sparkling Pop Chords + Plucky Lead Arpeggio
    num_bars = int(math.ceil(DUR / BAR))
    for bar_idx in range(num_bars):
        b_start = bar_idx * BAR
        chord = CHORDS[bar_idx % 4]
        bass_f = BASS[bar_idx % 4]
        lead = LEAD[bar_idx % 4]

        # Bouncy 8th-note syncopated synth bass
        for step in range(8):
            if step in (2, 6):
                continue  # groovy syncopation
            st = b_start + step * (BEAT * 0.5)
            if st >= 28.8:
                break
            s0 = int(st * SR)
            s1 = min(N, s0 + int(BEAT * 0.45 * SR))
            f = bass_f * (2.0 if step == 7 else 1.0)
            for i in range(s0, s1):
                lt = (i - s0) / SR
                env = min(1.0, lt / 0.01) * math.exp(-lt * 8.5)
                b_tone = (0.22 * math.sin(2 * math.pi * f * lt) + 0.07 * math.sin(4 * math.pi * f * lt)) * env
                L[i] += b_tone
                R[i] += b_tone

        # Bright sidechained synth chords (pumping on beat!)
        s0 = int(b_start * SR)
        s1 = min(N, int((b_start + BAR) * SR))
        for i in range(s0, s1):
            lt = (i - s0) / SR
            beat_pos = (lt % BEAT) / BEAT
            sidechain = min(1.0, beat_pos * 3.8)  # energetic EDM/pop pump
            bar_env = min(1.0, lt / 0.05) * (0.85 if b_start + lt < 28.5 else math.exp(-(b_start + lt - 28.5) * 2.0))
            vl = 0.0
            vr = 0.0
            for ci, freq in enumerate(chord):
                det = 1.0 + (ci - 1.5) * 0.0018
                w = (0.068 * math.sin(2 * math.pi * freq * det * lt)
                     + 0.024 * math.sin(4 * math.pi * freq * lt)) * sidechain * bar_env
                pan = 0.3 + ci * 0.14
                vl += w * (1.0 - pan * 0.45)
                vr += w * (0.55 + pan * 0.45)
            L[i] += vl
            R[i] += vr

        # Sparkly plucky pop melody (8th notes)
        for step, freq in enumerate(lead):
            st = b_start + step * (BEAT * 0.5)
            if st >= 28.5:
                break
            ns0 = int(st * SR)
            ns1 = min(N, ns0 + int(BEAT * 0.65 * SR))
            pl = 0.65 if step % 2 == 0 else 0.35
            pr = 1.0 - pl
            for i in range(ns0, ns1):
                lt = (i - ns0) / SR
                env = min(1.0, lt / 0.008) * math.exp(-lt * 7.5)
                p = (0.115 * math.sin(2 * math.pi * freq * lt)
                     + 0.035 * math.sin(4 * math.pi * freq * lt) * math.exp(-lt * 14.0)) * env
                L[i] += p * pl
                R[i] += p * pr

    # 3. Stylish Transition Whooshes on Scene Cuts
    for wt in WHOOSH_TIMES:
        s0 = int(wt * SR)
        s1 = min(N, s0 + int(0.28 * SR))
        for i in range(s0, s1):
            lt = (i - s0) / SR
            env = math.sin(math.pi * (lt / 0.28)) ** 1.5
            w_val = rng.uniform(-1.0, 1.0) * 0.16 * env
            L[i] += w_val * (1.0 - lt)
            R[i] += w_val * (0.5 + lt)

    # 4. Crisp Camera Shutter Clicks & Cute Pop SFX
    for st in SHUTTER_TIMES:
        s0 = int(st * SR)
        s1 = min(N, s0 + int(0.075 * SR))
        for i in range(s0, s1):
            lt = (i - s0) / SR
            c = (rng.uniform(-1.0, 1.0) * 0.25 + math.sin(2 * math.pi * 1850 * lt) * 0.18) * math.exp(-lt * 58.0)
            L[i] += c
            R[i] += c

    for pt in POP_TIMES:
        s0 = int(pt * SR)
        s1 = min(N, s0 + int(0.09 * SR))
        for i in range(s0, s1):
            lt = (i - s0) / SR
            f = 380.0 + 620.0 * (lt / 0.09)
            pop = 0.18 * math.sin(2 * math.pi * f * lt) * math.exp(-lt * 32.0)
            L[i] += pop
            R[i] += pop

    # 5. Celebratory Luxury Brand Chime on Final CTA (26.05s)
    for idx, cf in enumerate([523.25, 659.25, 783.99, 1046.5]):
        s0 = int((26.05 + idx * 0.09) * SR)
        s1 = min(N, s0 + int(1.6 * SR))
        for i in range(s0, s1):
            lt = (i - s0) / SR
            env = min(1.0, lt / 0.015) * math.exp(-lt * 2.2)
            chime = 0.12 * math.sin(2 * math.pi * cf * lt) * env
            L[i] += chime
            R[i] += chime

    # Master stereo soft-limit + crisp fade-in/out
    fade_in = int(0.18 * SR)
    fade_out = int(0.9 * SR)
    frames = bytearray(N * 4)
    for i in range(N):
        g = 1.0
        if i < fade_in:
            g = i / fade_in
        elif i > N - fade_out:
            g = max(0.0, (N - i) / fade_out)
        sl = math.tanh(L[i] * g * 1.15)
        sr = math.tanh(R[i] * g * 1.15)
        struct.pack_into("<hh", frames, i * 4, int(sl * 32000), int(sr * 32000))

    with wave.open(out_path, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(frames)

    print(f"Wrote upbeat 122 BPM soundtrack: {out_path}")


if __name__ == "__main__":
    main()
