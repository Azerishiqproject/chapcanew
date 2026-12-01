"""Shared, validated import of the supplied MİDA sale-list PDFs (requires pypdf)."""
import hashlib
import json
import re
from collections import defaultdict
from decimal import Decimal
from pathlib import Path

from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / "src/data/sales-catalog.json"
PATTERN = re.compile(
    r"\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)"
    r"\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)"
    r"\s+(\d{2,3}[ ,]\d{3}(?:\.\d{2})?)\s*"
)


def import_sale_list(source_name, project_id, expected_apartments, expected_buildings, title):
    source = ROOT / "docs/sources" / source_name
    rows = []
    for page in PdfReader(source).pages:
        for line in page.extract_text(extraction_mode="layout").splitlines():
            match = PATTERN.fullmatch(line)
            if match:
                values = match.groups()
                price = Decimal(values[8].replace(" ", "").replace(",", ""))
                assert price == int(price), "This catalogue expects whole-manat list prices"
                rows.append([
                    *map(int, values[:6]), float(values[6]), float(values[7]), int(price),
                ])
            elif re.match(r"\s*\d+\s+\d+\s", line):
                raise ValueError(f"Unparsed table row: {line}")
    assert [r[0] for r in rows] == list(range(1, expected_apartments + 1)), "Missing or reordered PDF rows"
    assert len({tuple(r[1:5]) for r in rows}) == expected_apartments, "Duplicate apartment addresses"
    assert all(all(value > 0 for value in row) for row in rows), "Invalid apartment data"

    catalog = json.loads(CATALOG.read_text())
    project = next(p for p in catalog["projects"] if p["id"] == project_id)
    originals = {b["number"]: b for b in project["buildings"]}
    floors = defaultdict(lambda: defaultdict(list))
    for _, building, entrance, floor, apartment, rooms, external, internal, price in rows:
        # PDF columns are exterior then registry area; the app stores interior first.
        floors[str(building)][floor].append([str(entrance), str(apartment), rooms, internal, external, price])
    buildings = []
    for number, by_floor in sorted(floors.items(), key=lambda item: int(item[0])):
        original = originals[number]
        assert max(by_floor) <= original["floorCount"], "PDF floor exceeds known building height"
        groups = {}
        for floor, units in sorted(by_floor.items()):
            units.sort(key=lambda unit: (int(unit[0]), int(unit[1])))
            key = json.dumps(units)
            groups.setdefault(key, {"floors": [], "units": units})["floors"].append(floor)
        buildings.append({**original, "complete": True, "layouts": list(groups.values())})
    assert len(buildings) == expected_buildings
    project["buildings"] = buildings
    project["saleList"] = {
        "title": title,
        "sourceFile": str(source.relative_to(ROOT)),
        "sha256": hashlib.sha256(source.read_bytes()).hexdigest(),
        "importedAt": "2026-12-01",
        "totalApartments": len(rows),
        "buildingCount": len(buildings),
    }
    # Include every project so reimporting an earlier PDF cannot roll back the version.
    digest = hashlib.sha256(json.dumps(catalog["projects"], ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:12]
    catalog["version"] = f"mida-sales-2026-12-01-{digest}"
    CATALOG.write_text(json.dumps(catalog, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"Imported {len(rows)} apartments in {len(buildings)} buildings; other projects preserved.")
