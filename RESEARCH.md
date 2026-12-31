# The Nepal Archive research and maintenance guide

**31 December 2026** · [Public guide](https://thenepalarchive.org/#guide) · [Local census](https://thenepalarchive.org/#areas) · [Open datasets](https://thenepalarchive.org/#datasets)

## What changed for readers

The archive previously indexed 6,810 records. Its strongest coverage was cultural history, collections, community profiles and reading editions. A question about a service or a place could land on an incidental mention in a historical account. The expanded index has 8,282 records. The 1,472 additions consist of 204 guides to public resources, 837 geographic records and 431 dataset descriptions. The 6,743 ward rows and 15 annotated dataset examples are details inside those records. Some subjects recur across collections.

The strongest reason to keep these sources separate is the question a person needs answered. A historic account of a flood, the [earthquake catalogue](https://seismonepal.gov.np/ne/earthquakes), [reported disaster incidents](https://bipadportal.gov.np/incidents/) and [current warnings](https://www.dhm.gov.np/) all have different uses. The archive links to time-sensitive information at its publisher. It does not operate a live alert service or accept applications.

| Who is looking | Try in the main search | What to check |
|---|---|---|
| A new parent or someone living abroad | `janma darta`, `जन्म दर्ता`, `register a birth abroad` | The registration office and overseas mission have different procedures. |
| A student or job seeker | `SEE results`, `NEB result`, `Koshi jobs`, `लोकसेवा` | Grade, notice year, province and eligibility. |
| A worker going overseas | `check a recruitment agency`, `baideshik rojgar` | The agency licence and the approved job are separate checks. |
| A farmer or business owner | `vegetable prices`, `कृषि`, `company registration`, `PAN` | Wholesale prices, source units and current forms. |
| A family, journalist or planner | `पोखरा महानगरपालिका वडा ६`, `Kathmandu population` | The census year, district versus city, household versus person. |
| A traveller | `visa on arrival`, `trekking permits`, `मौसम` | Exceptions, area restrictions, latest advisories and issue time. |
| A teacher, artist or local historian | `sign language`, `Gochali`, `rare books`, `Thak village` | Language, community, fieldwork date, edition and rights. |
| A researcher | `datasets on tourism`, `monsoon onset`, `government spending` | Original source, geography, unit, observation period and licence. |

## Source audit

Three parallel research passes checked civic services, economic and environmental sources, and heritage and recreation. Additional passes checked emergency resources, visas and consular travel. The [guide file](data/guide.json) records the exact URL, publisher, observed feature, English summary, Nepali title, search terms, editorial date and next review interval. Readers get a publisher link beside the answer and can open the local page for context. Search stays in the browser. An external visit sends a request to that publisher.

The guide covers 101 hostnames and 93 publisher labels. Of its 204 pages, 148 use a .gov.np hostname. The editorial categories distinguish 117 government records, 54 public institution records, 22 community records and 11 international records. Public institutions include the Nepal Tourism Board and other bodies using government domains. Domain counts and publisher classifications therefore differ. Public access alone grants no permission to rehost a work.

| Coverage | Records | Research and unresolved questions |
|---|---:|---|
| Citizen services, law, work, education and health | 62 | [Procedures, exam notices, accessibility, recruitment and privacy](research/civic.md) |
| Business, agriculture, transport, utilities, data and safety | 60 | [Reports, units, historical data, hazards and coverage gaps](research/data.md) |
| History, culture, nature, travel and sport | 82 | [Language, local memory, permits, collections and rights](research/heritage.md) |

The first pass checked each guide against the relevant page or rendered interface. No transactions or sign-ins were tested. A second network check hit transient failures at the Tourism Board and Rainfall Watch, which passed on retry. The [air monitoring](https://pollution.gov.np/portal/) and [procurement](https://bolpatra.gov.np/projects) applications needed a rendered browser. Four Nepal Rastra Bank pages temporarily blocked access. A follow-up review confirmed the currency units, branch fields, reporting periods and download options. For [monthly payments](https://www.nrb.org.np/category/indicators/?department=psd), the issue title opened the PDF. The separate PDF icon had an empty link. The scope of verification is the public page and the recorded feature. Availability can differ by network and time.

- **Safety.** [Nepal Police](https://nepalpolice.gov.np/), [Mental Hospital Lagankhel](https://mhl.gov.np/) and the [National Child Rights Council](https://ncrc.gov.np/) publish their own helplines. [Kirtipur](https://kirtipurmun.gov.np/) lists local fire and ambulance contacts and a [local provider directory](https://kirtipurmun.gov.np/helpline?id=6). Local coverage and response times vary. The review checked published listings without calling numbers.
- **Travel.** The [visa guide](https://ntb.gov.np/en/plan-your-trip/before-you-come/tourist-visa) covers exceptions. The Ministry of Foreign Affairs lists [missions](https://mofa.gov.np/pages/diplomatic-missions-25/) and [countries covered from elsewhere](https://mofa.gov.np/pages/concurrent-accreditation-20/). [Passenger baggage rules](https://customs.gov.np/content/140/information-of-private-use-goods-that-passengers/) and [tourism statistics](https://tourism.gov.np/content/711/nepal-tourism-statistics-2025/) have their own reporting years. Neither is a substitute for an individual eligibility decision.

### Follow-up checks on 31 December 2026

- **Land and benefits.** [Mero Kitta](https://merokitta.dos.gov.np/) lists the scans an individual needs. The land department separately lists [municipal services](https://dolma.gov.np/pages/municipalities-with-land-administration-services-from-the-13/) and [valuations by office](https://dolma.gov.np/pages/minimum-valuation-of-land-across-the-country2083-84-9/). The [Kaski district checklist](https://daokaski.moha.gov.np/page/na-pa-l-na-gara-kata-3) has a local scope. Other additions cover [allowance applications](https://mowcsc.gov.np/pages/social-security-frequently-asked-questions-35/), [eligibility categories](https://mowcsc.gov.np/pages/social-security-allowance-rate-34/) and the [taxpayer portal](https://taxpayerportal.ird.gov.np/taxpayer/app.html).
- **Ambulance searches.** The [federal health emergency centre](https://heoc.mohp.gov.np/) publishes 102. [Kathmandu](https://kathmandu.gov.np/np/contact) describes its municipal service. The [Pokhara hospital contact](https://poahs.edu.np/contact-us/) is for hospital enquiries. [Gandaki’s 2024 directory](https://moh.gandaki.gov.np/list/bills_forms/ambulance-details) can help identify providers. The archive cannot confirm local dispatch or live availability.
- **Weather and rivers.** Rainfall Watch repeatedly failed on follow-up. Its guide now opens the [manual observation table](https://dhm.gov.np/mfd/#/weather/manual-observation/table). The table reports a 24-hour total. It cannot show how much fell in a particular hour. The separate [stream flow table](https://dhm.gov.np/hydrology/realtime-stream) reports water levels by station. Check timestamps and official warnings before acting.
- **Historical sources.** The [National Archives repository](https://repository.narchives.gov.np/home) replaces the unavailable database host. A [Bir Library catalogue record](https://repository.narchives.gov.np/items/76f6647c-13e3-4a2b-8975-962d52890abe) requires a copy request for the document. The [2008](https://data.ipu.org/election-summary/HTML/2386_08.htm) and [2013](https://data.ipu.org/election-summary/HTML/2386_13.htm) IPU summaries replace 13 references that used an older address. DANAM, NFDIN and the Language Commission reopened. Their [source records](data/sources.json) describe reuse limits.

## What the census supports

The [National Statistics Office](https://nsonepal.gov.np/) publishes the [2021 census](https://censusresults.nsonepal.gov.np/), also known as the 2078 BS census. Fourteen provincial and ward workbooks feed [the local index](data/areas.json). The [national workbook](https://censusresults.nsonepal.gov.np/files/national/Formated_NR_Indv_Table01_HouseholdAndPop.xlsx) gives the control totals in row 6. The [Nepali interface](https://censusresults.nsonepal.gov.np/np) supplies district and local names. The importer preserves the workbook spelling. The display corrects “Metropolitian” and searches also recognise selected variants such as Chitwan and Chitawan.

1. Each count vector is households, total population, male population and female population in the published order. For every row the two sex columns sum to the total. The seven provinces sum to **6,666,937 households and 29,164,578 people**. These are enumeration figures for 2021.
2. Every ward rolls up to its local level. For each of the 77 districts the sum of local levels plus the separate institutional row equals the published district total. Counting that row as a municipality would inflate the 753 local levels.
3. [Kanchanpur's provincial table](https://censusresults.nsonepal.gov.np/files/province/P7/Indv01-PopulationBySex.xlsx) names Dodhara Chandani Municipality in row 127. In the [ward file](https://censusresults.nsonepal.gov.np/files/ward/P7/WRD_Indv01-HouseholdAndPopulation.xlsx), rows 957–958 label its total. Row 960 reads “Mahakali Municipality”. Rows 961–970 sum to the same four figures. The importer guards this exact exception and displays both headings on the record.
4. A name can have more than one scope. The [Kathmandu district table](https://thenepalarchive.org/#record/area-kathmandu) includes 2,041,587 people. The [metropolitan city](https://thenepalarchive.org/#record/area-kathmandu-8) accounts for 862,400. An unqualified question surfaces both. [Pokhara](https://thenepalarchive.org/#record/area-kaski-4) has 513,504 people, including 14,455 in ward 6. The ward files provide no ethnicity breakdown. The archive's separate residence extract holds up to three district counts per census category and seven province rows. A missing count is unknown.
5. The [open dataset index](data/open-data.json) uses the publisher's licence field. Of 489 packages, 431 carried an open or public-domain label. The other 58 had unclear, absent, closed or non-commercial labels. Fifteen packages have [additional notes](data/dataset-notes.json) supported by sampling a CSV from each. The package metadata date is independent of the observation year. Individual files outside this sample were not exhaustively audited.

## Keeping the archive current

| Frequency | Work | Evidence needed to accept a change |
|---|---|---|
| At time of use | Follow official warnings, exchange rates, prices, travel rules, vacancies and exam notices | Issuer, jurisdiction and current date or notice number. Never infer safety from missing readings. |
| Weekly | Check guide links, due pages and changed Open Data Nepal packages. Start with emergency, weather, work and exam sources. | Reopen the page, compare the recorded feature and check later notices. Confirm redirects and render JavaScript where needed. |
| Every 14–180 days | Follow the per-record interval for less volatile services and collections. Rotate through legacy source, book, history and community links. | Original document, page or collection identifier, rights and review date. Preserve previous editions and record corrections. |
| On new census releases or corrections | Compare the geography, units, spellings, tables and row structure. | Reconciled totals, names and identifiers, reviewed exception list, retained original vintage. |

The review queue contains 44 seven-day guides, 29 fortnightly, 36 monthly, 18 every 60 days, 68 every 90 days and nine every 180 days. A failed check leaves the last reviewed record intact. The interface marks overdue guides. A successful HTTP response never refreshes an editorial date.

### Weekly maintenance

Start from current `main` and check for unfinished releases. Split research across civic and safety services, census and open data, and heritage and community sources. Review the findings together, add verified information and replace broken references only when the destination supports the original claim. Compare search results for English, Nepali and Romanised questions. Add missing tasks and regression tests, especially when a wrong result could send someone to the wrong office or service. Leave uncertain facts out of the change. Record any unresolved sources in the review report.

Check [reading trails](data/trails.json) against the current catalogue. Add a trail or deepen an existing one when verified material connects several records. Preserve both titles, explain the connection and keep the source evidence on each linked record. Test useful next steps and false associations as well as the first result. Keep the [tile stream checks](tools/check-flow.py) in the weekly review, particularly when changing ranking, guide links or catalogue addresses.

Run the checks below, fix failures, then follow the [release procedure](README.md#release-a-reviewed-change). A scheduled review with no verified changes needs no new commit. After deployment, report the source evidence, changed records, test outcomes, pull request, commit and live verification.

When a record changes, check that it opens in [Gallery](https://thenepalarchive.org/#gallery) and [Timeline](https://thenepalarchive.org/#timeline). Keep illustrations attached to their own records. Check publication dates against the publisher when a date looks like a default value. Twelve articles in the Dhaulagiri Journal of Sociology and Anthropology had a placeholder year of 1970. The [issue references](NOTICE.md) establish the dates used by the archive. Leave uncertain dates unassigned.

### Reproduce the checks

Run from the repository root with Node 22+, Python 3.10+ and curl. The census importer uses openpyxl. Browser checks use Playwright 1.48+ and Chromium. The link checker looks for Chromium on PATH or uses the Playwright installation.

```sh
git diff --check
node tools/check-security.mjs
python tools/review-links.py --self-test
python tools/review-links.py --render
python tools/open-data.py
python tools/census-areas.py .private/census-review
python tools/check-ui.py --matrix --engine chromium --chromium /usr/bin/chromium
python tools/check-flow.py --chromium /usr/bin/chromium
python tools/check-views.py --chromium /usr/bin/chromium
```

- The link checker returns 0 for a clear pass, 1 for a review queue and 2 for setup or input errors. Use `--offline` for editorial dates, access notes and host policy only. A host error may defer other links. Retry later. The tool skips redirects and uses at most five concurrent hosts. With `--render` it confirms visible features on five approved JavaScript pages for weather, air quality, procurement, tax and emergency contacts. An inaccessible shell stays in the review queue. This test checks the interface only. It never refreshes editorial dates.
- Check the identity, source date, applicability and relevant content by hand before changing `checked` in `data/guide.json`. The date uses Nepal time. Remove `accessNote` only when the access concern is resolved. Keep stable IDs. Use `queries` for full search phrases and `keywords` for related terms.
- `tools/open-data.py` compares CKAN results and lists changed, added and removed packages. Inspect changes in a working branch before using `--write`. Check licence changes and reconcile dataset notes with any renamed or removed packages. The archive keeps descriptions and links, without ingesting arbitrary attached files.
- `tools/census-areas.py` uses the supplied directory as a cache. Choose a new empty directory to obtain a fresh copy. Only use `--write` after checking changes in the source files. Review diffs against `data/areas.json`. Preserve dated extracts for later census editions.
- Run the release checks again and inspect changes in both languages. Publish the same reviewed commit to the two branches as described in [the release guide](README.md#release-a-reviewed-change). Verify the deployed records before closing a correction.

## Next research priorities

1. **Local service coverage.** Build an office directory beginning with one municipality per province and test it with local residents. Verify ward contacts, disability access, multilingual service charters, district citizenship requirements and complaint channels. The census currently covers all local levels. Service availability needs independent verification.
2. **Language and access.** Recruit speakers to review the Nepali labels and Romanised terms. Pilot Maithili, Nepal Bhasa, Bhojpuri and Tharu search terms where there are willing reviewers. Test screen readers, mobile data costs and slow connections. The current summaries are in English.
3. **Evidence over time.** Preserve publication dates, effective dates, original BS dates and superseded versions separately. Add Gazette citations and budget revisions, then test against cases involving repealed laws, renamed places and overlapping fiscal years.
4. **Archive depth.** Prioritise local oral histories with consent, regional newspapers and radio, scientific and environmental datasets, sports bodies, local art collections and district histories outside Kathmandu. Keep a correction and withdrawal path on each record.
5. **Measure usefulness.** Maintain a public set of bilingual tasks with expected sources. Measure first-result accuracy, coverage by district and topic, age since review, broken or redirected links and performance on small screens. Use consented tests and synthetic tasks. Keep personal searches and identifiers out of analytics.
