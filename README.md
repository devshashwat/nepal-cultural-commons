# Nepal Archive

An open, searchable anthropology collection for Nepal. This branch contains the complete static site for GitHub Pages. The [main branch](https://github.com/devshashwat/nepal-cultural-commons/tree/main) hosts the separate Nepal Cultural Commons application and its original data.

Explore 26 community profiles, 25 language and script guides, music and dance, festivals, food, crafts, places and 70 scholarly citations. Search English or Nepali names, listen to five music recordings and two place names, and follow 28 locations on an interactive map. The About page includes media credits and a JSON download. Saved entries stay in local browser storage.

The collection is selective and independent. Profiles and spellings still need community and specialist review. Entries present examples from particular places and sources. Avoid inferring an individual’s ethnicity from a place, language, instrument or image.

## Run and publish

Serve the branch root with `python3 -m http.server 3000` and open [localhost](http://localhost:3000/). All interface assets, data and media are local. No API key, build step, trackers or backend are needed. A web server is necessary for JavaScript modules and JSON.

GitHub Pages can serve this branch directly. Under Settings → Pages select **Deploy from a branch**, **gh-pages**, **/ (root)**. Keep the empty `.nojekyll` file. All local URLs are relative, and hash links such as `#entry/Q6726202` work under a project subdirectory.

Run `node check.mjs` with Node 22 or newer to validate the data and local files. For browser testing try both a phone and desktop width. Search for मादल, save an entry and reload, play audio, follow a related entry, select a map marker and open a DOI.

## Contribute

1. Use this branch for site contributions. Add original, carefully sourced writing to [communities](data/communities.json), [languages](data/languages.json), [music](data/music.json) or [other guides](data/guides.json). Provide a stable source, local terminology, context and search tags. Preserve the names people use for themselves and acknowledge variation.
2. [catalog.js](catalog.js) joins profiles to Wikidata by topic and title, assigns images and sound, and prepares the search index. Keep existing identifiers stable. [app.js](app.js) handles navigation and playback. [atlas.js](atlas.js) handles mapping.
3. For media, record the original title, creator, license, links, changes and relevant cultural permissions. Include only cleared material. Run the checks and submit a pull request targeting `gh-pages`.

For a factual correction or withdrawal, [open an issue](https://github.com/devshashwat/nepal-cultural-commons/issues/new) identifying only the public entry, without sensitive details. Ask for material to be withheld when rights or consent are uncertain. Check new releases against outstanding requests.

[Apache 2.0 software license](LICENSE) · [Catalogue, media and third-party notices](NOTICE.md)
