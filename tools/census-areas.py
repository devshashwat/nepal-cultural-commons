"""Rebuild the 2021 area index. Requires openpyxl. See RESEARCH.md for review instructions."""
import argparse
import json
import re
import subprocess
from pathlib import Path

import openpyxl

BASE = "https://censusresults.nsonepal.gov.np/"
PROVINCES = ["कोशी", "मधेश", "बागमती", "गण्डकी", "लुम्बिनी", "कर्णाली", "सुदूरपश्चिम"]


def retrieve(folder, name, path):
    target = folder / name
    if not target.exists():
        subprocess.run(["curl", "--fail", "--compressed", "--max-time", "120",
                        "--proto", "=https", "-sS", BASE + path, "-o", str(target)], check=True)
    return target


def tidy(name):
    return " ".join(name.split())


def numbers(values):
    if not all(type(n) is int and n >= 0 for n in values) or values[1] != sum(values[2:]):
        raise ValueError(f"Unexpected count {values}")
    return list(values)


def verify(parent, rows):
    totals = [sum(col) for col in zip(*rows, strict=True)]
    if totals != parent["counts"]:
        raise ValueError(f"Totals disagree for {parent['name']}: {totals} vs {parent['counts']}")


def table(path, last):
    workbook = openpyxl.load_workbook(path, read_only=True, data_only=True)
    try:
        sheet = workbook.active
        # Two ward sheets have over 100,000 empty formatted rows.
        for index, row in enumerate(sheet.iter_rows(max_col=last, values_only=True), 1):
            if index == 1 and "NPHC 2021" not in str(row):
                raise ValueError("Unexpected census edition")
            yield index, row
    finally:
        workbook.close()


def province(folder, translations, p):
    source = retrieve(folder, f"p{p}.xlsx", f"files/province/P{p}/Indv01-PopulationBySex.xlsx")
    wards = retrieve(folder, f"w{p}.xlsx", f"files/ward/P{p}/WRD_Indv01-HouseholdAndPopulation.xlsx")
    areas = []
    for index, (code, name, *values) in table(source, 6):
        if index < 8 or name is None:
            continue
        name = tidy(name)
        counts = numbers(values)
        if code == 99 and name == "INSTITUTIONAL":
            district["institutional"] = counts
            continue
        if index == 8:
            key, ne, name = f"p{p}", PROVINCES[p-1], name.title()
        elif code == 0:
            slug = re.sub("[^a-z]+", "-", name.lower()).strip("-")
            key, ne = slug, translations[slug.replace("-", "_")]
        elif 0 < code < 99:
            key, ne = f"{district['id']}-{code}", translations[name]
        else:
            raise ValueError((index, name))
        area = dict(id=key, province=p, name=name, ne=tidy(ne), counts=counts, row=index)
        if index != 8:
            if code == 0:
                district = area
                area["parent"] = f"p{p}"
            else:
                area.update(parent=district["id"], wards=[])
        areas.append(area)

    districts = [a for a in areas if "institutional" in a]
    local = [a for a in areas if "wards" in a]
    owners = {a["id"]: a for a in districts}
    cursor = iter(local)
    for index, (_, dist, name, ward, *values) in table(wards, 8):
        if index < 7:
            continue
        if dist:
            current = tidy(dist)
        # A second heading separates the Kanchanpur total from its ten wards.
        # Keep both labels and require all four column sums to agree.
        if p == 7 and index == 960 and name == "Mahakali Municipality" and place["id"] == "kanchanpur-5":
            place["wardLabel"] = name
            continue
        if name:
            place = next(cursor)
            if tidy(name) != place["name"] or current != owners[place["parent"]]["name"]:
                raise ValueError((current, name, place))
        if ward is None:
            continue
        if str(ward).lower() == "all wards":
            verify(place, [numbers(values)])
            place["allWardsRow"] = index
        else:
            if ward == 1:
                place["wardRow"] = index
            if ward != len(place["wards"]) + 1 or index != place["wardRow"] + ward - 1:
                raise ValueError((p, index, ward))
            place["wards"].append(numbers(values))
    for area in local:
        verify(area, area["wards"])
    for area in districts:
        verify(area, [area["institutional"]] + [a["counts"] for a in local if a["parent"] == area["id"]])
    verify(areas[0], [a["counts"] for a in districts])
    return areas


def build(folder):
    html = retrieve(folder, "nso-np", "np").read_text(encoding="utf-8")
    payload = re.search(r'<script id="__NEXT_DATA__".*?>(.*?)</script>', html, re.S)[1]
    store = json.loads(payload)["props"]["pageProps"]["_nextI18Next"]["initialI18nStore"]
    translations = {tidy(k): v for k, v in store["np"]["common"].items()}
    areas = [row for i in range(1, 8) for row in province(folder, translations, i)]
    verify(dict(name="Nepal", counts=[6666937, 29164578, 14253551, 14911027]),
           [r["counts"] for r in areas if "parent" not in r])
    sizes = (len(set(a["id"] for a in areas)), sum("institutional" in a for a in areas),
             sum("wards" in a for a in areas), sum(len(a.get("wards", [])) for a in areas))
    if sizes != (837, 77, 753, 6743):
        raise ValueError(sizes)
    return "[\n" + ",\n".join(json.dumps(a, ensure_ascii=False, separators=(",", ":"))
                             for a in areas) + "\n]\n"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path, help="Use an empty directory for a fresh comparison")
    parser.add_argument("--write", action="store_true")
    args = parser.parse_args()
    args.cache.mkdir(exist_ok=True, parents=True)
    result = build(args.cache)
    output = Path("data/areas.json")
    if args.write:
        output.write_text(result, encoding="utf-8")
    elif result != output.read_text(encoding="utf-8"):
        raise SystemExit("Census extract differs. Review the source files before updating.")
    print("Verified province, district, municipality and ward totals for the 2021 census.")
