# Source register and research notes

[Machine-readable register](data/sources.json) · [Rights and attribution](DATA_LICENSES.md) · [Consent and withdrawal](DATA_ETHICS.md)

This is a research register. Inclusion does not mean that we copied anything, formed a partnership or obtained permission. For actual imports, consult the [Wikidata ingestion report](data/ingest-report.json), [catalogue records](data/records.json) and [media credits](docs/MEDIA.md). Use the original item and its rights statement before reusing any material.

## How to interpret the checks

On 22 December 2026 UTC we requested public pages, followed ordinary redirects and inspected their content. We tested selected read-only endpoints and read institutional policies where available. Evidence links below identify these sources. A check is a point-in-time observation. A missing interface or grant means we did not confirm it. The owner field identifies a custodian and known rights interests. It does not certify legal title.

| Registry mode | What an editor may do |
| --- | --- |
| `metadata` | Stage selected open fields through the reviewed adapter. Check the specific claim and uncertainty. |
| `per-item` | Consider a work individually. Record every required credit and modification before distribution. |
| `reference-map` | Provide geographic context under the stated cartographic terms. |
| `link` | Cite a public landing page. Obtain separate clearance before harvesting any part of the collection. |
| `hold` | Retain a research lead only. Revalidate the domain, access, authority and terms first. |
| `guidance` | Use as a policy or design reference. |

Only a documented adapter may automate retrieval. The registry is descriptive. It cannot enable a fetch or override a license check. Before adapting a new source, verify its approved host, robots directives, identification and rate policy, permitted fields, incremental cursor, withdrawal process and sample records. Stop on a challenge, login requirement or throttle. Honor retry instructions. Compare each source revision with the last reviewed copy, document exclusions, and re-check consent before release.

## Nepal’s national living heritage inventory

UNESCO’s [launch report of 4 May 2026](https://www.unesco.org/en/articles/launch-national-initiative-development-inventory-intangible-cultural-heritage-nepal) describes the 17 April launch in Kathmandu with Nepal’s Ministry of Culture, Tourism and Civil Aviation (MoCTCA). The [project brief of 20 April 2026](https://www.unesco.org/en/articles/development-inventory-intangible-cultural-heritage-nepal) describes work with 17 Indigenous communities in all seven provinces and a target of at least 20 elements across five domains. These figures describe plans. They are neither completed inventory counts nor counts in this repository.

The brief describes community-led fieldwork, video documentation, community validation and consent for the Ministry to store the analysed data. It also describes Nepali-to-English translation for possible future nominations. A national inventory entry and inscription on an international list are different processes. Neither implies permission to republish. We verified no public inventory export or permission to ingest community submissions.

An appropriate first collaboration would be a referral service. Ask the Ministry, UNESCO Kathmandu and participating community facilitators which public descriptions they want discoverable. Agree on local names, identifiers, language credits, a community contact protocol and withdrawal propagation. Return proposed records to those communities before publishing even links where disclosure could cause harm. Treat [UNESCO’s separate Wikimedia collaboration](https://www.unesco.org/en/articles/expanding-access-nepals-cultural-heritage-through-open-knowledge) as an example of object-by-object photographic licensing.

## Interfaces checked

- [Wikidata item JSON](https://www.wikidata.org/wiki/Special:EntityData/Q3037.json) exposes identifiers, language-specific labels and statements. A Wikidata revision anchors a reading of the source. It does not independently confirm a historical claim.
- [The Met search](https://collectionapi.metmuseum.org/public/collection/v1.1/search?q=Nepal) returns candidate identifiers. Resolve each through the [objects API](https://metmuseum.github.io/) and inspect the open-access indicator and item page. A search match alone cannot determine cultural origin.
- [HDX package metadata](https://data.humdata.org/api/3/action/package_show?id=cod-ab-npl) identifies source organizations, formats, version and license. The landing page returned HTTP 202 with an empty body. The API returned the metadata.
- NepJOL confirmed [OAI-PMH identification](https://www.nepjol.info/index.php/index/oai?verb=Identify) and [metadata formats](https://www.nepjol.info/index.php/index/oai?verb=ListMetadataFormats). Its [copyright guidance](https://www.nepjol.info/index.php/index/about) leaves rights with journals or authors. A protocol capable of bulk access gives no general right to republish.
- The Nepal profile on the ICH site returned a verification challenge even though HTTP status was 200. Four other services returned HTTP 503 here. The unavailable addresses below remain research leads, with independent context where available. No attempt was made to complete verification challenges or retrieve protected content.

## Selected scholarship from Tribhuvan University

These article pages supply bibliographic evidence for a reading list. No article text, abstracts or field recordings are reproduced.

- A. Belbase (2026), [Transformation of Tharu Culture through the Market in Mid-Western, Nepal](https://www.nepjol.info/index.php/DSAJ/article/view/84342), *Dhaulagiri Journal of Sociology and Anthropology* 20(1), 1–9, DOI `10.3126/djsa.v20i1.84342`. Read in its specific study setting. The article states CC BY-NC-SA 4.0.
- P. P. Poudel (2022), [Musical instruments in Nepali sculpture](https://www.nepjol.info/index.php/jfac/article/view/51734), *Journal of Fine Arts Campus* 4(1), 1–11, DOI `10.3126/jfac.v4i1.51734`. The study examines depictions of string instruments. Visual evidence cannot establish how a musician performed.
- Y. P. Sharma (2024), [Diversity of Contents in Dhrubesh Chandra Regmi’s Music, Myth and Melody](https://www.nepjol.info/index.php/jfac/article/view/76082), *Journal of Fine Arts Campus* 6(1), 1–6, DOI `10.3126/jfac.v6i1.76082`. Cite the review and the book as distinct works.
- A. Poudel (2025), [Present context of taal system presented in Sangeet Ratnakar](https://www.nepjol.info/index.php/jfac/article/view/98215), *Journal of Fine Arts Campus* 7(2), 39–49, DOI `10.3126/jfac.v7i2.98215`. Preserve the Nepali article language alongside the English catalogue title.

## Registry details

For maintenance, update both versions together. Each `id` in the JSON is stable. The `checked` date and `http_status` refer to the primary URL from this environment. The `status` field distinguishes readable pages, a landing page only, confirmation via API, a challenge and unreachable sources. Evidence URLs identify additional checks. Preserve this distinction when adding a site.

### [Wikidata](https://www.wikidata.org/wiki/Wikidata:Data_access)

Structured statements, names, identifiers and geographic references. Stable identifiers. Inspect statement rank, precision, qualifiers and references separately.

- **Custodian and rights interests** · Wikidata contributors, hosted by Wikimedia Foundation.
- **Access** · EntityData JSON by QID checked. Query Service and dumps documented. JSON, RDF, SPARQL results and dumps.
- **Rights** · CC0-1.0. Only structured data in designated namespaces. Identify the client, cache and back off on throttling.
- **Use** · Stage selected QIDs, retain revisions and attribution, check statements before publication.
- **Evidence** · [Wikidata licensing](https://www.wikidata.org/wiki/Wikidata:Licensing) · [Item JSON](https://www.wikidata.org/wiki/Special:EntityData/Q3037.json) · [API usage policy](https://foundation.wikimedia.org/wiki/Policy:Wikimedia_Foundation_API_Usage_Guidelines)

### [Wikimedia Commons](https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia)

Photographs, audio, video and scans. File pages may include multiple licenses and third-party rights.

- **Custodian and rights interests** · Individual creators or rightsholders, hosted by Wikimedia Foundation.
- **Access** · MediaWiki Action API, imageinfo and extmetadata. JSON, original files and derivatives.
- **Rights** · Per file. Verify creator, source, license version, attribution, modifications and share-alike obligations. Apply a separate consent review.
- **Use** · Only use individually cleared works. Keep attribution with each derivative.
- **Evidence** · [Image metadata API](https://www.mediawiki.org/wiki/API:Imageinfo) · [API usage policy](https://foundation.wikimedia.org/wiki/Policy:Wikimedia_Foundation_API_Usage_Guidelines) · [Wikimedia collaboration](https://www.unesco.org/en/articles/expanding-access-nepals-cultural-heritage-through-open-knowledge)

### [The Metropolitan Museum of Art](https://www.metmuseum.org/hubs/open-access)

Collection objects, including works related to Nepal. Object IDs and provenance fields. Search matches require inspection of cultural and geographic context.

- **Custodian and rights interests** · The Metropolitan Museum of Art and object rightsholders.
- **Access** · Collection API v1.1 search checked, v1 objects documented. JSON, bulk open data, JPEG.
- **Rights** · CC0-1.0 for OA material. Covers basic accession data and OA-marked images. Other material and trademarks excluded. API ceiling of 80 requests per second.
- **Use** · Use only confirmed OA assets with object URL, maker, credit and accession number. Review ceremonial context.
- **Evidence** · [API documentation](https://metmuseum.github.io/) · [Terms](https://www.metmuseum.org/policies/terms-and-conditions) · [Nepal search](https://collectionapi.metmuseum.org/public/collection/v1.1/search?q=Nepal)

### [Nepal administrative boundaries](https://data.humdata.org/api/3/action/package_show?id=cod-ab-npl)

HDX catalogue address `https://data.humdata.org/dataset/cod-ab-npl`

COD-AB v01 administrative reference layers, levels 0–3. Metadata lists 7, 77 and 775 level 1–3 features. These are source feature counts.

- **Custodian and rights interests** · Survey Department of Nepal and UN Resident Coordinator’s Office in Nepal, via OCHA HDX.
- **Access** · HDX CKAN package_show checked. GeoJSON, SHP, geodatabase, XLSX.
- **Rights** · [CC BY 3.0 IGO](https://creativecommons.org/licenses/by/3.0/igo/). Credit both sources, indicate changes and link the license. Avoid implied endorsement.
- **Use** · Use for geographic orientation. Label simplification and avoid inferring cultural boundaries.
- **Evidence** · [Dataset metadata](https://data.humdata.org/api/3/action/package_show?id=cod-ab-npl)

### [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/)

Global cartographic relief and hydrography. Generalized at small scales. Unsuitable for precise site locations.

- **Custodian and rights interests** · Tom Patterson, Nathaniel Vaughn Kelso and contributors.
- **Access** · Download catalogue. Raster and vector data.
- **Rights** · Public domain. Credit is appreciated. Terms apply to the project’s vector and raster map data.
- **Use** · Use for geographic context with source credit.

### [Nepali Wikipedia](https://ne.wikipedia.org/)

Nepali article titles, variant spellings and bibliographic leads. Check the exact revision and independent references. Local usage varies.

- **Custodian and rights interests** · Article contributors, hosted by Wikimedia Foundation.
- **Access** · MediaWiki Action API. JSON, page history, printable PDF.
- **Rights** · CC BY-SA 4.0 for text, with exceptions. Keep revision attribution and share-alike terms for adaptations. Check media independently.
- **Use** · Use as a discovery index. Consult native-language editors and trace original citations.
- **Evidence** · [Action API](https://www.mediawiki.org/wiki/API:Main_page) · [Terms of use](https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use) · [API usage policy](https://foundation.wikimedia.org/wiki/Policy:Wikimedia_Foundation_API_Usage_Guidelines)

### [Nepal Bhasa Wikipedia](https://new.wikipedia.org/)

Nepal Bhasa article titles, variant spellings and bibliographic leads. Check the exact revision and independent references. Local usage varies.

- **Custodian and rights interests** · Article contributors, hosted by Wikimedia Foundation.
- **Access** · MediaWiki Action API. JSON, page history, printable PDF.
- **Rights** · CC BY-SA 4.0 for text, with exceptions. Keep revision attribution and share-alike terms for adaptations. Check media independently.
- **Use** · Use as a discovery index. Consult native-language editors and trace original citations.
- **Evidence** · [Action API](https://www.mediawiki.org/wiki/API:Main_page) · [Terms of use](https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use) · [API usage policy](https://foundation.wikimedia.org/wiki/Policy:Wikimedia_Foundation_API_Usage_Guidelines)

### [Archive Nepal](https://www.archivenepal.org/)

Historical materials on Nepal, including stewardship of Digital Himalaya. Page metadata checked. Client-rendered items unassessed.

- **Custodian and rights interests** · Archive Nepal and contributing collections.
- **Access** · No documented public API confirmed. Web application.
- **Rights** · No open grant confirmed. Confirm ownership and terms for each contributing archive.
- **Use** · Request a metadata agreement and canonical collection identifiers.
- **Evidence** · [Transfer of stewardship](https://digitalhimalaya.com/)

### [Digital Himalaya](https://digitalhimalaya.com/)

Himalayan anthropology, journals and ethnographic collections. Historical project context and transfer of stewardship are described. Item detail varies.

- **Custodian and rights interests** · Archive Nepal, project founders Alan Macfarlane and Mark Turin, collection depositors.
- **Access** · No documented public API confirmed. Collection and journal web pages.
- **Rights** · No open grant confirmed. Hosting and rights ownership can differ. Check author and depositor terms.
- **Use** · Link at collection level. Reconcile Archive Nepal duplicates before any import.
- **Evidence** · [Archive Nepal](https://www.archivenepal.org/)

### DANAM

Nepalese arts, monuments and built heritage. Heidelberg Academy links the exact URL. Item records unavailable in this check.

**On hold** · Requested `https://danam.cats.uni-heidelberg.de/danam/` · HTTP 503

- **Custodian and rights interests** · Nepal Heritage Documentation Project and participating custodians.
- **Access** · Neither a public API nor available export formats could be confirmed.
- **Rights** · Unverified. Confirm database, photography and coordinate permissions independently.
- **Use** · No harvest. Recheck with the institution and request written permission.
- **Evidence** · [Heidelberg Academy](https://www.hadw-bw.de/en/nepal)

### [Nepal Music Archive](https://nepalmusicarchive.org/)

Music research, periodicals, album covers and recordings. Collections and resource types identified. Item-level permissions unassessed.

- **Custodian and rights interests** · Nepal Music Archive and individual rightsholders.
- **Access** · No documented public API confirmed. Web catalogue and digitized issues.
- **Rights** · No open grant confirmed. Listening or viewing access does not authorize copying performances, compositions or recordings.
- **Use** · Link to the archive. Seek performer, depositor and rights clearance separately.
- **Evidence** · [Archive mission](https://nepalmusicarchive.org/about-us)

### [Nepal Picture Library](https://nepalpicturelibrary.org/)

Visual social history, private archives and exhibitions. Named collections. Check creator, date and subject consent for each photograph.

- **Custodian and rights interests** · photo.circle and contributing families, photographers and organizations.
- **Access** · No documented public API confirmed. Web collections and exhibitions.
- **Rights** · No open grant confirmed. Archive copyright notice. Confirm photographer and subject permissions.
- **Use** · Prefer curated collection links and community-approved captions.
- **Evidence** · [About the collection](https://nepalpicturelibrary.org/about/)

### National Archives of Nepal

Archival records, manuscripts and historical documents. Heidelberg Academy confirms the institution and archival context. Database unreachable.

**On hold** · Requested `https://database.narchives.gov.np/` · HTTP 503

- **Custodian and rights interests** · National Archives of Nepal and depositors.
- **Access** · Neither a public API nor available export formats could be confirmed.
- **Rights** · Unverified. Ask for catalogue, reproduction, transcription and reading-room conditions separately.
- **Use** · No harvest. Recheck with the institution and request written permission.
- **Evidence** · [Heidelberg Academy](https://www.hadw-bw.de/en/nepal)

### [National Population and Housing Census 2021](https://censusresults.nsonepal.gov.np/)

Official aggregated demographic, language and geographic tables. Use the exact census year, table definitions, units and geography.

- **Custodian and rights interests** · National Statistics Office, Nepal.
- **Access** · No documented public API confirmed. Download pages for reports and data, CSV and PDF controls.
- **Rights** · All rights reserved on portal. Confirm data reuse terms separately from the site copyright. Avoid identifying small groups.
- **Use** · Link to aggregate reports. Obtain clearance before redistributing tables.
- **Evidence** · [Data downloads](https://censusresults.nsonepal.gov.np/downloads/national?type=data) · [Reports](https://censusresults.nsonepal.gov.np/downloads/national?type=report)

### National Foundation for Development of Indigenous Nationalities

Institutional context and possible community referrals. Participation in the national inventory launch documented by UNESCO. Portal unconfirmed.

**On hold** · Requested `https://nfdin.gov.np/` · HTTP 503

- **Custodian and rights interests** · NFDIN.
- **Access** · Neither a public API nor available export formats could be confirmed.
- **Rights** · Unverified. Seek direct community guidance in addition to institutional contact.
- **Use** · No harvest. Recheck with the institution and request written permission.
- **Evidence** · [Launch report](https://www.unesco.org/en/articles/launch-national-initiative-development-inventory-intangible-cultural-heritage-nepal)

### Language Commission of Nepal

Language policy reports and terminology leads. Domain cited in secondary references. The primary portal timed out.

**On hold** · Requested `https://languagecommission.gov.np/` · HTTP 503

- **Custodian and rights interests** · Language Commission of Nepal.
- **Access** · Neither a public API nor available export formats could be confirmed.
- **Rights** · Unverified. Confirm edition, language and applicable permissions before reuse.
- **Use** · No harvest. Recheck with the institution and request written permission.
- **Evidence** · [Secondary citation](https://en.wikipedia.org/wiki/Languages_of_Nepal)

### [UNESCO living heritage in Nepal](https://www.unesco.org/en/articles/development-inventory-intangible-cultural-heritage-nepal)

National participatory intangible heritage inventory initiative. First-party statements of objectives and scope. No downloadable inventory verified.

- **Custodian and rights interests** · UNESCO Kathmandu and Nepal’s Ministry of Culture, Tourism and Civil Aviation.
- **Access** · No documented public API confirmed. Project brief and launch report.
- **Rights** · No open grant confirmed. The announced work includes community validation. Publication rights require separate confirmation.
- **Use** · Coordinate with community facilitators and the Ministry. Link project announcements only.
- **Evidence** · [Launch report](https://www.unesco.org/en/articles/launch-national-initiative-development-inventory-intangible-cultural-heritage-nepal)

### UNESCO Intangible Cultural Heritage

2003 Convention country records and safeguarding activities. Nepal profile returned a human-verification page. The separate UNESCO project brief was readable.

**On hold** · Requested `https://ich.unesco.org/en/state/nepal-NP` · HTTP 200

- **Custodian and rights interests** · UNESCO and contributing States Parties.
- **Access** · Neither a public API nor available export formats could be confirmed.
- **Rights** · Unverified. No automated collection through human-verification controls.
- **Use** · Use the accessible first-party project brief.
- **Evidence** · [Project brief](https://www.unesco.org/en/articles/development-inventory-intangible-cultural-heritage-nepal) · [Launch report](https://www.unesco.org/en/articles/launch-national-initiative-development-inventory-intangible-cultural-heritage-nepal)

### [Nepal Journals Online](https://www.nepjol.info/)

Peer-reviewed journals published in Nepal. Inspect author names, date, DOI and journal policy per article.

- **Custodian and rights interests** · Tribhuvan University Central Library, journals and authors. Hosted by Ubiquity Press.
- **Access** · OAI-PMH Identify and ListMetadataFormats checked. OAI DC, MARCXML, OAI MARC, RFC1807, article PDF, RIS and BibTeX.
- **Rights** · The journal or author retains rights. Free reading and a metadata endpoint do not confer permission to republish text.
- **Use** · Link articles by DOI. Agree permitted citation fields before harvesting.
- **Evidence** · [Rights and hosting](https://www.nepjol.info/index.php/index/about) · [Identify](https://www.nepjol.info/index.php/index/oai?verb=Identify) · [Formats](https://www.nepjol.info/index.php/index/oai?verb=ListMetadataFormats)

### [Tribhuvan University Central Library](https://elibrary.tucl.edu.np/)

Theses, dissertations, journals and articles. Check author, department, date, access and degree for each thesis.

- **Custodian and rights interests** · Tribhuvan University Central Library and authors.
- **Access** · DSpace front end verified. REST endpoint unconfirmed. Repository records.
- **Rights** · No open grant confirmed. Verify embargoes and consent, especially for field notes.
- **Use** · Use bibliographic links and request approved exports.

### [Dhaulagiri Journal of Sociology and Anthropology](https://www.nepjol.info/index.php/DSAJ)

Social research, ethnography and cultural change. Article DOI, publication date, pages and rights visible in sampled record.

- **Custodian and rights interests** · Dhawalagiri Multiple Campus, Tribhuvan University and authors.
- **Access** · Journal OAI-PMH Identify checked. RIS, BibTeX, PDF.
- **Rights** · CC BY-NC-SA 4.0 stated by journal. Verify each issue. Noncommercial share-alike material stays outside open snapshots.
- **Use** · Link scholarship as situated interpretations, preserving study location and period.
- **Evidence** · [Example article](https://www.nepjol.info/index.php/DSAJ/article/view/84342) · [Journal endpoint](https://www.nepjol.info/index.php/DSAJ/oai?verb=Identify)

### [Journal of Fine Arts Campus](https://www.nepjol.info/index.php/jfac)

Music, instruments, visual culture and music history. Sampled records include DOIs, author affiliations and article language indications.

- **Custodian and rights interests** · Lalitkala Campus, Tribhuvan University and authors.
- **Access** · NepJOL OAI-PMH at platform level. RIS, BibTeX, PDF.
- **Rights** · Immediate reading access, reuse unconfirmed. No broad redistribution grant found on sampled articles.
- **Use** · Cite individual studies with scope and link the originals.
- **Evidence** · [Journal policy](https://www.nepjol.info/index.php/jfac/about) · [Instruments](https://www.nepjol.info/index.php/jfac/article/view/51734) · [Music history](https://www.nepjol.info/index.php/jfac/article/view/76082) · [Rhythm](https://www.nepjol.info/index.php/jfac/article/view/98215)

### [Endangered Languages Archive](https://www.elararchive.org/)

Multilingual documentation, oral traditions and recordings. Search by language, collection, country or date. Check access at file level.

- **Custodian and rights interests** · ELAR, Berlin-Brandenburg Academy of Sciences and Humanities, depositors and performers.
- **Access** · No documented public API confirmed. Searchable catalogue and multimedia collections.
- **Rights** · CC BY-NC-SA 4.0 catalogue. Files have separate ELAR access conditions. Performers retain moral rights.
- **Use** · Refer to the archive. Do not redistribute restricted files or merge catalogue text into CC0.
- **Evidence** · [Restricted access](https://elararchive.org/blog/request-access/)

### [PARADISEC](https://www.paradisec.org.au/collections/)

Language documentation, oral histories and performance archives. Use item-level Cite as details and restrictions. Verify local relevance.

- **Custodian and rights interests** · PARADISEC, depositors and performers.
- **Access** · OLAC discovery documented. Item catalogue, DOIs, audio and video.
- **Rights** · CC BY-NC-SA 4.0 metadata by default. Access agreement limits redistribution, processing and third-party uploads. Check each collection.
- **Use** · Use item links. No copying or AI processing of recordings.
- **Evidence** · [Archive](https://www.paradisec.org.au/) · [Access conditions](https://www.paradisec.org.au/deposit/access-conditions/)

### [Patan Museum](https://patanmuseum.gov.np/)

Gallery interpretation, religious art, historical views and metal technology. Thematic gallery descriptions. Object-level accession data unassessed.

- **Custodian and rights interests** · Patan Museum, Government of Nepal and contributing authors.
- **Access** · No documented public API confirmed. Gallery pages, journals and reports.
- **Rights** · No open grant confirmed. Check reproduction terms, maker credits and cultural restrictions.
- **Use** · Request a selection of public-facing object links and approved bilingual captions.

### [Documenta Nepalica](https://www.hadw-bw.de/en/nepal)

Religion, law, historical documents and scholarship on Nepal. Academic documentation with archival context. Coverage is selective.

- **Custodian and rights interests** · Heidelberg Academy of Sciences and Humanities and partner archives.
- **Access** · No documented public API confirmed. Catalogue, editions, translations and commentaries.
- **Rights** · No open grant confirmed. Check archival rights separately from scholarly editions.
- **Use** · Link historical editions. Avoid republishing private genealogical material.

### [CARE Principles for Indigenous Data Governance](https://www.gida-global.org/careprinciples)

Community benefit and data governance guidance. Primary reference for the principles.

- **Custodian and rights interests** · Global Indigenous Data Alliance.
- **Access** · No documented public API confirmed. Guidance, papers and translations.
- **Rights** · No open grant confirmed. Cite guidance and verify permissions for reuse of materials.
- **Use** · Use to guide review and accountability.

### [Local Contexts](https://localcontexts.org/labels/traditional-knowledge-labels/)

Traditional Knowledge Labels and protocols. Use only a current community-authorized project reference.

- **Custodian and rights interests** · Local Contexts and participating Indigenous communities.
- **Access** · Hub API v2 documented. Hub project records, Labels and Notices.
- **Rights** · Hub agreements and community protocols. Follow applicable agreements, display rules and community authority. No private project retrieval.
- **Use** · Store approved links and attribution. Consult the community before applying or changing a Label.
- **Evidence** · [Hub API guide](https://localcontexts.org/support/api-guide/v2/) · [Agreements](https://localcontexts.org/hub-agreements/)

### [Mukurtu CMS](https://mukurtu.org/about/)

Cultural protocols and parallel community records. First-party model of community-controlled narrative and access.

- **Custodian and rights interests** · Center for Digital Scholarship and Curation, Washington State University.
- **Access** · No documented public API confirmed. Product documentation.
- **Rights** · GPLv3 for CMS per project. Collections retain their own terms.
- **Use** · Design reference only. No software or collection import.
- **Evidence** · [Project and licensing](https://mukurtu.org/)
