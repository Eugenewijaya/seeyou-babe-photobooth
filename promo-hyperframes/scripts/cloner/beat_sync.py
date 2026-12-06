#!/usr/bin/env python3
"""
Pure-Python + FFmpeg audio BPM, downbeat phase, 4-beat bar markers, and quarter-second RMS analyzer.
Zero pip dependencies required (stdlib + ffmpeg).
"""
import argparse
import json
import math
import struct
import subprocess


def analyze_beats(audio_path, start=0.0, duration=None, bpm_override=None):
    cmd = ["ffmpeg", "-v", "error"]
    if start > 0:
        cmd += ["-ss", str(start)]
    if duration:
        cmd += ["-t", str(duration)]
    cmd += ["-i", audio_path, "-ac", "1", "-ar", "22050", "-f", "s16le", "-"]
    raw = subprocess.check_output(cmd)
    n = len(raw) // 2
    samples = struct.unpack(f"<{n}h", raw)
    sr = 22050
    hop = 256
    fps = sr / hop

    rms, trans = [], []
    for i in range(0, n - hop, hop):
        seg = samples[i : i + hop]
        rms.append(math.sqrt(sum(x * x for x in seg) / hop))
        trans.append(math.sqrt(sum((seg[j] - seg[j - 1]) ** 2 for j in range(1, hop)) / (hop - 1)))

    onsets = [
        max(0.0, rms[i] - rms[i - 1]) + 0.5 * max(0.0, trans[i] - trans[i - 1])
        for i in range(1, len(rms))
    ]

    if bpm_override:
        bpm = float(bpm_override)
    else:
        min_lag = int(fps * 60 / 160)
        max_lag = int(fps * 60 / 65)
        mean_o = sum(onsets) / max(1, len(onsets))
        o_zm = [x - mean_o for x in onsets]
        best_lag, best_val = min_lag, -1e18
        for lag in range(min_lag, min(max_lag, len(o_zm) // 2)):
            val = sum(o_zm[i] * o_zm[i + lag] for i in range(len(o_zm) - lag))
            if val > best_val:
                best_val = val
                best_lag = lag
        bpm = 60.0 * fps / best_lag

    beat_sec = 60.0 / bpm
    total_t = n / sr
    best_phase, best_score = 0.0, -1.0
    for ph_ms in range(0, int(beat_sec * 1000), 10):
        ph = ph_ms / 1000.0
        score = 0.0
        t = ph
        while t < total_t - 0.05:
            idx = int(t * fps)
            if 0 <= idx < len(onsets):
                score += max(onsets[max(0, idx - 2) : min(len(onsets), idx + 3)])
            t += beat_sec
        if score > best_score:
            best_score = score
            best_phase = ph

    q_frames = int(0.25 * fps)
    quarters = []
    for q in range(0, len(rms), q_frames):
        seg = rms[q : q + q_frames]
        if seg:
            quarters.append([round(q / fps, 2), int(sum(seg) / len(seg))])

    return {
        "audio_path": audio_path,
        "slice_start_sec": start,
        "total_sec": round(total_t, 2),
        "bpm": round(bpm, 1),
        "beat_sec": round(beat_sec, 4),
        "downbeat_phase": round(best_phase, 3),
        "bars_4beat": [round(best_phase + k * beat_sec * 4, 2) for k in range(int(total_t / (beat_sec * 4)) + 1)],
        "quarter_sec_rms": quarters,
    }


def main():
    p = argparse.ArgumentParser(description="Analyze audio BPM, beat grid, and RMS energy surges")
    p.add_argument("--audio", required=True)
    p.add_argument("--start", type=float, default=0.0)
    p.add_argument("--duration", type=float, default=None)
    p.add_argument("--bpm", type=float, default=None)
    p.add_argument("--out", help="Optional JSON output file")
    args = p.parse_args()

    data = analyze_beats(args.audio, args.start, args.duration, args.bpm)
    if args.out:
        with open(args.out, "w") as f:
            json.dump(data, f, indent=2)
    print(json.dumps(data, indent=2))


if __name__ == "__main__":
    main()
