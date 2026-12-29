"""Use calendar months, including later releases about the report month."""
from markupsafe import Markup
import pandas as pd
from charts import line_chart

SERIES = [
    ("ip_yoy", "工业增加值", "同比 %"),
    ("retail_sales_yoy", "社零总额", "同比 %"),
    ("property_sales_area_ytd_yoy", "新建商品房销售面积", "累计同比 %"),
    ("exports_usd_yoy", "出口（美元）", "同比 %"),
    ("imports_usd_yoy", "进口（美元）", "同比 %"),
    ("cpi_yoy", "CPI", "同比 %"),
    ("core_cpi_yoy", "核心 CPI", "同比 %"),
    ("ppi_yoy", "PPI", "同比 %"),
    ("cpi_mom", "CPI", "环比 %"),
    ("ppi_mom", "PPI", "环比 %"),
    ("pmi_mfg", "制造业 PMI", "指数"),
    ("pmi_new_orders", "制造业新订单", "指数"),
    ("m1_yoy", "M1", "同比 %"),
    ("m2_yoy", "M2", "同比 %"),
    ("tsf_stock_yoy", "社融存量", "同比 %"),
    ("budget_rev_ytd_yoy", "一般公共预算收入", "累计同比 %"),
    ("budget_exp_ytd_yoy", "一般公共预算支出", "累计同比 %"),
    ("unemployment", "城镇调查失业率", "%"),
]
CHARTS = ("ppi_yoy", "core_cpi_yoy", "pmi_new_orders", "retail_sales_yoy",
          "property_sales_area_ytd_yoy", "m1_yoy")


def matrix(model, month=None):
    obs = model["observations"]
    overview = month is None
    if overview:
        month = obs.loc[obs.metric_id.isin(["cn_"+s[0] for s in SERIES]), "reference_period"].max()
    end = pd.Period(month, freq="M")
    periods = [str(end-i) for i in range(17, -1, -1)]
    rows, charts = [], {}
    for key, label, unit in SERIES:
        mid = "cn_" + key
        metric = model["metrics"].get(mid)
        if not metric:
            continue
        group = obs[obs.metric_id == mid].sort_values("retrieved_at")
        data = {p: round(float(x), 1) for p, x in zip(group.reference_period, group.value) if pd.notna(x)}
        changes = []
        for p, prev in zip(periods[-6:], periods[-7:-1]):
            changes.append(round(data[p]-data[prev], 1) if p in data and prev in data else None)
        peak = max(abs(x or 0) for x in changes) or 1
        cells = []
        for p, delta in zip(periods[-6:], changes):
            tone = ""
            if delta:
                tone = ("rise" if delta > 0 else "fall") + str(1 + round(abs(delta)/peak*2))
            cells.append(dict(value=data.get(p), delta=delta, tone=tone, period=p))
        url = f"data-{metric.category}.html#metric-{mid}"
        row = dict(label=label, unit=unit, cells=cells, url=url, mid=mid)
        rows.append(row)
        if not overview and key in CHARTS:
            pts = [(p, data[p]) for p in periods if p in data]
            if len(pts) >= 2:
                svg = line_chart(pts, metric.unit, 50 if unit == "指数" else 0,
                                 "trend-"+mid, width=490, height=182, monthly=True, label=label+" "+unit)
                charts[key] = dict(**row, svg=Markup(svg))
    return dict(rows=rows, periods=periods[-6:], charts=[charts[k] for k in CHARTS if k in charts])

