# -*- coding: utf-8 -*-
"""JM 本子下载并合并成 PDF。

用法：
    python jm_download_pdf.py <JM编号> [--out <输出目录>] [--threads 5]

会下载到 <输出目录>/<JM编号>/...，并生成 <输出目录>/JM<编号>.pdf
"""
import argparse
import json
import os
import re
import sys
from pathlib import Path

WS = Path(__file__).resolve().parent.parent
LIB = Path(os.environ.get("JM_PYLIBS_DIR") or (WS / "pylibs"))
if str(LIB) not in sys.path:
    sys.path.insert(0, str(LIB))

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp"}


def natural_key(path):
    return tuple(
        int(part) if part.isdigit() else part.lower()
        for part in re.split(r"(\d+)", str(path))
    )


def collect_images(folder):
    images = [
        p
        for p in folder.rglob("*")
        if p.is_file() and p.suffix.lower() in IMAGE_EXTS
    ]
    images.sort(key=natural_key)
    return images


def images_to_pdf(image_paths, output_pdf):
    from PIL import Image

    if not image_paths:
        raise RuntimeError("没有图片可合并")
    pages = []
    for path in image_paths:
        with Image.open(path) as im:
            pages.append(im.convert("RGB"))
    output_pdf.parent.mkdir(parents=True, exist_ok=True)
    pages[0].save(
        str(output_pdf),
        "PDF",
        save_all=True,
        append_images=pages[1:],
        resolution=150.0,
    )
    for page in pages:
        try:
            page.close()
        except Exception:
            pass


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

    ap = argparse.ArgumentParser()
    ap.add_argument("album_id")
    ap.add_argument("--out", default=os.environ.get("JM_DOWNLOAD_DIR") or str(WS / "downloads"))
    ap.add_argument("--threads", type=int, default=5)
    ap.add_argument("--json", action="store_true")
    args = ap.parse_args()

    album_id = str(args.album_id).strip().lstrip("JMjm")
    out_dir = Path(args.out).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    import jmcomic

    option = jmcomic.JmOption.construct(
        {
            "dir_rule": {"rule": "Bd/Aid/Pid", "base_dir": str(out_dir)},
            "download": {"threading": {"image": args.threads}},
        }
    )
    if not args.json:
        print("下载中: JM%s -> %s" % (album_id, out_dir), flush=True)
    album = option.download_album(album_id)
    if not args.json:
        print("下载完成:", getattr(album, "name", ""), flush=True)

    album_dir = out_dir / album_id
    if not album_dir.is_dir():
        # Never fall back to the whole output directory: it would merge pages of
        # other albums into this PDF. The Ji/aid folder is the album's own pages.
        raise RuntimeError("下载目录里没找到 JM%s 的页面目录: %s" % (album_id, album_dir))
    images = collect_images(album_dir)
    if not args.json:
        print("图片数量:", len(images), flush=True)

    pdf_path = out_dir / ("JM%s.pdf" % album_id)
    images_to_pdf(images, pdf_path)
    size_mb = pdf_path.stat().st_size / (1024 * 1024)
    if args.json:
        print(json.dumps({
            "status": "ok",
            "album_id": album_id,
            "title": str(getattr(album, "name", "") or getattr(album, "title", "") or ""),
            "pdf_path": str(pdf_path),
            "images": len(images),
            "size_bytes": pdf_path.stat().st_size,
        }, ensure_ascii=False))
    else:
        print("PDF:", pdf_path, "%.2f MB" % size_mb, flush=True)


if __name__ == "__main__":
    main()
