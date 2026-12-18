"""Build Today from the published CC Macro edition. Run with python scripts/today.py (BeautifulSoup)."""
from pathlib import Path
from datetime import datetime, timezone, timedelta
import json, re
from bs4 import BeautifulSoup

base = Path(__file__).resolve().parents[1]
dist = base / "macro/site/dist"
brief = json.loads((dist / "data/briefing.json").read_text("utf8"))
date = datetime.fromisoformat(brief["built_at"]).astimezone(timezone(timedelta(hours=8)))
market = []
for code, label, unit in [
    ("gl_ust10y", "美国 10 年期国债", "%"),
    ("gl_usdcny", "美元兑人民币", "CNY"),
    ("gl_brent_usd", "布伦特原油", "美元/桶"),
    ("gl_copper_usd", "铜价", "美元/吨")
]:
    series = json.loads((dist / f"data/series/{code}.json").read_text("utf8"))
    rows = [[p["period"],p["value"]] for p in series["points"] if p["value"] is not None][-24:]
    market.append([label, unit, series["points"][-1]["source_code"], rows])
news = {}
for item in BeautifulSoup((dist / "zh/news.html").read_text("utf8"), "html.parser").select(".news-story"):
    link = item.select_one("h3 a")
    url, title = link["href"], link.get_text(strip=True)
    if not url.startswith(("https://","http://")): continue
    topic = item.select_one(".news-topic").get_text(strip=True)
    pub = item.select_one(".news-meta span:last-child").get_text(strip=True)
    group = "公司" if re.search(r"\(\d{5,6}\)|财报",title) else "行业" if re.search("设备|能源|算力|医疗|半导体|售电",title) else "市场" if re.search("利率|降准|降息|证监|加息|QDII|证券|汇率",title) else "宏观"
    news[url] = [item.time.text, group, title, pub, "", url, topic]
calendar = []
for event in brief["calendar"]:
    if not event["kinds"]: continue
    title = "国民经济运行情况" if "economy" in event["kinds"] else re.split("[()]", event["name"] or "")[-2:-1]
    if isinstance(title,list): title = title[0] if title else "金融统计数据"
    link = event["url"] or event["schedule_url"] or ""
    calendar.append([event["date"],event["time"],title,link if link.startswith("https://") else "/cc/zh/daily.html",event["period"]])
data = dict(date=date.strftime("%Y-%m-%d %H:%M"), market=market, news=sorted(news.values(), key=lambda v:v[0], reverse=True),calendar=calendar[-12:])
if not data["news"]:
    data["news"]=json.loads((base/"scripts/headlines.json").read_text("utf8"))
assert data["news"] and all(m[3] for m in market)
(base/"dist/today-data.js").write_text("window.pmTodayData="+json.dumps(data,ensure_ascii=False)+";\n",encoding="utf8")

archive = []
for path in sorted((dist/"zh").glob("news-archive-*.html"),reverse=True):
    for row in BeautifulSoup(path.read_text("utf8"),"html.parser").select(".news-rows li"):
        title = row.select_one("h3[id]")
        if not title: continue
        summary = row.select_one(".news-row-summary")
        archive.append(dict(title=title.get_text(strip=True),summary="",
                            kind="要闻",date=row.time.text,url="https://ccmacro.byliyz.com/zh/"+path.name+"#"+title["id"]))
(base/"dist/news-index.json").write_text(json.dumps(archive,ensure_ascii=False),encoding="utf8")
print(len(archive))
