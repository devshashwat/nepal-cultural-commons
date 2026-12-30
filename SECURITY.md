# The Nepal Archive security and privacy

This branch serves the public, read-only archive through GitHub Pages. The earlier Django application has its own [deployment guidance](https://github.com/devshashwat/nepal-cultural-commons/blob/27a03043ab755e48ff20169f6dde1a716baef277/SECURITY.md). This site has no login, upload service or server-side database.

## Reporting a security or privacy concern

Use **Security → Report a vulnerability** on GitHub if that option is available. Otherwise request a private contact channel from the repository owner without posting details. Keep security reports, personal information, screenshots of private data and unpublished cultural material out of public issues and pull requests. An ordinary factual correction can reference the public entry and its source.

## What a visit shares

- GitHub Pages serves the site over HTTPS. The site uses no advertising or analytics scripts. Search, bookmarks and reading progress are handled in the browser. Other people using the same browser profile can see saved data. The custom domain has its own browser origin. Bookmarks, reading positions and theme preferences from the former GitHub Pages address do not transfer automatically. The Back button can restore search terms from the current browser history entry. Shared record links omit that search state.
- **About the archive → Reading privacy** clears this archive’s bookmarks and reading positions on the current device after confirmation. It leaves other sites’ storage and the browser’s history alone.
- **Available to read here** includes partner-hosted editions that open in the archive reader. The browser may contact a partner when you open one of these editions.
- Opening an external edition sends a request to its host. Hosts receive the visitor’s network address and which resource was requested. Digital Himalaya and Zenodo requests omit browser credentials and the referring page. The UC Press archive uses a sandboxed frame with scripts and popups disabled. Visiting a source or following a social sharing link takes the visitor to a separate service with its own policies.
- The site uses a document content security policy, HTTPS-only catalogue links and a no-referrer policy. GitHub Pages controls HTTP headers. HTML meta tags cannot enforce header-only features such as `frame-ancestors` or `X-Content-Type-Options`.

## Custom domain checklist

- Keep the current Pages address and the default in `tools/share-pages.mjs` while verification is pending. Leave the Pages custom domain unset and keep `CNAME` out of the publishing branch. Attaching a custom domain can redirect the existing Pages address before visitors can reach the new one.
- Before routing traffic, [verify ownership](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/verifying-your-custom-domain-for-github-pages) of `thenepalarchive.org` in the publishing owner’s GitHub Pages settings. Check the exact TXT host and value GitHub supplies against the authoritative DNS response. Some DNS editors append the zone automatically. Wait for **Verified** and retain the TXT record. Avoid wildcard or dangling records pointing to Pages.
- Plan a separate, approved cutover. Check the [Pages configuration guidance](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site) and allow for DNS caches and certificate issuance. If uninterrupted access to the original address is required, defer binding the domain to this site until a separate serving path is ready. A single Pages site does not guarantee two independently working addresses during the switch.
- Warn readers before the move. Bookmarks, reading positions and theme preferences stay on the old browser origin. Readers can download saved citations as RIS and note their reading positions before redirects start.
- Test future metadata in a disposable copy with `ARCHIVE_URL=https://thenepalarchive.org/ node tools/share-pages.mjs` and the same environment variable for `node tools/check-security.mjs`. For the eventual release, update the generator default and README site links, regenerate the pages and rerun checks without overrides. Preserve repository and source links.
- Confirm DNS and a valid certificate for each intended hostname, then enforce HTTPS. Check old links, redirects, images, share links, a local scan and a partner edition. Include paths such as `books/puma/?scan=16` and `#entry/Q6726202`. Keep the last working Pages revision and configuration for rollback. Coordinate any rollback with DNS so no record points to an unclaimed site.

## Before publishing

1. Treat everything in this branch as public, including old commits. Avoid credentials, private contact details and unpublished field notes. Check media metadata and visible details before adding files. Review publication rights and community consent separately.
2. Run `node tools/check-security.mjs` from the branch root with Node 22 or newer. This checks the catalogue, static share pages, vendor fingerprints, policy restrictions and local PDF contents. It checks the structure of the remote PDF fingerprints offline. Verify source copies independently before changing those fingerprints.
3. Obtain each PDF from the credited provider. Review the source, rights, size, page count and content before listing it. Run `node tools/pin-scans.mjs slug /path/to/reviewed.pdf` using the full file. Incomplete range captures are unsuitable. The script rejects empty blocks. Commit the manifest with any catalogue and file changes. Test a middle page and a late page on a phone.
4. The reader compares each downloaded 256 KiB block against the release’s SHA-256 manifest before handing it to PDF.js. It stops if content changes. Scripts, interactive annotations and XFA forms in PDFs are inactive in this reader. A checksum identifies an edition. It cannot guarantee that an original document is safe, protect against changes to the whole site or verify third-party HTML. The reader needs HTTPS or localhost for Web Crypto.
5. Review dependency advisories and compare vendor files against the official distribution before changing `tools/vendor-checks.json`. That file records npm package versions, archive integrity values and the SHA-256 digests of the shipped files. Leaflet's two source-map comments are omitted. Test text and image rendering, map navigation, audio and the publisher frame with the production policy enabled.

Enable security notifications, private reporting and secret push protection where available. Restrict write access to trusted maintainers and protect both publishing and source branches against force pushes and deletion. Keep account two-factor authentication and recovery methods current.
