"""Present dated headlines and short Chinese summaries from the macro feed."""
from datetime import datetime, timedelta, timezone
import re
from urllib.parse import urlsplit
import httpx
from fastapi import APIRouter
from fastapi.responses import JSONResponse

router = APIRouter()
SOURCE = "https://raw.githubusercontent.com/tasconyeric-slack/CC-Macro-Analysis-OS-public/main/data/news/latest.json"
BEIJING = timezone(timedelta(hours=8))

def local_time(value):
    return datetime.fromisoformat(value.replace("Z", "+00:00")).astimezone(BEIJING)

def headlines(snapshot):
    rows = {}
    for item in snapshot["events"]:
        url = item.get("url", "")
        title = item.get("title_zh", "")
        if not title or not url.startswith("https://") or not urlsplit(url).hostname:
            continue
        group = "公司" if re.search(r"\(\d{5,6}\)|财报",title) else "行业" if re.search("设备|能源|算力|医疗|半导体|售电",title) else "市场" if re.search("利率|降准|降息|证监|加息|QDII|证券|汇率",title) else "宏观"
        stamp = local_time(item["last_at"])
        publisher = (item.get("publisher") or "").strip()
        summary = re.sub(r"\s+", " ", item.get("summary_zh") or "").strip()
        summary = summary.removeprefix(f"【{title}】").strip()
        if summary == title:
            summary = ""
        if len(summary) > 140:
            summary = summary[:140] + "…"
        rows[url] = (stamp, [stamp.strftime("%m-%d"), group, title,
                             "" if publisher == "热" else publisher, summary, url, group])
    ordered = sorted(rows.values(),key=lambda x:x[0],reverse=True)
    return {"date":local_time(snapshot["as_of"]).strftime("%Y-%m-%d %H:%M"), "news":[x[1] for x in ordered[:50]]}

@router.get("/api/market/news")
async def market_news():
    try:
        async with httpx.AsyncClient(timeout=6) as client:
            r = await client.get(SOURCE)
            data = headlines(r.raise_for_status().json())
        if not data["news"]:
            raise ValueError()
    except (httpx.HTTPError, ValueError, KeyError, TypeError):
        return JSONResponse({"available":False}, status_code=503)
    return JSONResponse(data,headers={"Cache-Control":"public, s-maxage=900, stale-while-revalidate=3600"})
