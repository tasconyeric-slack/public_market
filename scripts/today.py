"""Build Today headlines and market indicators from the rendered CC Macro snapshot."""
from pathlib import Path
from datetime import datetime, timezone, timedelta
import json, re, sys
from bs4 import BeautifulSoup

base = Path(__file__).resolve().parents[1]
dist = Path(sys.argv[1])
out = Path(sys.argv[2])
beijing = timezone(timedelta(hours=8))
news_snapshot = json.loads((base / "macro/data/news/latest.json").read_text("utf8"))
date = datetime.fromisoformat(news_snapshot["as_of"]).astimezone(beijing)
market = []
for code, label, unit in [
    ("gl_ust10y", "美国 10 年期国债收益率", "%"),
    ("gl_usdcny", "美元兑人民币", "人民币元"),
    ("gl_brent_usd", "布伦特原油", "美元/桶"),
    ("gl_copper_usd", "铜价", "美元/吨")
]:
    series = json.loads((dist / f"data/series/{code}.json").read_text("utf8"))
    points = [p for p in series["points"] if p["value"] is not None][-24:]
    rows = [[p["period"], p["value"]] for p in points]
    market.append([label, unit, points[-1]["source_code"], rows])
news = {}
for item in BeautifulSoup((dist / "zh/news.html").read_text("utf8"), "html.parser").select(".news-story"):
    link = item.select_one("h3 a")
    url, title = link["href"], link.get_text(strip=True)
    if not url.startswith(("https://","http://")): continue
    topic = item.select_one(".news-topic").get_text(strip=True)
    pub = item["data-publisher"].strip()
    if pub == "热":
        pub = ""
    excerpt = item.select_one(".news-excerpt")
    summary = re.sub(r"\s+", " ", excerpt.get_text(strip=True)) if excerpt else ""
    summary = summary.removeprefix(f"【{title}】").strip()
    if summary == title:
        summary = ""
    group = "公司" if re.search(r"\(\d{5,6}\)|财报",title) else "行业" if re.search("设备|能源|算力|医疗|半导体|售电",title) else "市场" if re.search("利率|降准|降息|证监|加息|QDII|证券|汇率",title) else "宏观"
    news[url] = [item.time.text, group, title, pub, summary, url, topic]
data = dict(date=date.strftime("%Y-%m-%d %H:%M"), market=market, news=list(news.values()))
if not data["news"]:
    raise ValueError("The pinned CC Macro news edition has no publishable headlines")
(out/"today-data.js").write_text("window.pmTodayData="+json.dumps(data,ensure_ascii=False)+";\n",encoding="utf8")

archive = []
for path in sorted((dist/"zh").glob("news-archive-*.html"),reverse=True):
    for row in BeautifulSoup(path.read_text("utf8"),"html.parser").select(".news-rows li"):
        title = row.select_one("h3[id]")
        if not title: continue
        summary = row.select_one(".news-row-summary")
        archive.append(dict(title=title.get_text(strip=True),summary="",
                            kind="要闻",date=row.time.text.split()[0],url="/cc/zh/"+path.name+"#"+title["id"]))
(out/"news-index.json").write_text(json.dumps(archive,ensure_ascii=False),encoding="utf8")
print(len(archive))
