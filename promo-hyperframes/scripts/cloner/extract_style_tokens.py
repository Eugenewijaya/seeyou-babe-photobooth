#!/usr/bin/env python3
"""
Extract reference screenshots (from live URLs via Playwright/Chrome OR reference MP4 via FFmpeg)
and compute dominant hex color tokens, dimensions, and contact sheets for pixel-accurate UI cloning.
Zero external paid APIs — uses stdlib + Pillow + Playwright + FFmpeg.
"""
import argparse
import json
import os
import subprocess
from collections import Counter
from pathlib import Path
from PIL import Image


def rgb_to_hex(rgb):
    return "#{:02X}{:02X}{:02X}".format(rgb[0], rgb[1], rgb[2])


def extract_palette(img_path, top_n=8):
    img = Image.open(img_path).convert("RGB")
    w, h = img.size
    small = img.resize((120, max(60, int(120 * h / max(1, w)))))
    quant = small.quantize(colors=top_n, method=Image.Quantize.MEDIANCUT)
    palette = quant.getpalette()
    counts = Counter(quant.getdata())
    total = sum(counts.values()) or 1
    colors = []
    for idx, cnt in counts.most_common(top_n):
        rgb = tuple(palette[idx * 3 : idx * 3 + 3])
        colors.append({
            "hex": rgb_to_hex(rgb),
            "rgb": list(rgb),
            "ratio": round(cnt / total, 4),
        })
    return {"width": w, "height": h, "dominant_colors": colors}


def capture_url(url, viewport, out_dir, selector=None, dark_mode=False):
    from playwright.sync_api import sync_playwright

    vw, vh = [int(x) for x in viewport.lower().split("x")]
    out_png = os.path.join(out_dir, "ui_reference.png")
    chrome_path = "/usr/bin/google-chrome" if os.path.exists("/usr/bin/google-chrome") else None

    with sync_playwright() as p:
        launch_kwargs = {"args": ["--no-sandbox", "--disable-gpu-sandbox"]}
        if chrome_path:
            launch_kwargs["executable_path"] = chrome_path
        browser = p.chromium.launch(**launch_kwargs)
        context = browser.new_context(
            viewport={"width": vw, "height": vh},
            color_scheme="dark" if dark_mode else "light",
            device_scale_factor=2,
        )
        page = context.new_page()
        page.goto(url, wait_until="networkidle", timeout=30000)
        page.wait_for_timeout(1000)
        if selector:
            page.locator(selector).first.screenshot(path=out_png)
        else:
            page.screenshot(path=out_png, full_page=False)
        title = page.title()
        browser.close()

    tokens = extract_palette(out_png)
    tokens["source_url"] = url
    tokens["title"] = title
    tokens["screenshot_path"] = out_png
    return tokens


def analyze_video(video_path, fps, out_dir):
    frames_dir = os.path.join(out_dir, "frames")
    os.makedirs(frames_dir, exist_ok=True)
    probe_raw = subprocess.check_output([
        "ffprobe", "-v", "quiet", "-print_format", "json",
        "-show_format", "-show_streams", video_path
    ]).decode()
    probe = json.loads(probe_raw)

    subprocess.check_call([
        "ffmpeg", "-y", "-v", "error", "-i", video_path,
        "-vf", f"fps={fps},scale=320:-1,drawtext=text='%{{pts\\:hms}}':x=6:y=6:fontsize=18:fontcolor=yellow:box=1:boxcolor=black@0.7",
        os.path.join(frames_dir, "frame_%03d.png")
    ])
    frames = sorted(Path(frames_dir).glob("frame_*.png"))
    cols = min(8, max(1, len(frames)))
    rows = max(1, (len(frames) + cols - 1) // cols)
    sheet_path = os.path.join(out_dir, "contact_sheet.jpg")
    subprocess.check_call([
        "ffmpeg", "-y", "-v", "error", "-i", os.path.join(frames_dir, "frame_%03d.png"),
        "-vf", f"tile={cols}x{rows}:padding=4:margin=4:color=black",
        sheet_path
    ])
    sample_palettes = []
    step = max(1, len(frames) // 6)
    for f in frames[::step]:
        p = extract_palette(str(f), top_n=5)
        sample_palettes.append({"frame": f.name, "top_colors": p["dominant_colors"][:3]})

    return {
        "video_path": video_path,
        "duration_sec": float(probe.get("format", {}).get("duration", 0)),
        "frame_count_extracted": len(frames),
        "contact_sheet": sheet_path,
        "scene_palettes": sample_palettes,
    }


def main():
    parser = argparse.ArgumentParser(description="Capture UI screenshot or video frames & extract style tokens")
    parser.add_argument("--url", help="Live URL to screenshot (e.g. Google Search, Spotify, template page)")
    parser.add_argument("--video", help="Reference MP4 video to reverse-engineer frame by frame")
    parser.add_argument("--viewport", default="1080x1920", help="Viewport WxH for --url")
    parser.add_argument("--selector", help="Optional CSS selector to crop screenshot")
    parser.add_argument("--dark-mode", action="store_true", help="Emulate dark mode when capturing URL")
    parser.add_argument("--fps", type=float, default=2.0, help="Frames per second to extract from --video")
    parser.add_argument("--out-dir", required=True, help="Output directory")
    args = parser.parse_args()

    os.makedirs(args.out_dir, exist_ok=True)
    if args.url:
        result = capture_url(args.url, args.viewport, args.out_dir, args.selector, args.dark_mode)
    elif args.video:
        result = analyze_video(args.video, args.fps, args.out_dir)
    else:
        raise SystemExit("Provide either --url or --video")

    out_json = os.path.join(args.out_dir, "style-tokens.json")
    with open(out_json, "w") as f:
        json.dump(result, f, indent=2)
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
