# -*- coding: utf-8 -*-
"""以图搜本：用 SoutuBot 反查图片，再在 JMComic 里按标题匹配本子 ID。

用法：
    python jm_img_search.py <图片路径> [--top 3] [--min-similarity 40] [--timeout 30]

改写自 https://github.com/hydrogen-francium/maibot_jm_plugin 的搜索与标题匹配逻辑
（MIT License，Copyright (c) 2026 hydrogen-francium；许可全文见 THIRD_PARTY_LICENSES.md）。
"""
import argparse
import http.cookiejar
import io
import json
import mimetypes
import os
import re
import ssl
import sys
import unicodedata
import urllib.error
import urllib.request
import uuid

WS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIB = os.environ.get("JM_PYLIBS_DIR") or os.path.join(WS, "pylibs")
if os.path.isdir(LIB) and LIB not in sys.path:
    sys.path.insert(0, LIB)

SOTU_BASE = "https://soutubot.moe"
USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/120.0 Safari/537.36"
)

SOURCE_HOSTS = {
    "nhentai": "nhentai.net",
    "ehentai": "e-hentai.org",
    "panda": "panda.chaika.moe",
}


def _image_bytes(path):
    with open(path, "rb") as f:
        data = f.read()
    # 附件路径常常没有扩展名，用 PIL 嗅探真实格式，保证 filename/MIME 一致
    from PIL import Image

    try:
        with Image.open(io.BytesIO(data)) as im:
            fmt = str(im.format or "").upper()
    except Exception as exc:
        raise SystemExit("图片无法识别: %s" % exc) from exc
    info = {
        "JPEG": (".jpg", "image/jpeg"),
        "PNG": (".png", "image/png"),
        "GIF": (".gif", "image/gif"),
        "WEBP": (".webp", "image/webp"),
        "BMP": (".bmp", "image/bmp"),
    }
    ext, mime = info.get(fmt, (".bin", "application/octet-stream"))
    stem = os.path.splitext(os.path.basename(path))[0] or "image"
    return data, stem + ext, mime


def _multipart(fields, file_field):
    boundary = "----dsh" + uuid.uuid4().hex
    out = io.BytesIO()
    for name, value in fields:
        out.write(("--%s\r\n" % boundary).encode())
        out.write(('Content-Disposition: form-data; name="%s"\r\n\r\n' % name).encode())
        out.write(str(value).encode())
        out.write(b"\r\n")
    name, filename, mime, data = file_field
    out.write(("--%s\r\n" % boundary).encode())
    out.write(
        ('Content-Disposition: form-data; name="%s"; filename="%s"\r\n' % (name, filename)).encode()
    )
    out.write(("Content-Type: %s\r\n\r\n" % mime).encode())
    out.write(data)
    out.write(("\r\n--%s--\r\n" % boundary).encode())
    return out.getvalue(), boundary


def sotubot_search(image_path, top=10, timeout=60):
    data, filename, mime = _image_bytes(image_path)
    jar = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(
        urllib.request.HTTPCookieProcessor(jar),
        urllib.request.HTTPSHandler(context=ssl.create_default_context()),
    )
    # 首页握手（拿 cookie + 判断新版协议）
    req = urllib.request.Request(
        SOTU_BASE + "/",
        headers={"User-Agent": USER_AGENT, "Accept": "text/html,application/xhtml+xml"},
    )
    html = opener.open(req, timeout=timeout).read().decode("utf-8", "ignore")
    browser_api = bool(re.search(r"window\.SOUTUBOT_CONFIG\s*=", html))

    fields = [("factor", "1.2")]
    if browser_api:
        fields += [("metadata_mode", "display"), ("top_k", str(top))]
    body, boundary = _multipart(fields, ("file", filename, mime, data))
    headers = {
        "User-Agent": USER_AGENT,
        "Accept": "application/json, text/plain, */*",
        "X-Requested-With": "XMLHttpRequest",
        "Origin": SOTU_BASE,
        "Referer": SOTU_BASE + "/",
        "Content-Type": "multipart/form-data; boundary=%s" % boundary,
    }
    req = urllib.request.Request(
        SOTU_BASE + "/api/search", data=body, headers=headers, method="POST"
    )
    try:
        payload = json.loads(opener.open(req, timeout=timeout).read().decode("utf-8", "ignore"))
    except urllib.error.HTTPError as exc:
        detail = ""
        try:
            detail = exc.read().decode("utf-8", "ignore")
        except Exception:
            pass
        if exc.code == 403 and "turnstile" in detail.lower():
            raise RuntimeError("SoutuBot 反查暂时不可用：站点要求人机验证（Turnstile），请稍后重试。") from None
        if exc.code == 403:
            raise RuntimeError("SoutuBot 拒绝请求（HTTP 403），可能触发了站点风控，请稍后重试。") from None
        raise RuntimeError("SoutuBot 搜图接口返回 HTTP %d" % exc.code) from None
    raw = payload.get("results") if browser_api else payload.get("data")
    if not isinstance(raw, list):
        raise RuntimeError(
            "搜图服务返回结构异常，顶层字段: %s" % ", ".join(sorted(payload.keys()))
        )
    results = []
    for item in raw:
        if not isinstance(item, dict):
            continue
        if browser_api:
            r = _parse_new_result(item)
        else:
            r = {
                "title": str(item.get("title") or "").strip(),
                "similarity": float(item.get("similarity") or 0),
                "source": str(item.get("source") or "").strip(),
                "detail_url": str(item.get("subjectPath") or ""),
                "page_url": str(item.get("pagePath") or ""),
            }
        if r and r["title"] and r["similarity"] >= 0:
            results.append(r)
    results.sort(key=lambda r: r["similarity"], reverse=True)
    return results[:top]


def _field(item, *keys):
    for key in keys:
        value = item.get(key)
        if value not in (None, ""):
            return value
    return None


def _parse_new_result(item):
    segments = item.get("path_segments")
    segment = segments[0] if isinstance(segments, list) and segments else {}
    if not isinstance(segment, dict):
        segment = {}
    metadata = segment.get("metadata") if isinstance(segment.get("metadata"), dict) else {}
    title_data = metadata.get("title")
    if isinstance(title_data, dict):
        title = _field(title_data, "primary", "japanese_or_alias", "english", "中文")
    else:
        title = title_data
    title = _field(item, "title") or title or _field(segment, "title", "name")
    if not title:
        title = _field(metadata, "title_alt", "name")
    title = str(title or "").strip()
    try:
        similarity = float(_field(item, "similarity", "score") or 0)
    except (TypeError, ValueError):
        similarity = 0.0
    source_data = metadata.get("source")
    source = source_data.get("key") if isinstance(source_data, dict) else source_data
    source = _field(segment, "source_key", "source") or source or ""
    source = str(source).strip()
    links = segment.get("links") if isinstance(segment.get("links"), dict) else {}
    detail_url = _field(
        segment, "subjectPath", "page_url", "source_url", "chapter_url"
    ) or _field(links, "page_url", "source_url", "chapter_url")
    page_url = _field(
        segment, "pagePath", "page_url", "chapter_url", "source_url"
    ) or _field(links, "page_url", "chapter_url", "source_url")
    if not title:
        return None
    return {
        "title": title,
        "similarity": similarity,
        "source": source,
        "detail_url": str(detail_url or ""),
        "page_url": str(page_url or ""),
    }


# ---------- 标题净化与匹配（沿用插件逻辑） ----------

def normalize_keyword(title):
    keyword = unicodedata.normalize("NFKC", str(title or "")).strip()
    keyword = re.sub(r"\[[^\]]*\]|【[^】]*】|［[^］]*］", " ", keyword)
    keyword = re.sub(
        r"\(\s*(?:C\d{2,4}|COMIC\s*1[^)]*|COMITIA\s*\d+|例大祭\s*\d+)\s*\)",
        " ",
        keyword,
        flags=re.IGNORECASE,
    )
    keyword = re.sub(r"\s*#\s*\d+(?:\.\d+)?\s*$", "", keyword)
    return re.sub(r"\s+", " ", keyword).strip()


def keyword_candidates(title):
    raw = str(title or "").strip()
    parts = re.split(r"\s*[|｜]\s*", raw)
    candidates = []
    for part in parts:
        keyword = normalize_keyword(part)
        keyword = re.sub(r"\s*\([^()]{1,80}\)\s*$", "", keyword).strip()
        keyword = re.sub(r"\s*#\s*\d+(?:\.\d+)?\s*$", "", keyword).strip()
        if keyword and keyword not in candidates:
            candidates.append(keyword)
        truncated = re.sub(r"\s+\([^()]{1,80}$", "", keyword).strip()
        truncated = re.sub(r"\s+\[[^\[\]]{0,80}$", "", truncated).strip()
        if truncated and truncated != keyword and truncated not in candidates:
            candidates.append(truncated)
    return candidates


def comparison_key(title):
    value = normalize_keyword(title)
    value = re.sub(r"\s*\([^()]{1,80}\)\s*$", "", value).strip()
    value = value.translate(str.maketrans({"録": "錄", "录": "錄"}))
    return "".join(
        ch.casefold()
        for ch in unicodedata.normalize("NFKC", value)
        if ch.isalnum()
    )


def bigrams(value):
    if len(value) < 2:
        return {value} if value else set()
    return {value[i : i + 2] for i in range(len(value) - 1)}


def title_similarity(source_title, candidate_title):
    import difflib

    source_parts = keyword_candidates(source_title) or [source_title]
    candidate_parts = keyword_candidates(candidate_title) or [candidate_title]
    best = 0.0
    for sp in source_parts:
        sk = comparison_key(sp)
        if not sk:
            continue
        for cp in candidate_parts:
            ck = comparison_key(cp)
            if not ck:
                continue
            if sk == ck:
                return 1.0
            seq = difflib.SequenceMatcher(None, sk, ck, autojunk=False).ratio()
            sb, cb = bigrams(sk), bigrams(ck)
            union = len(sb) + len(cb)
            dice = 2 * len(sb & cb) / union if union else 0.0
            contain = 0.0
            shorter, longer = sorted((sk, ck), key=len)
            if len(shorter) >= 4 and shorter in longer:
                contain = 0.55 + 0.45 * (len(shorter) / len(longer))
            best = max(best, seq, dice, contain)
    return min(best, 1.0)


def is_accurate(source_title, candidate_title, score):
    shortest = min(len(comparison_key(source_title)), len(comparison_key(candidate_title)))
    threshold = 0.80 if shortest < 6 else 0.50
    return shortest >= 3 and score >= threshold


# ---------- JM 搜索 ----------

def jm_search(keyword, page=1):
    import jmcomic

    option = jmcomic.JmOption.default()
    client = option.new_jm_client()
    search_page = client.search_site(keyword, page=page)
    out = []
    if hasattr(search_page, "content"):
        for album_id, info in search_page.content:
            if isinstance(info, dict):
                title = info.get("name") or info.get("title") or ""
                author = info.get("author", "") or ""
            else:
                title = str(info)
                author = ""
            out.append({"id": album_id, "title": title, "author": author})
    return out


def find_accurate_match(image_results, top_n=3):
    best = None
    best_score = -1.0
    seen = set()
    for img in image_results[:top_n]:
        title = img["title"]
        keywords = keyword_candidates(title)
        source_ranked = {}
        for keyword in keywords:
            if (title, keyword) in seen:
                continue
            seen.add((title, keyword))
            candidates = jm_search(keyword)
            if not candidates:
                continue
            if len(candidates) >= 80:
                continue
            for album in candidates:
                aid = str(album.get("id") or "")
                if not aid:
                    continue
                score = title_similarity(title, str(album.get("title") or ""))
                prev = source_ranked.get(aid)
                if prev is None or score > prev[0]:
                    source_ranked[aid] = (score, album, keyword)
        if not source_ranked:
            continue
        ranked = sorted(source_ranked.values(), key=lambda x: x[0], reverse=True)
        accurate = [
            (score, album)
            for score, album, keyword in ranked
            if is_accurate(keyword, str(album.get("title") or ""), score)
        ]
        if not accurate:
            continue
        top_score, top_album = accurate[0]
        combined = (top_score * 0.75 + (img["similarity"] / 100.0) * 0.25) / 1.0
        if combined > best_score:
            best_score = combined
            best = {
                "image_result": img,
                "keyword": ranked[0][2],
                "accurate": accurate,
                "combined": combined,
            }
    return best


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass
    ap = argparse.ArgumentParser()
    ap.add_argument("image")
    ap.add_argument("--top", type=int, default=10)
    ap.add_argument("--min-similarity", type=float, default=40)
    ap.add_argument("--timeout", type=int, default=60)
    ap.add_argument("--json", action="store_true")
    args = ap.parse_args()

    results = sotubot_search(args.image, top=args.top, timeout=args.timeout)
    results = [r for r in results if r["similarity"] >= args.min_similarity]

    if args.json:
        candidates = [dict(r) for r in results[: args.top]]
        status = "no_image_match"
        match_out = None
        if results:
            match = find_accurate_match(results[:3])
            if match is None:
                status = "no_jm_match"
            else:
                status = "ok"
                img = match["image_result"]
                match_out = {
                    "keyword": str(match["keyword"]),
                    "combined": round(float(match["combined"]), 4),
                    "image": {
                        "title": str(img["title"]),
                        "similarity": float(img["similarity"]),
                        "source": str(img.get("source", "")),
                        "detail_url": str(img.get("detail_url", "")),
                        "page_url": str(img.get("page_url", "")),
                    },
                    "jm_matches": [
                        {
                            "id": str(album.get("id", "")),
                            "title": str(album.get("title", "")),
                            "author": str(album.get("author", "") or ""),
                            "score": round(float(score), 4),
                        }
                        for score, album in match["accurate"][:5]
                    ],
                }
        print(json.dumps({"status": status, "candidates": candidates, "match": match_out}, ensure_ascii=False))
        return 0

    if not results:
        print("没有符合相似度要求的搜图结果")
        return 1
    print("== 搜图候选 ==")
    for i, r in enumerate(results[:3], 1):
        print("%d. [%g%%] %s  (%s)" % (i, r["similarity"], r["title"], r["source"]))
    match = find_accurate_match(results[:3])
    if match is None:
        print("\n前三条候选都没能在 JM 中匹配到高相似度标题")
        return 2
    print("\n== JM 匹配 ==")
    print("命中的搜图标题: [%g%%] %s" % (match["image_result"]["similarity"], match["image_result"]["title"]))
    print("检索词: %s" % match["keyword"])
    for i, (score, album) in enumerate(match["accurate"][:5], 1):
        print("%d. ID: %s | %s | %s | 标题匹配 %.1f%%" % (
            i, album["id"], album["title"], album.get("author", ""), score * 100))
    return 0


if __name__ == "__main__":
    sys.exit(main())
