# Pronunciation recordings

Two short Nepali speech samples accompany place records. The [audio manifest](../data/audio.json) preserves the creator's source titles, original URLs, rights, transcript, format and SHA-256 digest for each file.

| Transcript | Original and creator | Source date | Duration | Local recording |
| --- | --- | --- | --- | --- |
| लुम्बिनी | [Ne-Lumbini.oga](https://commons.wikimedia.org/wiki/File:Ne-Lumbini.oga) by Krish Dulal, Wikimedia Commons | 30 January 2014 | 1.229 s | [Lumbini](../data/media/ne-lumbini.ogg) |
| चाँगुनारायण | [Ne-Changu Narayan.oga](https://commons.wikimedia.org/wiki/File:Ne-Changu_Narayan.oga) by Krish Dulal, Wikimedia Commons | 21 January 2014 | 1.451 s | [Changu Narayan](../data/media/ne-changu-narayan.ogg) |

## Permission and context

On each file page the creator identifies the recording as their own work and explicitly licenses it under [Creative Commons Attribution-ShareAlike 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). Retain the original title, creator credit, source and license links. Disclose changes and release adaptations under a compatible ShareAlike license. The software license does not apply to these recordings.

Each clip contains one pronunciation of a place name. Speakers may pronounce the name differently. The spelling shown in the player provides the text alternative. These samples convey no ceremonial information and include no music or interviews. No community endorsement is implied. The recordings are existing public contributions to Wikimedia Commons. Newly submitted recordings require a separate rights and consent review.

## Checks

Both recordings were decoded, listened to, and checked against the source descriptions. Each has one stereo Vorbis stream with only an encoder tag. The project retains the original bytes, changing the file extension from `.oga` to `.ogg` for serving as `audio/ogg`. The manifest records each sample rate and duration. Where a browser lacks Vorbis support, the transcript and original file page remain available.

To check file integrity from the repository root, run

```sh
python - <<'PY'
from hashlib import sha256
import json
from pathlib import Path

items = json.loads(Path("data/audio.json").read_text(encoding="utf-8"))
entities = json.loads(Path("data/records.json").read_text(encoding="utf-8"))
for item in items:
    file = Path("data") / item["file"].lstrip("/")
    data = file.read_bytes()
    assert data[:4] == b"OggS" and b"vorbis" in data
    assert sha256(data).hexdigest() == item["sha256"] == item["original_sha256"]
    assert item["entity"] in {e["id"] for e in entities}
    assert item["transcript"] in item["title_ne"]
print(f"{len(items)} audio files match the manifest.")
PY
```

If FFmpeg is installed, decode the recordings without writing output.

```sh
for recording in data/media/*.ogg; do
  ffmpeg -xerror -v error -i "$recording" -f null - || exit 1
done
```
