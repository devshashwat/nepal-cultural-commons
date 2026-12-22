# Nepal Archive

[Nepal Archive](https://devshashwat.github.io/nepal-cultural-commons/) is an open, searchable collection of Nepal’s anthropology and history. This branch contains the complete static site for GitHub Pages. The [main branch](https://github.com/devshashwat/nepal-cultural-commons/tree/main) hosts the separate Nepal Cultural Commons application and its original data.

Browse 363 records, search in English or Nepali, save entries, copy citations, and download the catalogue from [About](https://devshashwat.github.io/nepal-cultural-commons/#about). Bookmarks and reading progress stay in local browser storage. The mobile layout has quick links to the main collections, a two-column gallery and full-screen reading and magnification. Pinch and drag to inspect an image, or use the zoom buttons. Browser Back dismisses the topmost view. When returning from Saved, the collection restores the previous search, filters, layout, number of loaded results and scroll position.

The home photograph is Bijay Chaurasia Photography’s 2016 panorama of Boudhanath. [Image credits and licenses](NOTICE.md#homepage-and-previews) cover the banner, collection tiles and previews.

| Collection | What to explore |
| --- | --- |
| [Books](https://devshashwat.github.io/nepal-cultural-commons/#books) | 45 works from 1819 to 2022. Read three illustrated historical texts here with passage search and adjustable type. Other records link to their hosts, including two that offer selected chapters. |
| [Artifacts](https://devshashwat.github.io/nepal-cultural-commons/#artifacts) | 64 museum records from Cleveland and The Met. Examine 65 photographs at full screen, search materials and accession numbers, and follow links to collection records. |
| [History](https://devshashwat.github.io/nepal-cultural-commons/#history) | 46 sourced accounts spanning the sixth century BCE to 2018. Select a period or step through events in order. |
| [Living culture](https://devshashwat.github.io/nepal-cultural-commons/#culture) | 26 community profiles, 25 language and script guides, music and dance, festivals, food, crafts and places. Listen to five music recordings and two spoken place names or explore [the map](https://devshashwat.github.io/nepal-cultural-commons/#atlas). |
| [Research](https://devshashwat.github.io/nepal-cultural-commons/#research) | 70 scholarly citations with DOI links. |

The collection is selective and independent. Profiles and spellings still need community and specialist review. Entries present examples from particular places and sources. Avoid inferring an individual’s ethnicity from a place, language, instrument or image.

## Run and publish

Serve the branch root with `python3 -m http.server 3000` and open [localhost](http://localhost:3000/). All interface assets, data and media are local. No API key, build step, trackers or backend are needed. A web server is necessary for JavaScript modules and JSON.

GitHub Pages can serve this branch directly. Under Settings → Pages select **Deploy from a branch**, **gh-pages**, **/ (root)**. Keep the empty `.nojekyll` file. All local URLs are relative, and hash links such as `#entry/Q6726202` work under a project subdirectory.

Run `node check.mjs` with Node 22 or newer to validate the data and local files. For browser testing try both a phone and desktop width. Open a book and find a passage, enlarge an artifact, follow the timeline, search for मादल, save an entry and reload, play audio, follow a related entry, select a map marker and open a DOI.

## Contribute

1. Use this branch for site contributions. Add original, carefully sourced writing to [books](data/books.json), [artifacts](data/artifacts.json), [history](data/history.json), [communities](data/communities.json), [languages](data/languages.json), [music](data/music.json) or [other guides](data/guides.json). Provide a stable source, local terminology, context and search tags. Preserve the names people use for themselves and acknowledge variation.
2. [catalog.js](catalog.js) joins profiles to Wikidata by topic and title, assigns images and sound, and prepares the search index. Keep existing identifiers stable. [app.js](app.js) handles navigation and playback. [viewer.js](viewer.js) handles image zoom and the book reader. [atlas.js](atlas.js) handles mapping.
3. Keep museum and event dates in the original precision in `date`. Use the approximate numeric `year` for ordering. For media, record the original title, creator, license, links, changes and relevant cultural permissions. Include only cleared, documented photography or archival material. Omit AI-generated imagery.
4. Run `node tools/thumbnails.mjs` with ImageMagick to resize previews after adding WebP photographs. Run the checks and submit a pull request targeting `gh-pages`.

For a factual correction or withdrawal, [open an issue](https://github.com/devshashwat/nepal-cultural-commons/issues/new) identifying only the public entry, without sensitive details. Ask for material to be withheld when rights or consent are uncertain. Check new releases against outstanding requests.

[Apache 2.0 software license](LICENSE) · [Catalogue, media and third-party notices](NOTICE.md)
