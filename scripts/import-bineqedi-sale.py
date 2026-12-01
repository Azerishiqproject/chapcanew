"""Rebuild the Binəqədi sale inventory from the supplied 839-apartment PDF.

Requires pypdf. Run from any directory: python scripts/import-bineqedi-sale.py
The other projects and the original building floor counts remain unchanged.
"""
import hashlib
import json
import re
from collections import defaultdict
from pathlib import Path

from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "docs/sources/bineqedi-sale-839.pdf"
CATALOG = ROOT / "src/data/sales-catalog.json"
PATTERN = re.compile(
    r"\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)"
    r"\s+(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)\s+(\d{2,3} \d{3})\s*"
)


def main():
    rows = []
    for page in PdfReader(SOURCE).pages:
        for line in page.extract_text(extraction_mode="layout").splitlines():
            match = PATTERN.fullmatch(line)
            if match:
                values = match.groups()
                rows.append([
                    *map(int, values[:6]), float(values[6]), float(values[7]),
                    int(values[8].replace(" ", "")),
                ])
            elif re.match(r"\s*\d+\s+\d+\s", line):
                raise ValueError(f"Unparsed table row: {line}")
    assert [r[0] for r in rows] == list(range(1, 840)), "Missing or reordered PDF rows"
    assert len({tuple(r[1:5]) for r in rows}) == 839, "Duplicate apartment addresses"
    assert all(all(value > 0 for value in row) for row in rows), "Invalid apartment data"

    catalog = json.loads(CATALOG.read_text())
    project = next(p for p in catalog["projects"] if p["id"] == "300019")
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
    assert len(buildings) == 22
    project["buildings"] = buildings
    project["saleList"] = {
        "title": "Binəqədi YK - satışa çıxarılan 839 mənzil",
        "sourceFile": str(SOURCE.relative_to(ROOT)),
        "sha256": hashlib.sha256(SOURCE.read_bytes()).hexdigest(),
        "importedAt": "2026-12-01",
        "totalApartments": len(rows),
        "buildingCount": len(buildings),
    }
    catalog["version"] = "mida-plans-2026-11-25-bineqedi-sale-2026-12-01"
    CATALOG.write_text(json.dumps(catalog, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"Imported {len(rows)} apartments in {len(buildings)} buildings; other projects preserved.")


if __name__ == "__main__":
    main()
