"""Portal navigation from the public chart inventory; no new observations or judgment."""

from data_portal import CATEGORIES

# Category order only: metric membership is defined once in metrics.yaml.
CATEGORY_METRICS = CATEGORIES


def portal_context(model, v):
    series = model["data_portal"]["series"]
    categories = []
    for cid in CATEGORIES:
        available = {mid: item["points"][-1] for mid, item in series.items()
                     if item["category"] == cid and item["points"]}
        releases = [str(point["release_date"]) for point in available.values() if point.get("release_date")]
        categories.append({
            "id": cid, "title": v.t(f"portal.category.{cid}.title"),
            "kicker": v.t(f"portal.category.{cid}.kicker"),
            "description": v.t(f"portal.category.{cid}.description"),
            "metric_count": len(available), "latest_release": max(releases, default=None),
            "url": f"data-{cid}.html", "metric_ids": list(available),
        })
    return {"categories": categories, "latest_refresh": model["refreshes"][-1] if model["refreshes"] else None,
            "metric_count": len({mid for c in categories for mid in c["metric_ids"]})}
