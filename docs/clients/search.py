"""Run with Python 3.11+. No packages or credentials required."""

import json
import os
import sys
from urllib.parse import urlencode
from urllib.request import urlopen


def records(query):
    host = os.environ.get("NCC_URL", "http://127.0.0.1:8000").rstrip("/")
    path = "/api/search/?" + urlencode({"q": query, "page_size": 20})
    while path:
        with urlopen(host + path, timeout=10) as response:
            page = json.load(response)
        yield from page["results"]
        path = page["next"]


if __name__ == "__main__":
    for item in records(sys.argv[1] if len(sys.argv) > 1 else "नेपाल"):
        print(item["id"], item["name"], item["license"], item["url"], sep=" • ")
