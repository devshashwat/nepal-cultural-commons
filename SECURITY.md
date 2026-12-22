# Security and privacy

## Report privately

Use the repository's **Security → Report a vulnerability** if the host has enabled private reporting. Otherwise contact the installation's named operator through a verified private channel. If no such channel is available, request one without publishing any sensitive detail. Do not attach credentials, private cultural information or unredacted user data. Include the version, impact, affected route and a minimal reproduction on synthetic test data. No staffed response time is promised.

Cultural concerns have their own confidential process. Choose **Contribute → Request restriction** on the installation holding the record. See [ethics and withdrawal](DATA_ETHICS.md).

## Threats and boundaries

| Risk | Control | Remaining operator responsibility |
| --- | --- | --- |
| Unauthorized publication | Pseudonymous Django sessions, CSRF tokens, password validators, role checks, atomic decisions and a database no-self-review constraint | Verify appointments and contributor mandates offline, expire privileges and secure reviewer devices |
| Disclosure through derived features | Explicit public queries for records, evidence, both ends of a link, media and revisions. Snapshots require CC0 and exclude TK labels. Responses recheck authorization before ETag reuse. Model input is limited to eligible published descriptions | Treat the database, exports and previously released files as different trust boundaries. Secure backups and remove superseded downstream copies |
| Upload abuse | JPEG and PNG only, 5 MiB and 16 million pixel limits, single-file requests, fresh JPEG encoding, private original, no arbitrary remote fetch | Terminate TLS upstream, set a hard request-body cap there, cap disk usage, patch decoders, consider isolated scanning before widening intake |
| Script, query or link injection | Escaped templates, JSON script encoding, ORM parameters, HTTPS proposal references, local script policy, anti-framing, MIME protections and CSV formula precautions | Verify references before opening them. Review approved files for consent, locations and private material |
| Brute force and overload | Per-process minute buckets based on the peer address. Login and registration share 12 POSTs, other forms 40, API reads 120, evidence queries 10, other reads 400 | Apply client-aware gateway limits. A proxy can merge clients and extra workers multiply quotas. Restrict access to the origin. No trusted forwarded client-IP header is read |
| Database compromise | Compose web account has no role administration, schema creation or superuser powers. Only the setup job uses database-owner credentials | Runtime can read private rows and change tables' contents. Isolate the database network, restrict operators, rotate credentials, monitor and back up |

## Deployment checklist

- Start from [operations](docs/OPERATIONS.md). Set exact hosts and origins, TLS, secure cookies, private keys, least privilege and upstream limits. The standalone HTTP configuration is for local use.
- Do not expose the repository, `.private`, media directory, dump, `.env`, development server or Docker socket through a file server. Never log request bodies, sensitive query strings, session cookies or model prompts. Review proxy and platform logging separately.
- Use a password manager and unique passphrases. There is no built-in MFA, email verification or public recovery. Protect elevated access with an MFA-capable gateway before running a public editorial program.
- Publish a privacy contact, review schedule and retention policy. Audit decisions and steward assignments. Database audit rows are not tamper-proof against a privileged operator. Keep any necessary offline consent records separate.
- Run tests and a restore drill before launch. Dependency updates, independent review, penetration testing by an authorized team and continuous monitoring remain operational responsibilities.
