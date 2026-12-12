"""Export the latest interest-group results to web/data.json for the static UI."""

from __future__ import annotations

import argparse
import json
from datetime import date, datetime, timezone
from pathlib import Path

from psycopg2.extras import RealDictCursor

from src.config.interest_groups import registry
from src.db.connection import db_conn


def _json_value(value):
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    return value


def _clean_event(row: dict, source: str | None) -> dict:
    return {
        "title": row.get("title"),
        "summary": row.get("summary"),
        "url": row.get("apply_link"),
        "category": row.get("category"),
        "platform": row.get("platform"),
        "location": row.get("location"),
        "deadline": row.get("deadline"),
        "days_left": row.get("days_left"),
        "score": row.get("validity_score"),
        "source": source,
        "published_at": _json_value(row.get("created_at")),
    }


def export(output: Path) -> dict:
    with db_conn.get_cursor(factory=RealDictCursor) as cur:
        cur.execute(
            """
            SELECT id, title, ig, category, summary, apply_link, validity_score,
                   platform, location, days_left, deadline, created_at
            FROM events
            ORDER BY validity_score DESC NULLS LAST, created_at DESC
            """
        )
        events = cur.fetchall()

        cur.execute("SELECT event_id, ig_name FROM event_interest_groups")
        memberships: dict[int, set[str]] = {}
        for row in cur.fetchall():
            memberships.setdefault(row["event_id"], set()).add(row["ig_name"])

        cur.execute("SELECT url, source FROM scraped_data WHERE source IS NOT NULL")
        sources: dict[str, str] = {}
        for row in cur.fetchall():
            sources.setdefault(row["url"], row["source"])

    by_ig: dict[str, dict[str, list[dict]]] = {
        ig.name: {"events": [], "news": []} for ig in registry.all_active()
    }
    lookup = {ig.name.lower(): ig.name for ig in registry.all_active()}

    for row in events:
        ig_names = set(memberships.get(row["id"], set()))
        if row.get("ig"):
            ig_names.add(row["ig"])
        item = _clean_event(row, sources.get(row.get("apply_link")))
        for raw_name in ig_names:
            name = lookup.get(str(raw_name).strip().lower())
            if not name:
                continue
            bucket = "news" if str(row.get("category", "")).lower() == "news" else "events"
            by_ig[name][bucket].append(item)

    groups = []
    for ig in registry.all_active():
        groups.append(
            {
                "id": ig.id,
                "name": ig.name,
                "description": ig.description,
                "events": by_ig[ig.name]["events"][:12],
                "news": by_ig[ig.name]["news"][:12],
            }
        )

    payload = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "interest_groups": groups,
    }
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
    return payload


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=Path("web/data.json"))
    args = parser.parse_args()
    payload = export(args.output)
    total = sum(
        len(g["events"]) + len(g["news"]) for g in payload["interest_groups"]
    )
    print(f"Exported {total} items across {len(payload['interest_groups'])} interest groups to {args.output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
