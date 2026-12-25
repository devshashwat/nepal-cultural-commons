"""Regenerate the word-to-scan index with Python 3 and PyMuPDF.

Run from the archive root. No network requests and no OCR text served to readers.
A posting is the zero-based scan number across the local editions in order.
"""
from collections import defaultdict
from pathlib import Path
import json
import re
import pymupdf
import unicodedata

books = json.loads(Path("data/books.json").read_text())
postings = defaultdict(list)
editions = []
offset = 0
readable = 0
# Frequent function words are a poor basis for OCR matches.
stop = set("the that these those and are but des she was him his her its this were has from other avec les dans une sur qui pour est aux you have which their they there than also after been when some will had would all not only under for out may into such more being over can our two between".split())

for book in books:
    scan = book.get("scan")
    if not scan or not scan["url"].startswith("library/"):
        continue
    path = Path(scan["url"])
    assert path.resolve().parent == Path('library').resolve() and path.suffix == '.pdf'
    with pymupdf.open(path) as pdf:
        assert pdf.page_count == scan["pages"], path
        pages = [p.get_text() for p in pdf]
    count = 0
    for i, page in enumerate(pages):
        page = re.sub(r"(?<=\w)- *\n *(?=\w)", "", page)
        text = unicodedata.normalize("NFKD", page.lower()).encode("ascii", "ignore").decode()
        words = set(re.findall(r"\b[a-z]{3,35}\b", text)) - stop
        for word in words:
            postings[word].append(offset + i)
        if words:
            count += 1
    print(book["id"], count, "of", len(pages), flush=True)
    readable += count
    editions.append([book["id"], offset, len(pages)])
    offset += len(pages)

# Keep rare names, but drop singletons shorter than five letters (often noise).
data = dict(editions=editions, readable=readable,
            postings={k:v for k,v in sorted(postings.items()) if len(k)>=5 or len(v)>1})
data['readable'] = len({n for ids in data['postings'].values() for n in ids})
for letter in "abcdefghijklmnopqrstuvwxyz":
    shard = {**data, 'postings': {k:v for k,v in data['postings'].items() if k.startswith(letter)}}
    Path('data/scan-words-'+letter+'.json').write_text(json.dumps(shard, separators=(',', ':')) + '\n')
print(len(data['postings']), 'words on', data['readable'], 'of', offset, 'scans')
