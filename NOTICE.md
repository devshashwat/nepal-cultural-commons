# Attribution and reuse

Original software in this branch is available under [Apache 2.0](LICENSE). Original descriptive text and original catalogue metadata are dedicated to the public domain under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) to the extent rights can be waived.

## Source guide, local census and open datasets

- [The Nepal guide](data/guide.json) contains editorial summaries and short descriptive labels with the publisher, URL and review date. Source pages, government notices, logos, forms, reports, datasets and third-party media retain their original terms. A link implies no endorsement.
- [Local census counts](data/areas.json) come from the Government of Nepal, National Statistics Office, [National Population and Housing Census 2021](https://censusresults.nsonepal.gov.np/). See [the extraction notes](RESEARCH.md#what-the-census-supports) and the precise table links in each entry. These are selected facts. The original workbooks and maps are hosted by the office.
- The [Open Data Nepal index](data/open-data.json) contains selected bibliographic metadata from the [CKAN catalogue](https://api.opendatanepal.com/api/3/action/package_search). The original package address is https://opendatanepal.com/dataset/ followed by its `id`. Each listing credits the catalogue, carries the original organisation slug where available and preserves the package licence identifier. CC BY, CC BY-SA, CC0, ODC BY and other public-domain labels are publisher declarations. Respect the stated attribution and share-alike obligations and check each file's terms. Third-party material is excluded from the archive's CC0 dedication. The [additional reading notes](data/dataset-notes.json) are editorial summaries.

## Linked collections

- [Cast in Nepal](https://github.com/rishav-dahal/cast-in-Nepal/tree/8e48be46092e693c24cf29508af8d20dfc010c92), maintained by Rishav Dahal. See the [source, attribution and MIT notice](data/lineages-LICENSE.txt) for the name index. Spelling variants and reported associations have no authority to determine an individual’s identity.
- [Nepal Heritage Catalogue](https://prazg.github.io/Nepal_Heritage_Catalogue/) by prazg, [object export](https://prazg.github.io/Nepal_Heritage_Catalogue/data/all_objects.json) and [curated references](https://prazg.github.io/Nepal_Heritage_Catalogue/data/curated.json), 24 December 2026 snapshot. The object selection uses metadata marked CC0 by the source. For return reports and archival guides follow the individual references. Return dates can differ from the dates that objects reached their original sites.
- The [689 thumbnails](assets/heritage) retain the catalogue’s original preview files. They comprise 459 Cleveland Museum of Art, 165 Metropolitan Museum of Art, 9 Smithsonian National Museum of Asian Art and 8 Minneapolis Institute of Art images designated open access (CC0), plus 48 public-domain Rijksmuseum images. The [index](data/index-heritage.json) records each institution, rights label and link. The original institution pages may contain additional material under different terms. Historical titles and group labels can reflect the language and assumptions of the collector.
- [Digital Himalaya](https://www.digitalhimalaya.com/), founded by Alan Macfarlane and Mark Turin, and [Archive Nepal](https://www.archivenepal.org/digitalhimalaya), its steward since 2024. The linked indexes use bibliographic facts, editorial notes and links. The project website identifies [CC BY-NC-ND 3.0](https://creativecommons.org/licenses/by-nc-nd/3.0/). Check authors’ and depositors’ rights before using individual works.
- [Museum holdings](data/holdings.json) add selected factual fields from the Nepal Heritage Catalogue object export linked above. The institution, accession number, associated names, acquisition notes and other credits follow the source where present. Check the original record for updates.
- The [issue index](data/issue-contents.json) transcribes bibliographic details from Digital Himalaya, Archive Nepal and tables of contents in scans. Each issue includes its own source. Newspaper and magazine headings may be incomplete or combined by the source. Rights to the underlying publications remain with the original authors and publishers.
- The new articles on [fieldwork](data/features-field.json), [culture and names](data/features-culture.json), [museum objects](data/features-art.json) and [geography and census data](data/features-nepal.json) have numbered citations. Sources include original journals and scans, museum catalogues and Nepal’s census reports. Rights to cited works do not transfer to the archive.

## Catalogue

- The [Nepal Cultural Commons snapshot](https://github.com/devshashwat/nepal-cultural-commons/tree/27a03043ab755e48ff20169f6dde1a716baef277) provides [Wikidata facts](data/records.json) from Wikidata contributors and the [source directory](data/sources.json), CC0. The original extract retains the source revisions and some general vocabulary for provenance. The public index omits generic instrument classes and a regional publication.
- The contributors to this edition supplied the additional editorial guides. Each entry identifies its references. Descriptions are editorial summaries and have yet to receive community review.
- [Research citations](data/research.json) are selected from [Crossref](https://api.crossref.org/journals/1994-2672/works), ISSN 1994-2672. These are bibliographic facts. Authors and publishers retain the rights to the articles. Follow the DOI and check each publication for its own terms.
- Twelve Dhaulagiri Journal of Sociology and Anthropology records carried 1970 as a placeholder. Their publication years follow the article citation dates and issues on Nepal Journals Online. Six papers belong to [volume 1 (2005)](https://www.nepjol.info/index.php/DSAJ/issue/view/34), four to [volume 2 (2008)](https://www.nepjol.info/index.php/DSAJ/issue/view/108) and two to [volume 4 (2010)](https://www.nepjol.info/index.php/DSAJ/issue/view/310).
- A reference to a source grants no rights to copy or distribute its contents. The site does not claim ownership of community knowledge, designs, music, or tradition.

## Reading room

The [book catalogue](data/books.json) records authors, editions, access methods and sources. Its CC0 dedication covers original catalogue contributions only. The books, artwork, scans and publisher editions have their own terms. Free online access alone gives no permission to republish them. Check the relevant edition and the law in your country before reuse.

### Covers and source editions

The [shelf images](assets/covers) identify the editions in the catalogue. Each book’s `cover` identifies the source and image type, with a page number where available. They include 112 covers, eight publisher cover images, 25 title pages, 11 library bindings and one opening illustration. Some bindings come from another copy of the same work. The archive resized the images, cropped some page margins and converted previews to WebP. Artists, photographers, authors and publishers retain applicable rights. The [individual link previews](assets/share/books) pair those images with bibliographic details.

The reader requests 110 PDFs directly from Digital Himalaya’s collection storage and Zenodo. It also displays three [University of California Press web editions](https://publishing.cdlib.org/). Consult the linked sources for permissions, including any restrictions in the printed edition. The Mother Tongue Pipal Pustak titles follow [Digital Himalaya’s English catalogue](https://www.digitalhimalaya.com/collections/journals/mtpp/). The scans retain the original languages. The separate [Regmi Research Series guide](data/regmi.json) links to Digital Himalaya scans for private study. Later volumes restrict public sale, distribution and display.

### Community reading pages

Five single-page PDFs under `library/excerpt-*` are extracts from the following [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) editions. Only the cited text pages are included. Page content is unchanged. The archive removed links and annotations and added attribution metadata.

- © 2026 Anna Stirr, Mason Brown, Hikmat Khadka and Lochan Rijal, acting as trustees for members of the Jyamrung and Sankhu Sohraghar communities. Anna Stirr, Mason Brown, Hikmat Khadka and Lochan Rijal (eds), [Music and Dances from Central Nepal: The Works of Subi Shah. Volume I](https://doi.org/10.11647/OBP.0246). Cambridge, UK, Open Book Publishers, 2026. Pages 12, 76 and 299. The text license does not cover all illustrations.
- Janak Rai and Uddhav Sigdel, [Religions in Nepal](https://zenodo.org/records/15734539), National Statistics Office, Nepal, 2025, page 74.
- Mayanath Ghimire, [Effect of Disaster on 3–5 Years Tharu Children’s Nutrition Status in West Terai Area of Nepal](https://zenodo.org/records/14859825), 2025, page 70.

### Full PDFs included in this repository

The [library directory](library) contains 35 full PDFs. The accompanying catalogue links to the sources and records reuse terms under `rights` and, where available, `licenseUrl`. The following credits apply to the supplied editions.

- **25 historical volumes** from the Internet Archive are in the public domain in the United States. The Wellcome Library marks both volumes of *Sketches from Nipal* with the [Public Domain Mark](https://creativecommons.org/publicdomain/mark/1.0/). The Google Books scans of Lévi’s first two volumes and both Thomas Smith volumes retain the digitizer’s requests for attribution and noncommercial use.
- Mark Turin, [*Linguistic Diversity and the Preservation of Endangered Languages*](https://zenodo.org/records/3940851), Kathmandu, © 2007 International Centre for Integrated Mountain Development (ICIMOD). Reproduced here for educational use with acknowledgement. The copyright page permits educational or non-profit reproduction with credit and requires prior written permission from ICIMOD for resale or other commercial use.
- Selma K. Sonntag and Mark Turin, editors, [*The Politics of Language Contact in the Himalaya*](https://doi.org/10.11647/OBP.0169), Open Book Publishers, Cambridge, UK, 2019. © The editors and individual chapter authors, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Cover by Anna Gatti after Edward Lear’s *Kinchinjunga* (1877), Yale Center for British Art, public domain.
- Birgit Jänen, [*Ditransitives in Puma*](https://zenodo.org/records/245525), Universität Leipzig, 2009. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) as recorded by Zenodo.

The seven World Bank publications below use [CC BY 3.0 IGO](https://creativecommons.org/licenses/by/3.0/igo/). © World Bank. Check each publication for separate third-party credits and permissions. Inclusion implies no endorsement.

| World Bank publication | Author or institution | Year |
| --- | --- | --- |
| [Gender and Public Transport: Kathmandu, Nepal](https://hdl.handle.net/10986/17872) | World Bank | 2013 |
| [The Political Economy of Social Accountability in Nepal](https://hdl.handle.net/10986/17661) | Seira Tamang, Carmen Malena | 2011 |
| [Risk and Vulnerability in Nepal: Findings from the Household Risk and Vulnerability Survey](https://hdl.handle.net/10986/33365) | Thomas Walker, Yasuhiro Kawasoe, Jui Shrestha | 2019 |
| [Youth Labor Migration in Nepal](https://hdl.handle.net/10986/29682) | Laurent Bossavie, Anastasiya Denisova | 2018 |
| [Poverty, Social Divisions, and Conflict in Nepal](https://hdl.handle.net/10986/7074) | Quy-Toan Do, Lakshmi Iyer | 2007 |
| [What Did the Maoists Ever Do for Us? Education and Marriage of Women Exposed to Civil Conflict in Nepal](https://hdl.handle.net/10986/3504) | Christine Valente | 2011 |
| [The Evolution of Local Participatory Democracy in Nepal](https://hdl.handle.net/10986/43939) | Thaneshwar Bhusal, Michael G. Breen, Vijayendra Rao | 2025 |

In the [local copy of Christine Valente’s paper](library/education-marriage.pdf), The Nepal Archive replaced a temporary file path in the alternative text for Figure 3 with a description of the map. The printed pages and visible text are unchanged.

### Illustrated reading editions

The [four reader texts](data/text) and [102 accompanying images](assets/plates) derive from editions in the public domain in the United States. Check your local law before reuse. The site reflows paragraphs and tables, reorganizes sections, normalizes typography and omits original pagination and distribution wrappers. Consult the source editions for scholarly citation. Historical language and interpretations reflect their authors’ perspectives, including colonial biases.

- [An Account of the Kingdom of Nepal](https://www.gutenberg.org/ebooks/30364), Francis Buchanan Hamilton, 1819. Transcribed by Les Bowler. Includes `temple.jpg`, `p41a.jpg`, `p41b.jpg`, `p201.jpg`, `p213.jpg`, `p226.jpg`, `p263.jpg`, `viewwest.jpg` and `view1.jpg` through `view5.jpg`.
- [A Journey to Katmandu](https://www.gutenberg.org/ebooks/16226), Laurence Oliphant, 1852. Transcribed by Les Bowler. Includes `maps.jpg`.
- [Reis in Nepâl](https://www.gutenberg.org/ebooks/16102), Dutch adaptation of Gustave Le Bon, 1887. Produced by Jeroen Hellingman and the Distributed Proofreaders Team. Includes ten plates named `p1887-*.jpg`.
- [Tibet & Nepal](https://www.gutenberg.org/ebooks/72818), A. Henry Savage Landor, 1905. Prepared for Project Gutenberg by Jeroen Hellingman and the Online Distributed Proofreading Team using scans from the Internet Archive and American Libraries. The [78 image files](assets/plates/landor) include the front cover, title page, frontispiece, map and illustrations.

## Museum collections and chronology

The [artifact records](data/artifacts.json) include accession numbers and links for 40 objects from [The Cleveland Museum of Art](https://www.clevelandart.org/open-access) and 24 from [The Metropolitan Museum of Art](https://www.metmuseum.org/hubs/open-access). The 65 open-access images are CC0. They were resized and converted to WebP with metadata removed. Retain the museum and collection credits stored with each image. Dates are as catalogued. Numeric sort years may approximate the midpoint of a range.

The additional [early chronology](data/chronicle-early.json) and [modern chronology](data/chronicle-modern.json) cite sources on each event. These short entries include publication dates, documented uses of objects, oral accounts and events from news reporting. Recent coverage draws heavily on Onlinekhabar. The latest dated entry is 24 December 2026. The [timeline](data/history.json) includes the sources used for each account. The [early](data/history-early.json) and [modern](data/history-modern.json) essays and dated notes identify sources by number within each account. Some rely on secondary chronologies. The dates refer to publications or later reporting where explicitly identified. Some events use later photographs of the place or participants. For example, the portrait of Edmund Hillary and Tenzing Norgay dates to around 1971, years after their 1953 ascent.

## Homepage and previews

All photographs and historical illustrations on the current site come from credited collection material. The layout uses responsive crops and shading behind text. The introductory mountain landscape in History is a two-dimensional illustration drawn with code. The photograph of Taumadhi Square links to the Nyatapola entry.

| Placement | Image | Credit and terms |
| --- | --- | --- |
| Mount Everest | [Mount Everest morning](https://commons.wikimedia.org/wiki/File:Mount_Everest_morning.jpg) | Ralf Kayser, [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/), 960-pixel Wikimedia preview |
| Heritage tile | [Boudhanath Panorama 2016](https://commons.wikimedia.org/wiki/File:Boudhanath_Panorama_2016.jpg) | Bijay Chaurasia Photography, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Books | [Seven leaves of the Gandavyuha Sutra](https://www.clevelandart.org/art/1955.49) | The Cleveland Museum of Art, Purchase from the J. H. Wade Fund, 1955.49, CC0 |
| Artifacts | [Bhairava](https://www.metmuseum.org/art/collection/search/78187) | The Metropolitan Museum of Art, Zimmerman Family Collection, Gift of the Zimmerman Family, 2012, CC0 |
| History | [Reis in Nepâl](https://www.gutenberg.org/ebooks/16102), page 37 | 1887 engraving, tinted by the layout, public domain in the United States |
| Living culture | [Tharu Mahila.jpg](https://commons.wikimedia.org/wiki/File:Tharu_Mahila.jpg) | Punya at ne.wikipedia, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| Sound library | [Nepali sarangi](https://commons.wikimedia.org/wiki/File:Nepali_sarangi.jpg) | Bishwo Ghimire, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |

New community photographs have individual captions, locations, authors, source links, rights statements and processing notes in [community-photos.json](data/community-photos.json). Cross-border photographs are regional context. Historical descriptions may use names assigned by collectors. A public-domain or open licence does not imply consent for promotional use.

The rotating tiles reuse the credited Tamu Lhosar, Devi Nach and Peacock Window images in [photos.json](data/photos.json), the Patan, Pokhara and Janakpur photographs in [media.json](data/media.json) and the Cleveland Museum of Art’s open-access [Vasudhara](https://www.clevelandart.org/art/1947.493) image. For each search result, follow the tile to its record for the source. The sarangi performance is credited in [audio.json](data/audio.json).

The two site-wide social previews are 1200 × 630 JPEGs. The [archive preview](assets/share/archive.jpg) crops Bijay Chaurasia Photography’s [Boudhanath Panorama 2016](https://commons.wikimedia.org/wiki/File:Boudhanath_Panorama_2016.jpg) and adds shading, the archive mark and text. This adaptation is distributed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The [library preview](assets/share/library.jpg) arranges four historical cover scans from [Brown](https://archive.org/details/cu31924024090072), [Landor](https://www.gutenberg.org/ebooks/72818), [Oldfield](https://archive.org/details/b2935304x_0001) and [Lévi](https://archive.org/details/lenpaltudehisto01lvgoog).

The smaller WebP files in [assets/thumbs](assets/thumbs) are resized copies of the identically named photographs in the museum and image manifests. Each preview inherits the source image’s credit and license. See [the resize script](tools/thumbnails.mjs).

## Images and sound

The following manifests contain individual Wikimedia Commons source links, titles, attribution, license links and modification notes. Preserve these notices and indicate further changes when redistributing. Adaptations of CC BY-SA works remain under the original work’s specific ShareAlike license. A license does not establish community endorsement, performer consent for other uses, or clearance of personality rights.

- [Sixteen additional historical images](data/history-images.json) from Wikimedia Commons include public domain, CC BY-SA 3.0 and CC BY-SA 4.0 works. Their individual notices include changes and attribution.
- [Community directory photographs and documentary stills](data/community-photos.json) appear under [assets/communities](assets/communities). Each file uses its Wikimedia Commons page number. The smaller previews under `thumbs/` carry the same credit, license and modification notice as the matching larger image. District photographs illustrate geography. Where a photograph documents a community, the caption follows the source’s identification.
- [21 documentary photographs](data/photos.json) resized where needed, converted to WebP and stripped of metadata.
- [14 additional images](data/media.json) and [two spoken place names](data/pronunciations.json) from the Nepal Cultural Commons snapshot. Its [full source and change history](https://github.com/devshashwat/nepal-cultural-commons/blob/27a03043ab755e48ff20169f6dde1a716baef277/docs/MEDIA.md) applies here. Local paths in these two manifests start at the data directory. The Janki Mandir photo also credits [Abhishek Dutta](https://abhishekdutta.org).
- [Five music recordings](data/audio.json) with MP3 conversion and edits described in the manifest. The Sunuwar track’s recording location and performers are unknown.
- The two JPEG stills at 00:06 from Krish Dulal’s [Cultural Program in Lalitpur](https://commons.wikimedia.org/wiki/File:Cultural_Program_in_Lalitpur.ogv) and [Khaijadi Bhajan](https://commons.wikimedia.org/wiki/File:Khaijadi_Bhajan.ogv) are [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).

## Map and interface



- Administrative outlines in [geography.json](data/geography.json) come from the Survey Department of Nepal and UN Resident Coordinator’s Office in Nepal, [Nepal COD-AB v01 via OCHA HDX](https://data.humdata.org/dataset/cod-ab-npl), [CC BY 3.0 IGO](https://creativecommons.org/licenses/by/3.0/igo/). Nepal Cultural Commons selected attributes, simplified polygons, reduced precision and added labels. The profile maps also reproject district outlines, show regional census counts where available, and illustrate travel accounts with approximate arcs. Census figures come from Nepal’s [National Statistics Office](https://censusresults.nsonepal.gov.np/), including [Internal Migration in Nepal (2025), Figure 4.5 and Annex 9](https://censusresults.nsonepal.gov.np/files/result-folder/Internal%20Migration%20in%20Nepal%20Report.pdf). The [province tile](assets/provinces.svg) projects the same simplified boundaries into a seven-colour diagram. No endorsement is implied. Rivers and shaded relief derive from [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/), public domain.
- [PDF.js](https://github.com/mozilla/pdf.js), distributed as `pdfjs-dist` 6.5.438, powers the scan reader. The local module and worker use the [Apache 2.0 license](assets/pdfjs/LICENSE). Retain the additional license files for [character maps](assets/pdfjs/cmaps/LICENSE), [ICC profiles](assets/pdfjs/iccs/LICENSE), [standard fonts](assets/pdfjs/standard_fonts) and [WebAssembly components](assets/pdfjs/wasm).
- [Leaflet](assets/map/Leaflet-LICENSE.txt), [Leaflet.markercluster](assets/map/MarkerCluster-LICENSE.txt), [Lucide and Feather icons](assets/lucide-LICENSE.txt) include separate notices. The GitHub mark identifies the source repository and belongs to GitHub.
- [Newsreader](assets/fonts/newsreader-LICENSE.txt), [DM Sans](assets/fonts/dm-sans-LICENSE.txt), [Noto Sans Devanagari](assets/fonts/noto-sans-devanagari-LICENSE.txt) and [Noto Serif Devanagari](assets/fonts/noto-serif-devanagari-LICENSE.txt) use the SIL Open Font License 1.1.
