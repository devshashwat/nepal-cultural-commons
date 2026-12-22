# Attribution and reuse

Original software in this branch is available under [Apache 2.0](LICENSE). Original descriptive text and catalogue metadata are dedicated to the public domain under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) to the extent rights can be waived.

## Catalogue

- The [Nepal Cultural Commons snapshot](https://github.com/devshashwat/nepal-cultural-commons/tree/27a03043ab755e48ff20169f6dde1a716baef277) provides [Wikidata facts](data/records.json) from Wikidata contributors and the [source directory](data/sources.json), CC0. The original extract retains the source revisions and some general vocabulary for provenance. The public index omits generic instrument classes and a regional publication.
- The contributors to this edition supplied the additional editorial guides. Each entry identifies its references. Descriptions are editorial summaries and have yet to receive community review.
- [Research citations](data/research.json) are selected from [Crossref](https://api.crossref.org/journals/1994-2672/works), ISSN 1994-2672. These are bibliographic facts. Authors and publishers retain the rights to the articles. Follow the DOI and check each publication for its own terms.
- A reference to a source grants no rights to copy or distribute its contents. The site does not claim ownership of community knowledge, designs, music, or tradition.

## Reading room

The [book catalogue](data/books.json) links to editions from multiple institutions. Free access at a host site does not grant permission to republish a work. Check the rights on each edition. The digital bindings are new designs, with decorative details selected from historic plates across the collection. They are independent of the publishers’ original covers.

The [three reader texts](data/text) and [24 illustrations](assets/plates) derive from editions in the public domain in the United States. Check your local law before reuse. The site reflows paragraphs and tables, reorganizes sections, normalizes typography and omits original pagination and distribution wrappers. Consult the source editions for scholarly citation. Historical language and interpretations reflect their authors’ perspectives, including colonial biases.

- [An Account of the Kingdom of Nepal](https://www.gutenberg.org/ebooks/30364), Francis Buchanan Hamilton, 1819. Transcribed by Les Bowler. Includes `temple.jpg`, `p41a.jpg`, `p41b.jpg`, `p201.jpg`, `p213.jpg`, `p226.jpg`, `p263.jpg`, `viewwest.jpg` and `view1.jpg` through `view5.jpg`.
- [A Journey to Katmandu](https://www.gutenberg.org/ebooks/16226), Laurence Oliphant, 1852. Transcribed by Les Bowler. Includes `maps.jpg`.
- [Reis in Nepâl](https://www.gutenberg.org/ebooks/16102), Dutch adaptation of Gustave Le Bon, 1887. Produced by Jeroen Hellingman and the Distributed Proofreaders Team. Includes ten plates named `p1887-*.jpg`.

## Museum collections and chronology

The [artifact records](data/artifacts.json) include accession numbers and links for 40 objects from [The Cleveland Museum of Art](https://www.clevelandart.org/open-access) and 24 from [The Metropolitan Museum of Art](https://www.metmuseum.org/hubs/open-access). The 65 open-access images are CC0. They were resized and converted to WebP with metadata removed. Retain the museum and collection credits stored with each image. Dates are as catalogued. Numeric sort years may approximate the midpoint of a range.

The [timeline](data/history.json) includes the sources used for each account. Some events use later photographs of the place or participants. For example, the portrait of Edmund Hillary and Tenzing Norgay dates to around 1971, years after their 1953 ascent.

## Homepage and previews

All photographs and historical illustrations on the current site come from credited collection material. The layout uses responsive crops and shading behind text. The interface symbols and digital bindings are graphic design elements.

| Placement | Image | Credit and terms |
| --- | --- | --- |
| Homepage panorama | [Boudhanath Panorama 2016](https://commons.wikimedia.org/wiki/File:Boudhanath_Panorama_2016.jpg) | Bijay Chaurasia Photography, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Books | [Seven leaves of the Gandavyuha Sutra](https://www.clevelandart.org/art/1955.49) | The Cleveland Museum of Art, Purchase from the J. H. Wade Fund, 1955.49, CC0 |
| Artifacts | [Bhairava](https://www.metmuseum.org/art/collection/search/78187) | The Metropolitan Museum of Art, Zimmerman Family Collection, Gift of the Zimmerman Family, 2012, CC0 |
| History | [Reis in Nepâl](https://www.gutenberg.org/ebooks/16102), page 37 | 1887 engraving, tinted by the layout, public domain in the United States |
| Living culture | [Tharu Mahila.jpg](https://commons.wikimedia.org/wiki/File:Tharu_Mahila.jpg) | Punya at ne.wikipedia, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| Sound library | [Nepali sarangi](https://commons.wikimedia.org/wiki/File:Nepali_sarangi.jpg) | Bishwo Ghimire, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |

The smaller WebP files in [assets/thumbs](assets/thumbs) are resized copies of the identically named photographs in the museum and image manifests. Each preview inherits the source image’s credit and license. See [the resize script](tools/thumbnails.mjs).

## Images and sound

The following manifests contain individual Wikimedia Commons source links, titles, attribution, license links and modification notes. Preserve these notices and indicate further changes when redistributing. Adaptations of CC BY-SA works remain under the original work’s specific ShareAlike license. A license does not establish community endorsement, performer consent for other uses, or clearance of personality rights.

- [Nine additional historical images](data/history-images.json) from Wikimedia Commons include public domain, CC BY-SA 3.0 and CC BY-SA 4.0 works. Their individual notices include changes and attribution.
- [21 documentary photographs](data/photos.json) resized where needed, converted to WebP and stripped of metadata.
- [14 additional images](data/media.json) and [two spoken place names](data/pronunciations.json) from the Nepal Cultural Commons snapshot. Its [full source and change history](https://github.com/devshashwat/nepal-cultural-commons/blob/27a03043ab755e48ff20169f6dde1a716baef277/docs/MEDIA.md) applies here. Local paths in these two manifests start at the data directory. The Janki Mandir photo also credits [Abhishek Dutta](https://abhishekdutta.org).
- [Five music recordings](data/audio.json) with MP3 conversion and edits described in the manifest. The Sunuwar track’s recording location and performers are unknown.
- The two JPEG stills at 00:06 from Krish Dulal’s [Cultural Program in Lalitpur](https://commons.wikimedia.org/wiki/File:Cultural_Program_in_Lalitpur.ogv) and [Khaijadi Bhajan](https://commons.wikimedia.org/wiki/File:Khaijadi_Bhajan.ogv) are [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).

## Map and interface

- Administrative outlines in [geography.json](data/geography.json) come from the Survey Department of Nepal and UN Resident Coordinator’s Office in Nepal, [Nepal COD-AB v01 via OCHA HDX](https://data.humdata.org/dataset/cod-ab-npl), [CC BY 3.0 IGO](https://creativecommons.org/licenses/by/3.0/igo/). Nepal Cultural Commons selected attributes, simplified polygons, reduced precision and added labels. No endorsement is implied. Rivers and shaded relief derive from [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/), public domain.
- [Leaflet](assets/map/Leaflet-LICENSE.txt), [Leaflet.markercluster](assets/map/MarkerCluster-LICENSE.txt), [Lucide and Feather icons](assets/lucide-LICENSE.txt) include separate notices. The GitHub mark identifies the source repository and belongs to GitHub.
- [Newsreader](assets/fonts/newsreader-LICENSE.txt), [DM Sans](assets/fonts/dm-sans-LICENSE.txt), [Noto Sans Devanagari](assets/fonts/noto-sans-devanagari-LICENSE.txt) and [Noto Serif Devanagari](assets/fonts/noto-serif-devanagari-LICENSE.txt) use the SIL Open Font License 1.1.
