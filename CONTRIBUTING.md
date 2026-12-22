# Contributing to Nepal Cultural Commons

**For a correction or a request to restrict or remove material**, open `/contribute/` on the site hosting the record. These options work without an account. Give the record title and the minimum information needed to act. Keep the receipt. Do not post sensitive details in a public issue.

अभिलेख सच्याउन, पहुँच सीमित गर्न वा सामग्री हटाउन **योगदान** पृष्ठबाट अनुरोध गर्न सकिन्छ। खाता चाहिँदैन। अनुरोधमा गोप्य विवरण नलेख्नुहोस्।

Read the [code of conduct](CODE_OF_CONDUCT.md) and [consent policy](DATA_ETHICS.md) before contributing.

## Add knowledge or a translation

1. Search existing names and alternative spellings. If a record exists, open it and suggest an edit, another name, a sourced statement or a relationship. Otherwise, propose a new record. You may register under a pseudonym.
2. Give a public HTTPS source for each proposal. Identify the relevant page, period, location or community perspective where safe. Preserve original spellings and mark uncertainty. If sources disagree, propose a separate statement with its own evidence.
3. Confirm that the people represented authorize the intended public use. Keep proof privately with the custodian. Read the [content terms](DATA_LICENSES.md) first. Withhold anything that needs narrower permissions.
4. Submit through the site. You can discuss or withdraw pending proposals from your account. A separate authorized reviewer decides whether to publish. See [editorial operations](docs/EDITORIAL.md).

Photographs must be still JPEG or PNG files up to 5 MiB and 16 megapixels. Remove location metadata, check the visible scene for private details, and supply the creator’s chosen public credit. Never upload consent documents or archival files obtained through restricted access.

## Change the software

Follow `README.md` to install the project in a development environment. Work on a focused branch. Describe the problem, the change and how to verify it. Include migrations for model changes and update the [API guide](docs/API.md) and [OpenAPI document](public/openapi.json) when the public interface changes.

Run these checks from the project root with the development environment active.

```sh
python manage.py check
python manage.py makemigrations --check --dry-run
python manage.py test
```

For interface changes, check English and Nepali, a narrow screen, keyboard access, loading failures and empty results. For visibility or licensing changes, test restricted data directly through URLs, API responses, map markup, downloads and media requests. Use isolated test data. Include no account information in screenshots.

Open a pull request with test results and any limitations. Original software contributions are accepted under [Apache 2.0](LICENSE). Preserve third-party notices. Keep secrets, database copies, raw collections, private notes and user uploads out of Git, including prior commits.

## Propose a source

Document the institution, checked URL, scope, terms and item-level rights in the [source register](DATA_SOURCES.md) and [JSON registry](data/sources.json). Explain the benefit to the custodians. Include a review and withdrawal procedure. An adapter needs offline tests for permission checks, rate limits, normalization, duplicates and re-imports. Keep proposed material out of release data until reviewed.

For vulnerabilities, use the private reporting instructions in `SECURITY.md`. See [governance](GOVERNANCE.md) for decision and appeal routes.
