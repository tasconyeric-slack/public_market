"""Assemble the Chinese public site from pinned macro inputs and local renderers."""
import argparse
import html
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
from urllib.parse import urljoin

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parent
APP = ROOT / "app"
LT = ROOT / "hosted/public"
ORIGIN = "https://pub.byliyz.com"
SITE_NAME = "At the Margin"
TAGLINE_EN = "Research on markets, businesses, and changing expectations."
TAGLINE_ZH = "研究市场、企业与不断变化的预期。"
UPSTREAM_REPO = "https://github.com/tasconyeric-slack/CC-Macro-Analysis-OS-public"
SOCIAL_IMAGE = ORIGIN + "/share.png"


def read_json(path):
    return json.loads(path.read_text("utf8"))


def write(out, name, data):
    path = out / name
    path.parent.mkdir(parents=True, exist_ok=True)
    if isinstance(data, Path):
        shutil.copyfile(data, path)
    else:
        path.write_text(data, encoding="utf8")


def page_meta(path, title, description):
    title = html.escape(f"{title} · {SITE_NAME}" if title else SITE_NAME)
    description = html.escape(description, quote=True)
    url = ORIGIN + path
    return f"""<title>{title}</title>
<meta name="description" content="{description}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="{SITE_NAME}">
<meta property="og:locale" content="zh_CN">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{description}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SOCIAL_IMAGE}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="{SITE_NAME}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{title}">
<meta name="twitter:description" content="{description}">
<meta name="twitter:image" content="{SOCIAL_IMAGE}">"""


def footer(*, workspace=False):
    actions = '<div id="thesis-footer-actions"></div>' if workspace else ""
    return f"""<footer class="pm-footer"><div class="pm-footer-inner">
<div class="pm-signature"><a class="pm-footer-brand" href="/">{SITE_NAME}</a>
<div>个人研究记录，仅供交流，不构成投资建议。</div></div>
<nav aria-label="站点信息"><a href="/research/">研究精选</a><a href="/cc/zh/method.html">研究方法</a></nav>
{actions}<a class="pm-author" href="https://fin.byliyz.com/">关于作者</a></div></footer>"""


def embedded(doc, tab, shared_footer):
    assets = '<link rel="stylesheet" href="/shell.css"><script defer src="/shell.js"></script>'
    doc = doc.replace("</head>", assets + "</head>", 1)
    doc = re.sub(r"(<body\b[^>]*>)", rf'\1<header id="pm-header" data-nav="{tab}"></header>', doc, count=1)
    return doc.replace("<!-- shared-footer -->", shared_footer)


def redirect(out, name, path):
    """Serve old bookmarks from plain static previews as well as Vercel."""
    href = html.escape(path, quote=True)
    write(out, name, f"""<!doctype html><html lang="zh-Hans"><head><meta charset="utf-8">
<meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url={href}">
{page_meta(path.partition('#')[0], "研究导航", "浏览宏观研究与市场数据。")}</head>
<body><a href="{href}">打开当前页面</a></body></html>""")


def assemble(out, cc, revision):
    retired = out / "cc/zh/updates.html"
    if retired.is_file():
        retired.unlink()
    for source in sorted(APP.iterdir()):
        if source.suffix in {".js", ".css", ".svg", ".png"} and source.name not in {"today-data.js", "macro.js", "macro.css"}:
            write(out, source.name, source)
    lock = read_json(ROOT / "upstream.json")
    snapshot = {
        **lock,
        "schema_version": 1,
        "site_revision": revision,
        "site_url": ORIGIN,
        "upstream_repository": UPSTREAM_REPO,
        "built_at": read_json(cc / "data/briefing.json")["built_at"],
        "news_as_of": read_json(ROOT / "macro/data/news/latest.json")["as_of"],
        "latest_input": max(p.stem for p in (ROOT / "macro/research/cases/cn-nominal/inputs").glob("*.json")),
        "monthly": max((p.stem for p in (cc / "zh").glob("macro-monthly-*.html")), default=None),
    }
    write(out, "refresh.json", json.dumps(snapshot, ensure_ascii=False, indent=2) + "\n")
    template = (APP / "index.html").read_text("utf8")
    calendar = BeautifulSoup((cc / "calendar-fragment.html").read_text("utf8"), "html.parser")
    for anchor in calendar.select("a[href]"):
        anchor["href"] = urljoin("/cc/zh/index.html", anchor["href"])
    routes = {
        "/research/": ("研究精选", "汇集中国宏观、中日宏观比较及可检验的投资逻辑。"),
        "/today/": ("今日速览", "浏览最新要闻、经济日历与注明报告月份的市场指标。"),
        "/companies/": ("公司研究", "聚焦商业模式、盈利驱动与估值。"),
    }
    for path, (title, description) in routes.items():
        doc = template.replace("<!-- page-meta -->", page_meta(path, title, description))
        if path == "/today/":
            assets = '<link rel="stylesheet" href="/cc/static/daily.css"><script defer src="/cc/static/economic-calendar.js"></script>'
            doc = doc.replace('<script defer src="/workspace.js">', assets + '<script defer src="/workspace.js">')
            doc = doc.replace("</body>", f'<template id="pm-calendar-template">{calendar}</template></body>')
        write(out, path.lstrip("/") + "index.html", doc.replace("<!-- shared-footer -->", footer()))
    write(out, "index.html", f"""<!doctype html><html lang="zh-Hans"><head><meta charset="utf-8">
{page_meta("/", "", TAGLINE_EN + " " + TAGLINE_ZH)}
<script src="/entry.js"></script>
<noscript><meta http-equiv="refresh" content="0;url=/cc/zh/japanification-research.html"></noscript>
</head><body><a href="/cc/zh/japanification-research.html">日本化研究 · 深度实证</a></body></html>""")
    pages = ["/", "/research/", "/today/", "/companies/", "/lt/"]
    redirect(out, "macro/index.html", "/cc/zh/index.html")
    redirect(out, "cc/zh/daily.html", "/today/#calendar")
    for pattern, destination in (("macro-weekly-*.html", "/cc/zh/research.html"),
                                 ("news-edition-*.html", "/cc/zh/news.html")):
        for retired in (out / "cc/zh").glob(pattern):
            redirect(out, retired.relative_to(out), destination)
    for older in (out / "cc/zh").glob("macro-monthly-*.html"):
        if not (cc / "zh" / older.name).is_file():
            redirect(out, older.relative_to(out), "/cc/zh/research.html")

    macro_footer = footer()
    catalog = []
    categories = {}
    for source in (cc / "data/series").glob("*.json"):
        series = read_json(source)
        categories[source.stem] = series["category"]
        for suffix in (".json", ".csv"):
            payload = source.with_suffix(suffix)
            write(out, "cc/data/series/" + payload.name, payload)
    prices = read_json(cc / "data/price-summary.json")
    script = (APP / "research.js").read_text("utf8")
    for key, value in prices.items():
        script = script.replace(f"__PRICE_{key}__", value)
    write(out, "research.js", script)
    for name in ("prices-chain.csv", "prices.xlsx", "japanification/02-housing.json", "japanification/v3/v3_bundle.json"):
        write(out, "cc/data/" + name, cc / "data" / name)
    for asset in (cc / "static").rglob("*"):
        if asset.is_file() and asset.suffix in {".js", ".css", ".woff2", ".txt", ".png", ".svg", ".ico"}:
            write(out, "cc/" + asset.relative_to(cc).as_posix(), asset)
    write(out, "cc/NOTICE.txt", ROOT / "macro/NOTICE")

    for source in sorted((cc / "zh").glob("*.html")):
        if source.name == "charts.html":
            continue
        url = "/cc/zh/" + source.name
        doc = source.read_text("utf8")
        title = html.unescape(re.search(r"<title>(.*?)</title>", doc)[1])
        is_news_archive = source.name.startswith(("news-archive-", "news-edition-"))
        if not is_news_archive:
            catalog.append({"title": title, "url": url, "kind": "宏观研究"})
        doc = embedded(doc, "macro", macro_footer)
        doc = doc.replace('href="charts.html"', 'href="data.html"')
        doc = re.sub(r'charts\.html#ch-([\w-]+)', lambda m: f'data-{categories[m[1]]}.html#metric-{m[1]}' if m[1] in categories else "data.html", doc)
        doc = doc.replace('id="news-search"', 'id="pm-news-search"')
        write(out, url[1:], doc)
        if not is_news_archive:
            pages.append(url)
    write(out, "index.json", json.dumps(catalog, ensure_ascii=False))

    lt = (LT / "index.html").read_text("utf8").replace('<html lang="en">', '<html lang="zh-Hans" data-pm-locale="zh">')
    lt = re.sub(r'  <meta name="description"[^\n]+\n  <title>[^<]+</title>',
                page_meta("/lt/", "投资逻辑", "记录投资逻辑，以证伪条件和证据检验观点，并查看历史研究回放。"), lt, count=1)
    lt = re.sub(r"<footer>.*?</footer>", "<!-- shared-footer -->", lt, count=1, flags=re.S)
    lt = re.sub(r'<header class="site-header">.*?</header>', '<header class="site-header"></header>', lt, flags=re.S)
    lt = lt.replace("This application needs JavaScript to run the thesis workspace. ", "")
    lt = lt.replace(">Skip to content<", ">跳至内容<")
    write(out, "lt/index.html", embedded(lt, "theses", footer(workspace=True)))
    shutil.copytree(LT / "assets", out / "assets", dirs_exist_ok=True)

    write(out, "robots.txt", f"User-agent: *\nSitemap: {ORIGIN}/sitemap.xml\n")
    urls = "".join(f"<url><loc>{ORIGIN}{route}</loc></url>" for route in pages)
    write(out, "sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + urls + "</urlset>\n")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", type=Path, default=ROOT / "dist")
    args = parser.parse_args()
    revision = os.environ.get("VERCEL_GIT_COMMIT_SHA") or os.environ.get("COMMIT_REF")
    if not revision:
        revision = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
    if not re.fullmatch(r"[a-f0-9]{40}", revision):
        raise ValueError("Invalid Public Markets build revision")
    with tempfile.TemporaryDirectory(prefix="public-markets-") as scratch:
        cc = Path(scratch) / "cc"
        env = {**os.environ, "CC_MACRO_SITE_URL": ORIGIN + "/cc", "CC_MACRO_SHARE_IMAGE": SOCIAL_IMAGE, "COMMIT_REF": revision,
               "PYTHONPATH": str(ROOT / "macro/src")}
        subprocess.run([sys.executable, str(ROOT / "macro/site/build.py"), "--out", str(cc)], env=env, cwd=ROOT, check=True)
        assemble(args.out.resolve(), cc, revision)
        subprocess.run([sys.executable, str(ROOT / "scripts/today.py"), str(cc), str(args.out.resolve())], cwd=ROOT, check=True)


if __name__ == "__main__":
    main()
