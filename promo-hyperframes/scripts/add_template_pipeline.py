#!/usr/bin/env python3
"""
seeyou babe photobooth — Repeatable Motion Template Factory (Blueprint CLI)

Automates the repeatable steps whenever a new reference style + song is added:
  1. Validates the template JSON manifest against the blueprint contract.
  2. Optionally slices & normalizes the source song (-14 LUFS, -1.5 dBTP).
  3. Extracts beat grid & RMS vocal surges via beat_sync.py.
  4. Renders all requested formats (9:16, 4:3, 3:4, 1:1, 16:9) deterministically
     via HyperFrames + GSAP 3 + Chromium -> public/motion-samples/.
  5. Verifies every MP4 via ffprobe + generates a motionmaxxing visual QA contact sheet.
  6. Registers or updates the template automatically in src/config/motion-templates.json
     so it immediately appears in the Landing Page Autoplay Showcase.
"""
import argparse
import json
import os
import subprocess
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
CLONER_DIR = Path(__file__).resolve().parent / "cloner"
PUBLIC_SAMPLES_DIR = REPO_ROOT / "public" / "motion-samples"
REGISTRY_JSON = REPO_ROOT / "src" / "config" / "motion-templates.json"
ALL_FORMATS = ["9:16", "4:3", "3:4", "1:1", "16:9"]


def run_cmd(cmd, desc):
    print(f"==> {desc}")
    subprocess.run(cmd, check=True)


def validate_manifest(manifest_path: Path) -> dict:
    if not manifest_path.exists():
        raise SystemExit(f"Manifest not found: {manifest_path}")
    cfg = json.loads(manifest_path.read_text(encoding="utf-8"))
    required = ["id", "title", "artist", "durationSec", "bpm", "palette", "photos"]
    missing = [k for k in required if k not in cfg]
    if missing:
        raise SystemExit(f"Manifest missing required fields: {', '.join(missing)}")
    if cfg["durationSec"] <= 0 or cfg["bpm"] <= 0:
        raise SystemExit("durationSec and bpm must be positive numbers")
    return cfg


def slice_audio(audio_src: Path, start_sec: float, duration_sec: float, out_mp3: Path) -> Path:
    out_mp3.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        "ffmpeg", "-y", "-v", "error",
        "-ss", f"{start_sec:.3f}",
        "-t", f"{duration_sec:.3f}",
        "-i", str(audio_src),
        "-af", "loudnorm=I=-14:TP=-1.5:LRA=11",
        "-c:a", "libmp3lame", "-b:a", "160k",
        str(out_mp3),
    ]
    run_cmd(cmd, f"Slicing & normalizing audio ({start_sec}s + {duration_sec}s @ -14 LUFS)")
    return out_mp3


def probe_mp4(mp4_path: Path):
    out = subprocess.check_output(
        [
            "ffprobe", "-v", "error",
            "-show_entries", "stream=codec_type,width,height:format=duration",
            "-of", "json",
            str(mp4_path),
        ],
        text=True,
    )
    info = json.loads(out)
    stream_types = {s.get("codec_type") for s in info.get("streams", [])}
    dur = float(info.get("format", {}).get("duration", 0))
    if "video" not in stream_types:
        raise RuntimeError(f"Missing video stream in {mp4_path}")
    if dur <= 1.0:
        raise RuntimeError(f"Invalid duration ({dur}s) in {mp4_path}")
    return dur, sorted(stream_types)


def make_qa_sheet(mp4_path: Path, out_jpg: Path, cols=6, rows=3):
    out_jpg.parent.mkdir(parents=True, exist_ok=True)
    dur, _ = probe_mp4(mp4_path)
    fps = max(0.25, (cols * rows) / max(dur, 1.0))
    run_cmd(
        [
            "ffmpeg", "-y", "-v", "error",
            "-i", str(mp4_path),
            "-vf", f"fps={fps:.3f},scale=320:-1,tile={cols}x{rows}",
            "-frames:v", "1",
            str(out_jpg),
        ],
        f"Generating motionmaxxing QA sheet -> {out_jpg.name}",
    )


def format_mmss(seconds: float) -> str:
    total = int(round(seconds))
    return f"{total // 60:02d}:{total % 60:02d}"


def upsert_registry(cfg: dict, archetype: str, edition_tag: str, lyric_highlight: str,
                    reference_style: str, acts_summary: list, cover_web_path: str,
                    default_format: str):
    registry = json.loads(REGISTRY_JSON.read_text(encoding="utf-8"))
    tid = cfg["id"]
    palette_values = list(cfg.get("palette", {}).values())[:5]
    entry = {
        "id": tid,
        "archetype": archetype,
        "title": cfg["title"],
        "artist": cfg["artist"],
        "editionTag": edition_tag or f"{int(round(cfg['bpm']))} BPM",
        "durationLabel": format_mmss(cfg["durationSec"]),
        "durationSec": cfg["durationSec"],
        "bpm": cfg["bpm"],
        "coverArt": cover_web_path,
        "lyricHighlight": lyric_highlight,
        "referenceStyle": reference_style,
        "accentHex": palette_values[0] if palette_values else "#0C36A3",
        "paletteSwatches": palette_values or ["#0A84FF", "#0C36A3", "#F4BE19", "#C81034", "#3B78F5"],
        "actsSummary": acts_summary,
        "defaultFormat": default_format,
        "videos": {
            fmt: f"/motion-samples/{tid}-{fmt.replace(':', 'x')}.mp4"
            for fmt in ALL_FORMATS
        },
    }
    idx = next((i for i, item in enumerate(registry) if item.get("id") == tid), None)
    if idx is not None:
        registry[idx] = entry
        action = "Updated"
    else:
        registry.append(entry)
        action = "Added"
    REGISTRY_JSON.write_text(json.dumps(registry, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"==> {action} '{tid}' in {REGISTRY_JSON.relative_to(REPO_ROOT)}")


def main():
    parser = argparse.ArgumentParser(description="Blueprint Multi-Format Motion Template Pipeline")
    parser.add_argument("--archetype", default="ios-spotify-memories", help="Folder under promo-hyperframes/")
    parser.add_argument("--manifest", required=True, help="Path to templates/<id>.json")
    parser.add_argument("--audio", required=True, help="Source MP3/WAV audio path")
    parser.add_argument("--start", type=float, default=0.0, help="Audio slice start in seconds")
    parser.add_argument("--formats", default=",".join(ALL_FORMATS), help="Comma-separated formats")
    parser.add_argument("--quality", choices=["web", "hi"], default="web")
    parser.add_argument("--crf", type=int, default=26)
    parser.add_argument("--fps", type=int, default=30)
    parser.add_argument("--work-dir", default="/tmp/motion-blueprint-work")
    parser.add_argument("--skip-render", action="store_true", help="Validate & register only (use existing MP4s)")
    parser.add_argument("--register", action="store_true", help="Auto-register in src/config/motion-templates.json")
    parser.add_argument("--edition-tag", default="")
    parser.add_argument("--lyric-highlight", default="")
    parser.add_argument("--reference-style", default="iOS iMessage × Spotify Synced Lyrics × Apple Photos Parallax")
    parser.add_argument("--acts-summary", default="iMessage Chat,Spotify Blue,Photos Yellow,Spotify Red,End Credits")
    parser.add_argument("--cover-web-path", default="/samples/pose-1-full.jpg")
    parser.add_argument("--default-format", default="4:3")
    args = parser.parse_args()

    manifest_path = Path(args.manifest).resolve()
    cfg = validate_manifest(manifest_path)
    tid = cfg["id"]
    duration = float(cfg["durationSec"])
    entry_rel = f"promo-hyperframes/{args.archetype}/index.html"
    if not (REPO_ROOT / entry_rel).exists():
        raise SystemExit(f"Archetype engine not found: {REPO_ROOT / entry_rel}")

    work_dir = Path(args.work_dir) / tid
    work_dir.mkdir(parents=True, exist_ok=True)
    audio_src = Path(args.audio).resolve()
    sliced_audio = slice_audio(audio_src, args.start, duration, work_dir / f"{tid}_slice.mp3")

    # Beat grid extraction for sync audit
    beat_script = CLONER_DIR / "beat_sync.py"
    if beat_script.exists():
        run_cmd(
            [
                sys.executable, str(beat_script),
                "--audio", str(sliced_audio),
                "--duration", str(duration),
                "--out", str(work_dir / f"{tid}_beats.json"),
            ],
            "Extracting beat grid & RMS cues",
        )

    formats = [f.strip() for f in args.formats.split(",") if f.strip()]
    if not args.skip_render:
        render_script = CLONER_DIR / "render_hyperframes_multi.py"
        run_cmd(
            [
                sys.executable, str(render_script),
                "--serve-dir", str(REPO_ROOT),
                "--entry-path", entry_rel,
                "--template-id", tid,
                "--audio", str(sliced_audio),
                "--duration", str(duration),
                "--fps", str(args.fps),
                "--formats", ",".join(formats),
                "--quality", args.quality,
                "--crf", str(args.crf),
                "--out-dir", str(PUBLIC_SAMPLES_DIR),
            ],
            f"Rendering {tid} across {len(formats)} formats",
        )

    # Probe every format & generate QA sheets
    summary = []
    for fmt in formats:
        mp4 = PUBLIC_SAMPLES_DIR / f"{tid}-{fmt.replace(':', 'x')}.mp4"
        if not mp4.exists():
            raise SystemExit(f"Expected output MP4 missing: {mp4}")
        dur, streams = probe_mp4(mp4)
        summary.append({"format": fmt, "duration_sec": round(dur, 2), "streams": streams, "size_kb": round(mp4.stat().st_size / 1024, 1)})
        if fmt in ("4:3", "9:16"):
            make_qa_sheet(mp4, work_dir / f"qa_{tid}_{fmt.replace(':', 'x')}.jpg")

    if args.register:
        acts = [a.strip() for a in args.acts_summary.split(",") if a.strip()]
        lyric = args.lyric_highlight or " ".join(cfg.get("spotify1", {}).get("activeLines", [])) or cfg["title"]
        upsert_registry(
            cfg,
            archetype=args.archetype,
            edition_tag=args.edition_tag,
            lyric_highlight=lyric,
            reference_style=args.reference_style,
            acts_summary=acts,
            cover_web_path=args.cover_web_path,
            default_format=args.default_format,
        )

    print(json.dumps({"template": tid, "archetype": args.archetype, "verified": summary}, indent=2))


if __name__ == "__main__":
    main()
