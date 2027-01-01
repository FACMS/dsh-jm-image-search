# -*- coding: utf-8 -*-
"""Download one JM album cover and save it locally (used by the panel's cover cache/history).

Usage: python jm_cover.py <album_id> <save_path> [--timeout 6] [--total-timeout 25]

Cover URLs are built from the bundled jmcomic image-domain list:
    https://<image-domain>/media/albums/<album_id>.jpg
The script tries each image domain until one returns a valid image, then writes
the file atomically. It prints one JSON line:

    {"status": "ok", "album_id": ..., "cover_path": ..., "size_bytes": ..., "url": ...}
or  {"status": "error", "album_id": ..., "error": ...} with a non-zero exit code.
"""
import argparse
import json
import os
import ssl
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/120.0 Safari/537.36"
)
FALLBACK_API_DOMAINS = ["www.cdnbtd.net", "www.cdnutc.cc", "www.cdngwc.net", "www.cdngwc.club"]
FALLBACK_IMAGE_DOMAINS = [
    "cdn-msp.jmapiproxy1.cc", "cdn-msp2.jmapiproxy1.cc", "cdn-msp3.jmapiproxy1.cc",
    "cdn-msp.jmapiproxy2.cc", "cdn-msp.jmapiproxy3.cc",
]
MAX_COVER_BYTES = 8 * 1024 * 1024


def _load_libs():
    lib = os.environ.get("JM_PYLIBS_DIR")
    if lib and os.path.isdir(lib) and lib not in sys.path:
        sys.path.insert(0, lib)


def _dedupe(items):
    seen = set()
    out = []
    for item in items:
        value = str(item or "").strip()
        if value and value not in seen:
            seen.add(value)
            out.append(value)
    return out


def collect_domains():
    _load_libs()
    api, image = [], []
    try:
        from jmcomic import JmModuleConfig
        api = list(JmModuleConfig.DOMAIN_API_LIST or [])
        image = list(JmModuleConfig.DOMAIN_IMAGE_LIST or [])
    except Exception:
        pass
    return _dedupe(api) or FALLBACK_API_DOMAINS, _dedupe(image) or FALLBACK_IMAGE_DOMAINS


def looks_like_image(data):
    if len(data) < 64:
        return False
    if data[:3] == b"\xff\xd8\xff":
        return True
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return True
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return True
    return data[:6] in (b"GIF87a", b"GIF89a")


def fetch(url, referer, timeout):
    req = urllib.request.Request(url, headers={
        "User-Agent": USER_AGENT,
        "Accept": "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
        "Referer": referer,
    })
    ctx = ssl.create_default_context()
    with urllib.request.urlopen(req, timeout=timeout, context=ctx) as resp:
        status = int(getattr(resp, "status", 0) or resp.getcode())
        if status != 200:
            raise RuntimeError("HTTP %d" % status)
        data = resp.read(MAX_COVER_BYTES + 1)
    if len(data) > MAX_COVER_BYTES:
        raise RuntimeError("封面过大")
    return data


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("album_id")
    ap.add_argument("save_path")
    ap.add_argument("--timeout", type=float, default=6.0)
    ap.add_argument("--total-timeout", type=float, default=25.0)
    args = ap.parse_args()
    album_id = str(args.album_id).strip().lstrip("JMjm")
    if not album_id.isdigit():
        print(json.dumps({"status": "error", "album_id": album_id, "error": "invalid album id"}, ensure_ascii=False))
        return 2
    save_path = Path(args.save_path).resolve()
    save_path.parent.mkdir(parents=True, exist_ok=True)
    api_domains, image_domains = collect_domains()
    referer = "https://%s/" % api_domains[0].split("://")[-1]
    deadline = time.monotonic() + args.total_timeout
    errors = []
    for domain in image_domains:
        if time.monotonic() >= deadline:
            errors.append("总超时")
            break
        host = domain.split("://")[-1].rstrip("/")
        url = "https://%s/media/albums/%s.jpg" % (host, album_id)
        try:
            data = fetch(url, referer, args.timeout)
            if not looks_like_image(data):
                raise RuntimeError("返回的不是有效图片 (%d bytes)" % len(data))
            part_path = save_path.with_name(save_path.name + ".part")
            part_path.write_bytes(data)
            os.replace(part_path, save_path)
            print(json.dumps({
                "status": "ok",
                "album_id": album_id,
                "cover_path": str(save_path),
                "size_bytes": len(data),
                "url": url,
            }, ensure_ascii=False))
            return 0
        except Exception as exc:
            errors.append("%s: %s" % (host, str(exc)[:80]))
    print(json.dumps({"status": "error", "album_id": album_id, "error": " | ".join(errors[-3:])[:300]}, ensure_ascii=False))
    return 1


if __name__ == "__main__":
    sys.exit(main())
