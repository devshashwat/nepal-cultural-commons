# Rights and attribution

The [Apache 2.0 license](LICENSE) covers the project’s original software. Data, media, maps and third-party code have separate terms. Follow the rights statement for each component, including when redistributing a copy of the repository.

## Catalogue metadata

| Material | Terms and provenance |
| --- | --- |
| [Wikidata records](data/records.json) and [test excerpts](ingestion/test_items.json) | Structured data from Wikidata contributors under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). See [Wikidata licensing](https://www.wikidata.org/wiki/Wikidata:Licensing). The records link to source revisions. |
| Project-authored original catalogue metadata and approved community text | Released under CC0 1.0 to the extent contributors can waive their rights. This covers approved descriptions, names and statements submitted under the open contribution terms. |
| [Source directory](data/sources.json) | Project-authored directory metadata is CC0 1.0. Each entry’s license field describes the external resource. Check individual works and terms before reuse. |
| External evidence | A citation or link gives no right to copy a paper, webpage, performance, photograph or recording. See [source assessments](DATA_SOURCES.md). |

The [export API](docs/API.md) selects published, public CC0 records with evidence URLs and no Traditional Knowledge label. Downloads exclude media files. Claims and outgoing relationships carry the parent record’s metadata terms. The public browsing API includes items with other terms. Always check the item’s license.

CC0 does not require attribution. For research, retain the identifier, original source revision, contributor and community credits, date, scope and uncertainty. Cite the exported version or retrieval date and describe transformations. For example, the bundled Kathmandu record uses Wikidata contributors, item Q3037, revision 2583256091, CC0 1.0. Consult the [import report](data/ingest-report.json) for the full release.

## Images

The [media register](docs/MEDIA.md#images) lists the source titles, credits, notices, reviewed Commons revisions and changes for all 14 images. Seven use [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), five use [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), one uses [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) and one carries a [CC0 1.0 dedication](https://creativecommons.org/publicdomain/zero/1.0/).

Nepal Cultural Commons converted the images to WebP and removed embedded metadata. It resized ten images and cropped one. The [image manifest](data/media.json) records the original and local file checksums. Its `changes` field includes resizing and earlier edits.

When redistributing a credited work, retain its source title, supplied credit, copyright notices, source and license links, and change history. Indicate your own modifications. The project releases its adaptations of CC BY-SA images under the corresponding license and version listed for each work. Follow those ShareAlike terms when distributing further adaptations.

A newly contributed photograph, if approved, is published as a resized JPEG under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) with the agreed public credit. A privately held original, consent document or unpublished proposal is outside public distribution.

## Audio

Krish Dulal released both [Nepali place-name recordings](docs/AUDIO.md) under [CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). The bundled copies retain the original audio bytes. Only the filename extension changed from `.oga` to `.ogg`. Preserve the [recording credits, source links and terms](docs/MEDIA.md#recordings) with redistributed copies. The [audio manifest](data/audio.json) includes transcripts and checksums.

## Atlas and interface assets

- Administrative boundaries derive from [Nepal COD-AB v01](https://data.humdata.org/api/3/action/package_show?id=cod-ab-npl), Survey Department of Nepal and UN Resident Coordinator’s Office in Nepal, via OCHA HDX, [CC BY 3.0 IGO](https://creativecommons.org/licenses/by/3.0/igo/). Nepal Cultural Commons selected attributes, simplified polygons, reduced precision and added local labels. The project is responsible for these changes. No endorsement is implied.
- Relief and rivers derive from [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/), public domain. See [atlas provenance](docs/ATLAS.md) for processing and the distinction between administrative areas and cultural associations.
- Preserve bundled notices for [Leaflet](public/map/Leaflet-LICENSE.txt) (BSD-2-Clause), [Leaflet.markercluster](public/map/MarkerCluster-LICENSE.txt) (MIT), and [Lucide and Feather icons](public/lucide-LICENSE.txt) (ISC and MIT).
- [DM Sans](public/fonts/dm-sans-LICENSE.txt), [Newsreader](public/fonts/newsreader-LICENSE.txt), [Noto Sans Devanagari](public/fonts/noto-sans-devanagari-LICENSE.txt) and [Noto Serif Devanagari](public/fonts/noto-serif-devanagari-LICENSE.txt) use the SIL Open Font License 1.1.

## Consent and withdrawal

Copyright permission alone cannot settle privacy, performer rights, cultural authority or community protocols. A Traditional Knowledge label communicates community expectations. It grants no copyright license. Follow the [consent and withdrawal guide](DATA_ETHICS.md). If clearance is uncertain, withhold the material and consult its custodians. When asked to withdraw a work, refresh downstream copies and stop distributing it where possible. A takedown cannot recall existing copies.
