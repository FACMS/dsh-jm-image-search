# -*- coding: utf-8 -*-
"""JM server connectivity probe for the DSH plugin panel.

Probes the JM API domains (https://<domain>/setting) and the image CDN domains
(https://<domain>/) concurrently and prints one JSON line:

    {"status": "ok", "checked_at": <ms>, "online": bool, "image_online": bool,
     "api_domains": [...], "image_domains": [...], "active_domain": "..."}

The domain lists come from the bundled jmcomic module's built-in lists. The
script deliberately does not create a jmcomic client here: client startup
fetches domain-update servers and cookies and can stall the status check, while
the probes below answer the connectivity question directly.
"""
import argparse
import json
import os
import ssl
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor

USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/120.0 Safari/537.36"
)
FALLBACK_API_DOMAINS = ["www.cdnbtd.net", "www.cdnutc.cc", "www.cdngwc.net", "www.cdngwc.club"]
FALLBACK_IMAGE_DOMAINS = [
    "cdn-msp.jmapiproxy1.cc", "cdn-msp2.jmapiproxy1.cc", "cdn-msp3.jmapiproxy1.cc",
    "cdn-msp.jmapiproxy2.cc", "cdn-msp.jmapiproxy3.cc",
]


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


def probe(url, timeout, kind):
    started = time.perf_counter()
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "*/*"})
    ctx = ssl.create_default_context()
    try:
        with urllib.request.urlopen(req, timeout=timeout, context=ctx) as resp:
            status = int(getattr(resp, "status", 0) or resp.getcode())
            resp.read(64)
        ms = int((time.perf_counter() - started) * 1000)
        ok = status == 200 if kind == "api" else status < 500
        return {"ok": ok, "http_status": status, "latency_ms": ms, "error": "" if ok else "HTTP %d" % status}
    except urllib.error.HTTPError as exc:
        ms = int((time.perf_counter() - started) * 1000)
        status = int(exc.code)
        ok = status == 200 if kind == "api" else status < 500
        return {"ok": ok, "http_status": status, "latency_ms": ms, "error": "" if ok else "HTTP %d" % status}
    except Exception as exc:
        ms = int((time.perf_counter() - started) * 1000)
        return {"ok": False, "http_status": 0, "latency_ms": ms, "error": (str(exc) or type(exc).__name__)[:200]}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--timeout", type=float, default=5.0)
    args = ap.parse_args()
    api_domains, image_domains = collect_domains()

    def probe_api(domain):
        base = (domain if domain.startswith("http") else "https://" + domain).rstrip("/")
        item = probe(base + "/setting", args.timeout, "api")
        item.update({"domain": domain, "url": base})
        return item

    def probe_image(domain):
        base = (domain if domain.startswith("http") else "https://" + domain).rstrip("/")
        item = probe(base + "/", args.timeout, "image")
        item.update({"domain": domain, "url": base})
        return item

    with ThreadPoolExecutor(max_workers=8) as pool:
        api_results = list(pool.map(probe_api, api_domains))
        image_results = list(pool.map(probe_image, image_domains))
    payload = {
        "status": "ok",
        "checked_at": int(time.time() * 1000),
        "online": any(item["ok"] for item in api_results),
        "image_online": any(item["ok"] for item in image_results),
        "api_domains": api_results,
        "image_domains": image_results,
        "active_domain": next((item["domain"] for item in api_results if item["ok"]), ""),
    }
    print(json.dumps(payload, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
