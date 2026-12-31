"""Compare the public CKAN index or rebuild a reviewed metadata snapshot."""
import argparse
import json
import re
import subprocess
from pathlib import Path

API = "https://api.opendatanepal.com/api/3/action/package_search"
FIELDS = "name,title,metadata_modified,license_id,organization,tags"
LICENSES = {"cc-by", "cc-by-sa", "cc-zero", "odc-by", "other-pd"}


def download():
    start = 0
    while True:
        url = f"{API}?rows=1000&start={start}&sort=name%20asc&fl={FIELDS}"
        page = json.loads(subprocess.check_output(["curl", "-fsS", "--max-time", "60", url]))
        if not page["success"] or not page["result"]["results"]:
            raise ValueError("Invalid or incomplete CKAN response")
        rows = page["result"]["results"]
        yield from rows
        start += len(rows)
        if start >= page["result"]["count"]:
            break


def extract(records):
    catalogue = {}
    for r in records:
        if r.get("license_id") not in LICENSES:
            continue
        name = r["name"]
        if not re.fullmatch("[a-z0-9_-]+", name) or name in catalogue:
            raise ValueError(f"Invalid or repeated package {name}")
        catalogue[name] = dict(id=name, title=r["title"].strip(), organization=r.get("organization", ""),
                               tags=r.get("tags", []), license=r["license_id"],
                               modified=r["metadata_modified"][:10])
    return dict(sorted(catalogue.items()))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true")
    parser.add_argument("--input", type=Path, help="Local package_search response for reproducibility")
    args = parser.parse_args()
    result = extract(json.loads(args.input.read_text())["result"]["results"] if args.input else download())
    path = Path("data/open-data.json")
    old = {r["id"]: r for r in json.loads(path.read_text())} if path.exists() else {}
    if not result:
        raise SystemExit("Refusing empty index.")
    if args.write:
        path.write_text("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":"))
                                              for r in result.values()) + "\n]\n")
    elif old != result:
        for key in sorted(set(old) | set(result)):
            if old.get(key) != result.get(key):
                print("Added" if key not in old else "Removed" if key not in result else "Changed", key)
        raise SystemExit("Review differences before rebuilding the Open Data Nepal index.")
    print(f"Open Data Nepal: {len(result)} packages with eligible licence labels.")
