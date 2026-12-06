#!/usr/bin/env python3
"""
Deterministic Multi-Format HyperFrames (HTML5 + CSS3 + GSAP 3) Video Renderer.
Seeks `window.__timelines.main` frame-by-frame inside headless Google Chrome via Playwright,
streams raw PNG frames directly into FFmpeg (zero temp-frame bloat), muxes audio normalized to
-14 LUFS, and outputs any combination of formats: 9:16, 4:3, 3:4, 1:1, 16:9.
"""
import argparse
import functools
import http.server
import json
import os
import socketserver
import subprocess
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

FORMAT_PRESETS = {
    "hi": {
        "9:16": (1080, 1920),
        "4:3": (1024, 768),
        "3:4": (1080, 1440),
        "1:1": (1080, 1080),
        "16:9": (1920, 1080),
    },
    "web": {
        "9:16": (540, 960),
        "4:3": (768, 576),
        "3:4": (600, 800),
        "1:1": (720, 720),
        "16:9": (960, 540),
    },
}


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def start_static_server(root_dir):
    handler = functools.partial(QuietHandler, directory=root_dir)
    httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd, port


def render_single_format(
    url,
    width,
    height,
    duration_sec,
    fps,
    audio_path,
    out_mp4,
    crf=23,
    audio_bitrate="128k",
):
    total_frames = int(round(duration_sec * fps))
    chrome_path = "/usr/bin/google-chrome" if os.path.exists("/usr/bin/google-chrome") else None

    ffmpeg_cmd = [
        "ffmpeg", "-y", "-v", "error",
        "-f", "image2pipe", "-vcodec", "png", "-r", str(fps), "-i", "-",
    ]
    if audio_path:
        ffmpeg_cmd += ["-i", audio_path]
    ffmpeg_cmd += [
        "-c:v", "libx264", "-preset", "medium", "-crf", str(crf),
        "-pix_fmt", "yuv420p", "-movflags", "+faststart",
    ]
    if audio_path:
        ffmpeg_cmd += [
            "-af", "loudnorm=I=-14:TP=-1.5:LRA=11",
            "-c:a", "aac", "-b:a", audio_bitrate, "-shortest",
        ]
    ffmpeg_cmd += [out_mp4]

    proc = subprocess.Popen(ffmpeg_cmd, stdin=subprocess.PIPE)
    try:
        with sync_playwright() as p:
            launch_kwargs = {"args": ["--no-sandbox", "--disable-gpu-sandbox", "--font-render-hinting=none"]}
            if chrome_path:
                launch_kwargs["executable_path"] = chrome_path
            browser = p.chromium.launch(**launch_kwargs)
            page = browser.new_page(viewport={"width": width, "height": height}, device_scale_factor=1)
            page.goto(url, wait_until="networkidle", timeout=30000)
            page.evaluate("() => document.fonts ? document.fonts.ready : Promise.resolve()")
            page.wait_for_function("() => window.__READY__ === true", timeout=15000)

            for frame in range(total_frames):
                t = frame / fps
                page.evaluate("(sec) => window.__seek(sec)", t)
                png_bytes = page.screenshot(type="png")
                proc.stdin.write(png_bytes)

            browser.close()
    finally:
        if proc.stdin:
            proc.stdin.close()
        ret = proc.wait()
        if ret != 0:
            raise RuntimeError(f"FFmpeg exited with code {ret} for {out_mp4}")


def main():
    parser = argparse.ArgumentParser(description="Render multi-format HyperFrames MP4s")
    parser.add_argument("--serve-dir", required=True, help="Root directory served over local HTTP")
    parser.add_argument("--entry-path", required=True, help="Relative HTML path under --serve-dir")
    parser.add_argument("--template-id", required=True, help="Template query parameter value")
    parser.add_argument("--audio", help="Optional trimmed audio file path")
    parser.add_argument("--duration", type=float, required=True, help="Duration in seconds")
    parser.add_argument("--fps", type=int, default=30)
    parser.add_argument("--formats", default="9:16,4:3", help="Comma-separated formats: 9:16,4:3,3:4,1:1,16:9")
    parser.add_argument("--quality", choices=["web", "hi"], default="web")
    parser.add_argument("--crf", type=int, default=24)
    parser.add_argument("--out-dir", required=True)
    args = parser.parse_args()

    os.makedirs(args.out_dir, exist_ok=True)
    httpd, port = start_static_server(args.serve_dir)
    results = []
    try:
        for fmt in [x.strip() for x in args.formats.split(",") if x.strip()]:
            if fmt not in FORMAT_PRESETS[args.quality]:
                raise SystemExit(f"Unsupported format: {fmt}")
            w, h = FORMAT_PRESETS[args.quality][fmt]
            slug = fmt.replace(":", "x")
            out_mp4 = os.path.join(args.out_dir, f"{args.template_id}-{slug}.mp4")
            url = f"http://127.0.0.1:{port}/{args.entry_path.lstrip('/')}?template={args.template_id}&format={fmt}&render=1"
            print(f"Rendering {args.template_id} [{fmt} {w}x{h} @ {args.fps}fps, {args.duration}s] -> {out_mp4}")
            render_single_format(url, w, h, args.duration, args.fps, args.audio, out_mp4, crf=args.crf)
            size_kb = round(os.path.getsize(out_mp4) / 1024, 1)
            results.append({"format": fmt, "width": w, "height": h, "path": out_mp4, "size_kb": size_kb})
    finally:
        httpd.shutdown()

    print(json.dumps({"rendered": results}, indent=2))


if __name__ == "__main__":
    main()
