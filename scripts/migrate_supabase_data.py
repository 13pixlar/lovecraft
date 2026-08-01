#!/usr/bin/env python3
"""Copy Lovecraft tables from a dedicated Supabase project into the shared `audio` project.

Requires:
  export SOURCE_SUPABASE_URL=https://<old-ref>.supabase.co
  export SOURCE_SUPABASE_SERVICE_ROLE_KEY=<source service role>
  export SUPABASE_URL=https://zcqoxogitimzsudnspgk.supabase.co
  export SUPABASE_SERVICE_ROLE_KEY=<dest service role>

Uses PostgREST bulk GET + POST. Verifies row counts match for every mapped table.
"""

from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.request

TABLE_MAP: dict[str, str] = {
    "lovecraft_works": "lovecraft_works",
    "lovecraft_tracks": "lovecraft_tracks",
    "lovecraft_work_ratings": "lovecraft_work_ratings",
    "lovecraft_work_comments": "lovecraft_work_comments",
}

# Order: parents before children on insert; children before parents on truncate
INSERT_ORDER = [
    "lovecraft_works",
    "lovecraft_tracks",
    "lovecraft_work_ratings",
    "lovecraft_work_comments",
]


def _request(
    base: str,
    key: str,
    path: str,
    method: str = "GET",
    body: bytes | None = None,
    extra_headers: dict[str, str] | None = None,
) -> bytes:
    headers = {
        "apikey": key,
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
    }
    if extra_headers:
        headers.update(extra_headers)
    req = urllib.request.Request(
        f"{base.rstrip('/')}{path}",
        data=body,
        method=method,
        headers=headers,
    )
    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            return resp.read()
    except urllib.error.HTTPError as e:
        err = e.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"HTTP {e.code} {path}: {err}") from e


def _count(base: str, key: str, table: str) -> int:
    raw = _request(
        base,
        key,
        f"/rest/v1/{table}?select=*&limit=0",
        extra_headers={"Prefer": "count=exact"},
    )
    # PostgREST returns count in Content-Range header; urllib doesn't expose easily —
    # fetch all ids for small tables instead.
    del raw
    rows = json.loads(
        _request(base, key, f"/rest/v1/{table}?select=id").decode("utf-8")
        if table.endswith("_tracks") or table.endswith("_ratings")
        else _request(
            base,
            key,
            f"/rest/v1/{table}?select="
            + ("slug" if table.endswith("_works") else "id"),
        ).decode("utf-8")
    )
    return len(rows)


def _fetch_all(base: str, key: str, table: str) -> list[dict]:
    return json.loads(_request(base, key, f"/rest/v1/{table}?select=*").decode("utf-8"))


def _truncate_dest(base: str, key: str, table: str) -> None:
    _request(
        base,
        key,
        f"/rest/v1/{table}?id=not.is.null"
        if not table.endswith("_works")
        else f"/rest/v1/{table}?slug=not.is.null",
        "DELETE",
        extra_headers={"Prefer": "return=minimal"},
    )


def _insert_rows(base: str, key: str, table: str, rows: list[dict]) -> None:
    if not rows:
        return
    payload = json.dumps(rows, ensure_ascii=False).encode("utf-8")
    _request(
        base,
        key,
        f"/rest/v1/{table}",
        "POST",
        payload,
        extra_headers={"Prefer": "return=minimal"},
    )


def main() -> int:
    src = os.environ.get("SOURCE_SUPABASE_URL", "").strip()
    src_key = os.environ.get("SOURCE_SUPABASE_SERVICE_ROLE_KEY", "").strip()
    dst = os.environ.get("SUPABASE_URL", "").strip()
    dst_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "").strip()

    if not all([src, src_key, dst, dst_key]):
        print(
            "Set SOURCE_SUPABASE_URL, SOURCE_SUPABASE_SERVICE_ROLE_KEY, "
            "SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY",
            file=sys.stderr,
        )
        return 1

    print("Source counts:")
    src_counts: dict[str, int] = {}
    for src_table in INSERT_ORDER:
        n = _count(src, src_key, src_table)
        src_counts[src_table] = n
        print(f"  {src_table}: {n}")

    # Truncate destination child-first
    for src_table in reversed(INSERT_ORDER):
        dest_table = TABLE_MAP[src_table]
        print(f"Truncating {dest_table} …")
        _truncate_dest(dst, dst_key, dest_table)

    for src_table in INSERT_ORDER:
        dest_table = TABLE_MAP[src_table]
        rows = _fetch_all(src, src_key, src_table)
        print(f"Inserting {len(rows)} rows into {dest_table} …")
        _insert_rows(dst, dst_key, dest_table, rows)

    print("Destination counts:")
    ok = True
    for src_table in INSERT_ORDER:
        dest_table = TABLE_MAP[src_table]
        n = _count(dst, dst_key, dest_table)
        expected = src_counts[src_table]
        status = "OK" if n == expected else "MISMATCH"
        if n != expected:
            ok = False
        print(f"  {dest_table}: {n} (expected {expected}) [{status}]")

    return 0 if ok else 2


if __name__ == "__main__":
    raise SystemExit(main())
