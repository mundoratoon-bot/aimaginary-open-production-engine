#!/usr/bin/env python3
"""Model-free shot QC with ffprobe/ffmpeg measurements -> flags + 0-100 score. Stdlib only.
Original implementation for this collection (MIT). NovaField (AGPL-3.0) was a design reference only; no code copied.
Modified for AIMAGINARY: catches freezes that run to the end of the clip, a missing audio track fails the shot, --multi-shot,
parallel passes, event times, and freezes under 1 s reported as holds.

  shot_qc.py <video> [--duration S] [--ratio 16:9] [--audio] [--fps 24] [--static] [--multi-shot] [--json]
Thresholds were checked on 15 generated clips and 2 edited films; tune per project.
"""
import argparse, json, os, re, shutil, statistics, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(__file__))
from media_info import media_info

W = {"duration": 15, "aspect": 15, "no_audio": 10, "freeze": 20, "hold": 5, "black": 20, "cuts": 15, "flicker": 15, "soft": 10, "clipping": 5}
FF = shutil.which("ffmpeg") or "ffmpeg"


def ff(video, vf, timeout=300):
    r = subprocess.run([FF, "-hide_banner", "-nostats", "-i", video, "-an", "-vf", vf, "-f", "null", "-"], capture_output=True, text=True, timeout=timeout)
    return r.returncode, r.stderr


def has_filter(name):
    r = subprocess.run([FF, "-hide_banner", "-filters"], capture_output=True, text=True)
    return re.search(rf"\s{name}\s", r.stdout) is not None


def measure(video, length):
    m = {}
    passes = {"freeze": "freezedetect=n=0.003:d=0.5", "black": "blackdetect=d=0.1:pix_th=0.10", "cuts": "select='gt(scene,0.35)',showinfo",
              "stats": "signalstats,metadata=mode=print"}
    if has_filter("blurdetect"):  # slow at 1080p, so sample two frames per second in anything longer than a minute
        passes["blur"] = ("fps=2," if length > 60 else "") + "blurdetect,metadata=mode=print"
    limit = max(300, length * 10)
    with ThreadPoolExecutor(3) as pool:
        log = dict(zip(passes, pool.map(lambda vf: ff(video, vf, limit)[1], passes.values())))
    m["freezes"] = [float(x) for x in re.findall(r"freeze_duration: ([\d.]+)", log["freeze"])]
    m["freeze_at"] = [float(x) for x in re.findall(r"freeze_start: ([\d.]+)", log["freeze"])]
    if len(m["freeze_at"]) > len(m["freezes"]):  # ffmpeg reports no duration for a freeze that is still running at the end
        m["freezes"].append(round(length - m["freeze_at"][-1], 3))
    m["black"] = [float(x) for x in re.findall(r"black_duration:([\d.]+)", log["black"])]
    m["black_at"] = [float(x) for x in re.findall(r"black_start:([\d.]+)", log["black"])]
    m["cuts"] = len(re.findall(r"pts_time:", log["cuts"]))
    yavg, ymax, ymin = ([float(x) for x in re.findall(rf"lavfi\.signalstats\.{k}=([\d.]+)", log["stats"])] for k in ("YAVG", "YMAX", "YMIN"))
    jumps = sorted(abs(b - a) for a, b in zip(yavg, yavg[1:]))
    m["flicker_p95"] = jumps[int(0.95 * (len(jumps) - 1))] if jumps else 0.0
    n = max(1, len(ymax))
    m["clip_frac"] = (sum(1 for v in ymax if v >= 250) + sum(1 for v in ymin if v <= 5)) / (2 * n) if ymax else 0.0
    m["frames"] = len(yavg)
    blur = [float(x) for x in re.findall(r"lavfi\.blur=([\d.]+)", log.get("blur", ""))]
    m["blur_median"] = statistics.median(blur) if blur else None
    return m


def evaluate(info, m, duration=None, ratio=None, audio=False, static=False, multi_shot=False):
    f = []
    if duration is not None and abs(info["video_duration"] - duration) > max(0.6, duration * 0.05): f.append("duration")
    if ratio and info["width"] and info["height"]:
        w, h = (int(x) for x in ratio.split(":"))
        if abs(info["width"] / info["height"] - w / h) > 0.03 * w / h: f.append("aspect")
    if audio and not info["has_audio"]: f.append("no_audio")
    if m["freezes"] and not static: f.append("freeze" if max(m["freezes"]) >= 1 else "hold")
    if m["black"]: f.append("black")
    if m["cuts"] > 0 and not multi_shot: f.append("cuts")
    if m["flicker_p95"] > 12: f.append("flicker")
    if m["blur_median"] is not None and m["blur_median"] > 10: f.append("soft")
    if m["clip_frac"] >= 0.05: f.append("clipping")
    score = max(0, 100 - sum(5 if multi_shot and x in ("freeze", "black") else W[x] for x in f))  # fades and cards are normal in a film
    return {"flags": f, "score": score, "pass": score >= 70 and not ({"no_audio"} if multi_shot else {"no_audio", "freeze", "black"}) & set(f)}


def main(argv=None):
    a = argparse.ArgumentParser(); a.add_argument("video"); a.add_argument("--duration", type=float); a.add_argument("--ratio")
    a.add_argument("--audio", action="store_true"); a.add_argument("--fps", type=float); a.add_argument("--static", action="store_true")
    a.add_argument("--multi-shot", action="store_true", help="cuts are intended (multi-shot clip or final film)")
    a.add_argument("--json", action="store_true"); a = a.parse_args(argv)
    info = media_info(a.video); m = measure(a.video, info["video_duration"]); r = evaluate(info, m, a.duration, a.ratio, a.audio, a.static, a.multi_shot)
    out = {"video": a.video, "info": info, "measured": m, **r}
    print(json.dumps(out, indent=None if a.json else 1)); return 0 if r["pass"] else 1


if __name__ == "__main__":
    sys.exit(main())
