// Run with Node.js 20+ or adapt the async iterator for a same-origin browser.
const host = process.env.NCC_URL || "http://127.0.0.1:8000";

async function* records(q) {
  let path = "/api/search/?" + new URLSearchParams({ q, page_size: "20" });
  while (path) {
    const response = await fetch(new URL(path, host));
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const page = await response.json();
    yield* page.results;
    path = page.next;
  }
}

for await (const item of records(process.argv[2] ?? "नेपाल")) {
  console.log([item.id, item.name, item.license, item.url].join(" • "));
}
