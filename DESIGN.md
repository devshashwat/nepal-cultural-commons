# The Nepal Archive interface guide

## Layout

The opening photographs and search results frame the same search box. Catalogue grids follow the order returned by the index, including after **Load more**. A result keeps its place when a different tile expands.

Use the values in [style.css](style.css) for new surfaces. The sizes below assume a 16 px browser default. Text and controls scale with the reader’s preferences.

| Element | Desktop | Phone |
| --- | --- | --- |
| Content width | Up to 90 rem, centred | 14 px side margins |
| Catalogue columns | 4 from 1100 px, 3 from 960 px | 2 from 640 px, 1 below |
| Gap between cards | 16 px | 12 px |
| Card corner radius | 16 px | 16 px |
| Card padding | 20 px | 16 px |
| Primary control height | 40 px minimum | 44 px minimum |

Editorial readings and recordings use a wider two-column layout that becomes a single column at 780 px. Expanded records and interactive panels span the grid. Let the content determine their height.

Use the shared record template in [dashboard.js](dashboard.js) for an ordinary result. Keep a book cover or museum object fully visible within the media area. Photography can fill the frame. Leave the image area out for text-only records. Align actions along the bottom of the card. Check that longer Nepali labels and credits can wrap.

On small screens, put the title and reading controls before the cover. Keep the toolbar in one row when it fits. When returning from a scan, restore focus to the citation that opened it. Below 390 px, stack related records to give longer titles a full line.

Keep figures meaningful at every width. Each history bar uses the exact event count and the same maximum across all eight eras. At phone widths the bars run horizontally so dates and period names fit alongside the counts. On a recording tile, the highlighted part of the waveform and the time remaining follow actual playback.

## Switching views

[Discover](dashboard.js), [Gallery](exhibit.js) and [Timeline](chronology.js) draw on the same local index and use a single search form. Use the record link as the identity of a tile. A recording may have a second index entry pointing to its parent record. Prefer the fuller record while preserving its first search position.

Keep the Gallery background quiet and preserve image proportions. For a printed tile draw from the record itself, such as a publication number, a name in Devanagari or a census chart. A chart compares populations within that area. Show image captions on touch devices and on hover or keyboard focus with a mouse. Keep dates visible throughout Timeline.

Order records by their catalogue dates. Keep the source wording on each tile. Use a representative year for ordering a century and the first specified year for a range. Approximate the start of a modern Bikram Sambat year by subtracting 57 for sorting only. Leave records without a usable date together under Undated. The period picker shows exact counts. The small bars use square-root scaling to keep the smaller groups visible beside large collections of folios and census tables.

The reader uses the same record details and citations as Discover. Keep previous and next controls tied to the filtered order. A [connection](connections.js) opens a new history step. Use Back to restore the previous group and scroll position. Check keyboard focus on both the originating card and links inside a profile.

## Navigation and colour

Keep **Discover**, **Gallery**, **Timeline** and **Browse** in a fixed order. Only the first three change how readers see the archive. Browse opens a short list of starting points. It keeps Saved, Shuffle and Settings apart from collection links. **More collections** opens one grouped list. On a phone with the search box in the dock, show the three view links inside Browse. Keep the full text beside each icon.

The [GOV.UK navigation guidance](https://design-system.service.gov.uk/patterns/navigate-a-service/) recommends keeping primary navigation short. [Europeana](https://www.europeana.eu/en) similarly gives readers a few broad ways into many collections. The first four destinations here cover reading, geography, communities and public services. They are editorial choices. At 390 × 844 CSS pixels the opening panel measured 364 px high in Chromium, down from 659 px. At 320 × 658 the previous panel left seven controls off screen. All opening controls now fit.

Use ordinary links for destinations and buttons with expanded states for the two secondary panels. See the [W3C disclosure navigation example](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/examples/disclosure-navigation/). Back returns focus to the button that opened a panel. Escape closes Browse and returns focus to its dock button. Test both Tab directions and enlarged text. Keep targets at least 44 px across.

Use glacier white (`#f4f7fc`) behind white tiles and navy text (`#102044`). Lapis blue (`#1848ca`) marks links and actions. It has a contrast ratio of 6.94 to 1 against the page. Dark mode uses midnight (`#09142a`) and pale blue links. Cyan census lines sit on navy in both themes. Reserve the warm paper option for readers who select Sepia. Use the shared colour variables in [style.css](style.css) and the chart colours in [onepage.css](onepage.css). Check [non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html) when introducing map areas, selection markers and controls.

## Type

Use DM Sans and Newsreader with the local Noto Devanagari faces. Choose the token by the role of the text. The [GOV.UK type scale](https://design-system.service.gov.uk/styles/type-scale/) explains how a limited scale helps readers follow a hierarchy across screens.

| CSS property | Default size | Use |
| --- | --- | --- |
| `--type-label` | 12 px | Category and chart labels |
| `--type-meta` | 14 px | Author, date, caption and controls |
| `--type-body` | 16 px | Descriptions and inputs |
| `--type-prose` | 18 px | Long reading and desktop answers |
| `--type-card` | 22 px | Card titles |
| `--type-section` | 28 px | Panel headings |
| `--type-page` | 32–44 px | Page headings |
| `--type-display` | 44–88 px | Homepage title with a smaller phone treatment |

## Identity and movement

Use the original [red emblem](assets/mark.svg) in the Discover link, above the wide search field, in the footer, in the browser tab and on share cards. The mark keeps its own colour. In dark mode the page brightens it against navy. Regenerate the share pages and cards together when changing the mark.

- Reserve the opening photos, search field and prompt widths before the catalogue arrives. A delayed book scan can change the number of results while someone is reading. Preserve the answer, selection, expansion and focus when the answer content is unchanged.
- Keep the Timeline label, thumb and histogram in sync during a drag. Render at most one new set of cards per animation frame and apply the final choice on release. Reuse the sorted periods until the results or filters change.
- Build recommendation and connection indexes in small idle intervals. An early visitor can finish the pending computation on demand. The order of results must remain identical at any point in that process.
- Move the selected background between Discover, Gallery and Timeline. Keep the search input, its value and the keyboard selection in place. Slide visible cards 10 px horizontally on a view change. Use the reading direction to distinguish next from previous.
- Give a tap immediate feedback. Let the next tap interrupt a menu, record or answer already in motion. Use [playMotion](motion.js) for short effects on a single element. Track effects with a separate name per interaction. Keep the active route and keyboard focus independent of animation completion.
- Use brief colour changes or small translations for secondary controls. Keep map coordinates, scan locations and long-form text stable. When a browser cannot animate a dialog leaving the top layer, return focus immediately.
- Both **Pause live tiles** and the device’s reduced motion preference stop transitions. A change to the device setting preserves the reader’s choice for this visit. Run [the motion checks](tools/check-motion.py) with both settings and repeat after any change to navigation.

## Live search

- At widths up to 680 px, pause tile motion while editing and keep the field and existing results in place. After a 350 ms pause, offer up to three English or Nepali title matches. Run a full search only on suggestion selection, a tap on the magnifying glass or keyboard submission. Wider screens retain live results and the arrow button.
- Keep one search form and one input. [The dock](dock.js) measures the form before the layout changes and animates its transform into the reserved space. Pressing Enter submits immediately and leaves the field within the grid. Move it into the dock only when the reader scrolls past it. Let composition finish before searching. A late scan-index response can fill the cache, but only the newest query can update the view.
- On phones, shrink the dock to the magnifying glass on a downward scroll. Bring it back on an upward scroll or tap. Keep the close button visible as the menu scrolls and return focus to Browse on Escape.
- Keep the search field in its opening position as the reader types and submits. From 960 px, pair a wide lead with a portrait or chart, flank the search with readings, and place a wide image below. On phones, keep the input full width between the lead and supporting tiles. Label suggestions drawn from outside the search as **Explore the archive**. Keep long text scrollable within its tile. Place citations next to their claims. Keep full reference names available when the visible label uses an abbreviation. Display page labels and scan numbers separately.
- A **Related searches** selection creates a browser history entry. Keep the six most recent preceding questions and answers in that history state. Editing or clearing starts a fresh search. Keep search text out of shared URLs.
- Render complete text in [response.js](response.js) and use the same entrance animation as catalogue tiles. Keep Devanagari characters together. Announce the result count once it changes through the [status region](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html).
- Respect the [reduced motion setting](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html) and the live tiles setting. No one has to wait for animation to finish before reading or opening a source.
- Use the same census year for text and bars. When a record is a search excerpt, label it **Top match**. Explain missing data or ambiguous dates before offering a follow-up. Keep the panels below their controls so closing a panel preserves the reader’s position.
- Keep **Results by type** in the record grid. Its counts cover the entire query and stay fixed when a filter is selected. The chart takes one tile without consuming a result or a batch slot. Omit records already featured above from the unfiltered grid unless they have separate playback, reading or scan controls. Include every matching record when filtering by type.
- When results reorder, measure the visible cards before updating the grid. [Tile motion](tile-motion.js) starts from the current position, including an interrupted slide. Fade cards that would cross another row. Wait for the next homepage photo to decode before starting its crossfade.
- Keep icon buttons named even when their labels are hidden. Check [target size and spacing](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) for every small control, including numbered points on objects.

## Choosing the next tile

Recommend a useful next record while preserving the route to its evidence. A reader can open a scan, compare two census figures, inspect an object and return to the original place with Back. The same search field and record template work throughout the visit. Saved and existing collection addresses still work as shortcuts.

On a reading trail, use the numbered list in the title to show every stop. Mark the current one with `aria-current="step"`. Previous and Next follow the editor’s sequence. Offer **All trails** at the final stop. Keep recommendations below the open record, and leave the trail controls behind when the reader follows a link outside that sequence.

| Reader action | Candidate records | What the reader sees |
| --- | --- | --- |
| Opens Explore | All distinct archive addresses, interleaved across collections using a random seed for this visit | A familiar opening mosaic, then a reading trail, census graphic, service, image, story, book and dataset. Comparative readings, museum details and an interactive timeline appear among the ordinary records. |
| Asks a question | The existing question engine, local full text and scan index | A lead answer with the available citations, the actual matches, then a labelled continuation. Applying a result filter limits the stream to matches. |
| Opens a record | Numbered stops from a [reading trail](data/trails.json), catalogue links, shared names and subjects | Four links beneath the open record, with a button for the next group when available. A trail title appears only if the entire group belongs to it. Sparse results can fall back to a clearly labelled general selection. |
| Reads on | Up to twelve most recently opened destinations in this tab | Up to six recommendations can move into the next 24 unseen tiles. Already mounted rows keep their positions. Shuffle clears these interest signals and starts another order. |

### Why use this model?

The site runs as static files. A popularity model would need click logs and would struggle with new additions. A title-only model misses links such as a gilded Bhairava mask and the festival of Indra Jatra. The [local ranker](recommendations.js) uses [content-based filtering](https://developers.google.com/machine-learning/recommendation/content-based/basics) with explicit links and a separate [diversity pass](https://developers.google.com/machine-learning/recommendation/dnn/re-ranking). It can use new records as soon as they join the catalogue. No user account, external inference service or training history is required.

1. Give direct links, administrative parents, documented service relationships and exact task phrases strong weight. Normalise Devanagari and Latin search terms. Give rarer shared terms more weight with a capped inverse document frequency, inspired by [Lucene’s term scoring](https://lucene.apache.org/core/9_9_1/core/org/apache/lucene/search/similarities/BM25Similarity.html). Weight older interest signals by their reciprocal position.
2. Exclude the open destination, duplicate illustrations, repeated titles and known aliases. Reduce the score of a collection as its representation grows. This adapts the relevance and novelty principle of [Carbonell and Goldstein](https://aclanthology.org/X98-1025/) to catalogue groups. The diversity rule applies to suggestions. A distinct historical edition remains reachable in the full feed.
3. Limit a service answer’s supporting material to service records. For example, an accession containing 102 cannot support an ambulance answer. Prefer the parent district and editorial connections for local census questions. Place suggestions outside the cited text. General navigation tiles carry an Explore label.
4. Keep one ordered set for the visit, as in [stable pagination](https://www.elastic.co/docs/reference/elasticsearch/rest-apis/paginate-search-results). A playable item and its recording notes share an address. The home stream visits each distinct address, with additional links from editorial tiles. The last batch offers another shuffle.

### Reader controls and evidence

The last twelve destinations are held in memory. Browser history keeps the current seed, position and displayed suggestions for Back. The ranking code never sends these signals to a server or saves them in a user profile. The existing Saved list and reading positions remain separate. Archive requests still fetch public files, including index shards, in the normal way.

Automatic loading can make the footer hard to reach, as the [GOV.UK pagination guidance](https://design-system.service.gov.uk/components/pagination/) explains. **Browse → Settings** includes a switch to use the explicit Load more button. Native articles stay mounted during scrolling. The button moves focus to the first new tile, Back restores the originating link and scroll margins allow room for the dock. See the [ARIA feed pattern](https://www.w3.org/WAI/ARIA/apg/patterns/feed/) and [WCAG guidance on unobscured focus](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html).

### How to evaluate changes

The [offline comparison](tools/check-recommendations.mjs) checks whether each expected link appears in the first five recommendations. On the December 2026 snapshot, the ranker returned five of five pairs and the bilingual title-overlap baseline returned zero. The pairs connect Everest with the first summit and the Sherpa community, the madal with a book, Bhairava with Indra Jatra and Kathmandu city with its district. These examples helped design the ranker. They measure regressions on known relationships. A larger independent evaluation with Nepali speakers is needed to estimate usefulness across topics.

Check success by how often readers can find the right official source, reach a relevant next record and get back to where they started. Include ambiguous words, sparse subjects, new records, sensitive service questions and coverage across provinces. Record false associations and missing evidence separately. Use synthetic or consented tasks and keep private queries out of analytics.

## Review a change

Run [the browser checks](tools/check-ui.py) and `node tools/check-security.mjs`. Run `python tools/check-ui.py --matrix` for Chromium, WebKit and Firefox at four widths. Inspect a narrow phone, a tablet, and a wide screen in both colour schemes. Try **थारूको जनसंख्या कति छ?**, **Gurung vs Magar population 2011**, a long book title and a query without matches. Open a source, follow a citation and return with Back. Check keyboard focus and repeat with reduced motion enabled.
