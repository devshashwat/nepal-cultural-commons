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

## Live search

- At widths up to 680 px, pause tile motion while editing and keep the field and existing results in place. After a 350 ms pause, offer up to three English or Nepali title matches. Run a full search only on suggestion selection, a tap on the magnifying glass or keyboard submission. Wider screens retain live results and the arrow button.
- Keep one search form and one input. [The dock](dock.js) measures the form before the layout changes and animates its transform into the reserved space. Pressing Enter submits immediately and leaves the field within the grid. Move it into the dock only when the reader scrolls past it. Let composition finish before searching. A late scan-index response can fill the cache, but only the newest query can update the view.
- Provide Explore, Books, Communities, Browse and Saved on the home screen. When the field takes up the dock, move any shortcuts that no longer fit into Browse. On phones, shrink the dock to the magnifying glass on a downward scroll. Bring it back on an upward scroll or tap. Preserve access through the keyboard.
- Keep the search field in its opening position as the reader types and submits. From 960 px, pair a wide lead with a portrait or chart, flank the search with readings, and place a wide image below. On phones, keep the input full width between the lead and supporting tiles. Label suggestions drawn from outside the search as **Explore the archive**. Keep long text scrollable within its tile. Place citations next to their claims. Keep full reference names available when the visible label uses an abbreviation. Display page labels and scan numbers separately.
- A **Related searches** selection creates a browser history entry. Keep the six most recent preceding questions and answers in that history state. Editing or clearing starts a fresh search. Keep search text out of shared URLs.
- Render complete text in [response.js](response.js) and use the same entrance animation as catalogue tiles. Keep Devanagari characters together. Announce the result count once it changes through the [status region](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html).
- Respect the [reduced motion setting](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html) and the Live toggle. No one has to wait for animation to finish before reading or opening a source.
- Use the same census year for text and bars. When a record is a search excerpt, label it **Top match**. Explain missing data or ambiguous dates before offering a follow-up. Keep the panels below their controls so closing a panel preserves the reader’s position.
- Keep **Results by type** in the record grid. Its counts cover the entire query and stay fixed when a filter is selected. The chart takes one tile without consuming a result or a batch slot. Omit records already featured above from the unfiltered grid unless they have separate playback, reading or scan controls. Include every matching record when filtering by type.
- When results reorder, measure the visible cards before updating the grid. [Tile motion](tile-motion.js) starts from the current position, including an interrupted slide. Fade cards that would cross another row. Wait for the next homepage photo to decode before starting its crossfade.
- Keep icon buttons named even when their labels are hidden. Check [target size and spacing](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) for every small control, including numbered points on objects.

## Review a change

Run [the browser checks](tools/check-ui.py) and `node tools/check-security.mjs`. Run `python tools/check-ui.py --matrix` for Chromium, WebKit and Firefox at four widths. Inspect a narrow phone, a tablet, and a wide screen in both colour schemes. Try **थारूको जनसंख्या कति छ?**, **Gurung vs Magar population 2011**, a long book title and a query without matches. Open a source, follow a citation and return with Back. Check keyboard focus and repeat with reduced motion enabled.
