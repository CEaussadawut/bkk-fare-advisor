#!/usr/bin/env python3
"""Compile operating Bangkok rail network data from ../Trains/datasets/ into src/data/network.json.

NEVER modifies anything inside ../Trains/.
Applies the upstream transfer fix: N9 (Ha Yaek Lat Phrao) <-> BL14 (Phahon Yothin)
instead of the upstream typo N9 <-> BL15.
"""

from __future__ import annotations

import csv
import json
from collections import defaultdict, deque
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
TRAINS_DATASETS = PROJECT_ROOT.parent / "Trains" / "datasets"
OUTPUT_PATH = PROJECT_ROOT / "src" / "data" / "network.json"

LINE_COLORS: dict[str, str] = {
    "light_green": "#6CBE45",
    "dark_green": "#00734B",
    "gold": "#C1A15A",
    "blue": "#1E4E9C",
    "purple": "#7B3F99",
    "yellow": "#F5C400",
    "pink": "#E6398A",
    "dark_red": "#A3132B",
    "light_red": "#E8635A",
    "arl_red": "#D1232A",
}

COLOR_GROUP_MAP: dict[str, str] = {
    "SUKHUMVIT": "green",
    "SILOM": "green",
    "GOLD": "gold",
    "BLUE": "blue",
    "PURPLE": "purple",
    "YELLOW": "yellow",
    "PINK": "pink",
    "PINK_MT": "pink",
    "DARKRED": "red",
    "LIGHTRED": "red",
    "ARL": "arl",
}

PURPLE_OR_RED_LINES = {"PURPLE", "DARKRED", "LIGHTRED"}

# Canonical mapping for the 17 official 2570 interchanges (order-insensitive pairs).
# Note: BL11 <-> RN01 and BL11 <-> RW01 share IC10_BANG_SUE_KTA (Krung Thep Aphiwat / Bang Sue hub).
OFFICIAL_17_INTERCHANGES: dict[frozenset[str], str] = {
    frozenset({"PP16", "BL10"}): "IC01_TAO_POON",
    frozenset({"S7", "G1"}): "IC02_KRUNG_THON_BURI",
    frozenset({"S12", "BL35"}): "IC03_BANG_WA",
    frozenset({"E4", "BL22"}): "IC04_ASOK_SUKHUMVIT",
    frozenset({"N8", "BL13"}): "IC05_MO_CHIT_CHATUCHAK",
    frozenset({"N9", "BL14"}): "IC06_HA_YAEK_PHAHON",
    frozenset({"S2", "BL26"}): "IC07_SALA_DAENG_SILOM",
    frozenset({"N2", "A8"}): "IC08_PHAYA_THAI",
    frozenset({"BL21", "A6"}): "IC09_PHETCHABURI_MAKKASAN",
    frozenset({"BL11", "RN01"}): "IC10_BANG_SUE_KTA",
    frozenset({"BL11", "RW01"}): "IC10_BANG_SUE_KTA",
    frozenset({"PP15", "RW02"}): "IC11_BANG_SON",
    frozenset({"E15", "YL23"}): "IC12_SAMRONG",
    frozenset({"N17", "PK16"}): "IC13_WAT_PHRA_SRI",
    frozenset({"BL15", "YL01"}): "IC14_LAT_PHRAO",
    frozenset({"YL11", "A4"}): "IC15_HUA_MAK",
    frozenset({"PK14", "RN06"}): "IC16_LAK_SI",
    frozenset({"PK01", "PP11"}): "IC17_NONTHABURI_CIVIC",
}


def read_csv(path: Path) -> list[dict[str, str]]:
    with path.open("r", encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def main() -> None:
    if not TRAINS_DATASETS.exists():
        raise FileNotFoundError(f"Trains datasets directory not found: {TRAINS_DATASETS}")

    # 1. Operating lines
    lines_raw = read_csv(TRAINS_DATASETS / "lines.csv")
    lines: list[dict] = []
    op_line_ids: set[str] = set()

    for row in lines_raw:
        if row["status"] != "operating":
            continue
        lid = row["line_id"]
        op_line_ids.add(lid)
        # Set GOLD line operator to BTSC_GOLD so fare engine treats S7 <-> G1 as separate gate (flat 16 THB)
        operator = "BTSC_GOLD" if lid == "GOLD" else row["operator"]
        color_name = row["color"]
        lines.append(
            {
                "id": lid,
                "nameTh": row["name_th"],
                "nameEn": row["name_en"],
                "colorName": color_name,
                "colorHex": LINE_COLORS[color_name],
                "colorGroup": COLOR_GROUP_MAP[lid],
                "operator": operator,
                "owner": row["owner"],
                "mode": row["mode"],
                "avgSpeedKmh": float(row["avg_speed_kmh"]),
                "dwellSec": float(row["dwell_sec"]),
                "isPurpleOrRed": lid in PURPLE_OR_RED_LINES,
            }
        )

    # 2. Operating transfers (fix N9 <-> BL15 -> BL14 first so we can compute station interchange flags)
    transfers_raw = read_csv(TRAINS_DATASETS / "transfers.csv")

    # Pre-collect operating stations IDs
    stations_raw = read_csv(TRAINS_DATASETS / "stations.csv")
    op_station_lines: dict[str, list[str]] = {}
    for row in stations_raw:
        active_lines = [l for l in row["lines"].split("|") if l in op_line_ids]
        if active_lines:
            op_station_lines[row["station_id"]] = active_lines

    transfers: list[dict] = []
    transfer_station_ids: set[str] = set()

    for row in transfers_raw:
        from_id = row["from_id"]
        to_id = row["to_id"]

        # CRITICAL DATA FIX: upstream Trains/datasets/transfers.csv has N9 (Ha Yaek Lat Phrao) -> BL15 (Lat Phrao)
        # which should be BL14 (Phahon Yothin).
        if from_id == "N9" and to_id == "BL15":
            to_id = "BL14"
        elif from_id == "BL15" and to_id == "N9":
            from_id = "BL14"

        if from_id not in op_station_lines or to_id not in op_station_lines:
            continue

        pair = frozenset({from_id, to_id})
        group_id = OFFICIAL_17_INTERCHANGES.get(pair)
        is_official = group_id is not None

        transfer_station_ids.add(from_id)
        transfer_station_ids.add(to_id)

        transfers.append(
            {
                "fromId": from_id,
                "toId": to_id,
                "transferType": row["transfer_type"],
                "walkSec": int(float(row["walk_sec"])),
                "exitRequired": row["exit_required"] == "1",
                "isOfficial17Interchange": is_official,
                "interchangeGroupId": group_id,
            }
        )

    # 3. Operating stations
    stations: list[dict] = []
    for row in stations_raw:
        sid = row["station_id"]
        if sid not in op_station_lines:
            continue
        active_lines = op_station_lines[sid]
        stations.append(
            {
                "id": sid,
                "nameTh": row["name_th"],
                "nameEn": row["name_en"],
                "lat": float(row["lat"]),
                "lon": float(row["lon"]),
                "lines": active_lines,
                "mapX": float(row["map_x"]),
                "mapY": float(row["map_y"]),
                "labelSide": row["label_side"] or "right",
                "interchange": len(active_lines) > 1 or sid in transfer_station_ids,
            }
        )

    # 4. Operating edges
    edges_raw = read_csv(TRAINS_DATASETS / "edges.csv")
    edges: list[dict] = []
    for row in edges_raw:
        if row["line_id"] not in op_line_ids:
            continue
        edges.append(
            {
                "fromId": row["from_id"],
                "toId": row["to_id"],
                "lineId": row["line_id"],
                "distM": float(row["dist_m"]),
                "travelSec": float(row["travel_sec"]),
            }
        )

    # Assertions
    color_groups = {l["colorGroup"] for l in lines}
    official_groups = {t["interchangeGroupId"] for t in transfers if t["isOfficial17Interchange"]}

    assert len(lines) == 11, f"Expected 11 lines, got {len(lines)}"
    assert len(color_groups) == 8, f"Expected 8 color groups, got {len(color_groups)}"
    assert len(stations) == 194, f"Expected 194 stations, got {len(stations)}"
    assert len(edges) == 186, f"Expected 186 edges, got {len(edges)}"
    assert len(transfers) == 22, f"Expected 22 transfers, got {len(transfers)}"
    assert len(official_groups) == 17, f"Expected 17 official interchange groups, got {len(official_groups)}: {official_groups}"

    # Verify N9 <-> BL14 fix and absence of N9 <-> BL15
    transfer_pairs = {frozenset({t["fromId"], t["toId"]}) for t in transfers}
    assert frozenset({"N9", "BL14"}) in transfer_pairs, "Missing fixed N9 <-> BL14 transfer"
    assert frozenset({"N9", "BL15"}) not in transfer_pairs, "Erroneous N9 <-> BL15 transfer still present"

    # Verify full graph connectivity (1 connected component)
    adj: dict[str, set[str]] = defaultdict(set)
    for e in edges:
        adj[e["fromId"]].add(e["toId"])
        adj[e["toId"]].add(e["fromId"])
    for t in transfers:
        adj[t["fromId"]].add(t["toId"])
        adj[t["toId"]].add(t["fromId"])

    station_ids = {s["id"] for s in stations}
    start = next(iter(station_ids))
    visited = {start}
    q = deque([start])
    while q:
        curr = q.popleft()
        for nxt in adj[curr]:
            if nxt not in visited:
                visited.add(nxt)
                q.append(nxt)

    assert len(visited) == len(station_ids), f"Disconnected stations: {station_ids - visited}"

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "meta": {
            "source": "Trains/datasets (operating lines only)",
            "lineCount": len(lines),
            "colorGroupCount": len(color_groups),
            "stationCount": len(stations),
            "edgeCount": len(edges),
            "transferCount": len(transfers),
            "officialInterchangeCount": len(official_groups),
        },
        "lines": lines,
        "stations": stations,
        "edges": edges,
        "transfers": transfers,
    }
    OUTPUT_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(
        f"Synced {len(lines)} lines, {len(color_groups)} color groups, "
        f"{len(stations)} stations, {len(edges)} rail edges, "
        f"{len(transfers)} transfers ({len(official_groups)} official interchange groups), "
        f"{len(visited)}/{len(station_ids)} connected -> {OUTPUT_PATH}"
    )


if __name__ == "__main__":
    main()
