# Editorial operations

The Commons keeps a private queue separate from the public catalogue. A successful submission records a proposal and an audit event. A successful approval writes the catalogue changes, revision and decision in one database transaction. Contributors can discuss or withdraw pending proposals. They can never approve or decline their own work, including when they hold administrator privileges.

## Open a desk

1. Migrate and seed the database. The seed creates the community source used for new records.
2. Register pseudonymous accounts at `/register/`. Use a password manager. Email addresses and legal names are unnecessary. Change passwords at `/password/`. There is no automated recovery. After confirming identity offline, an operator can use Django's interactive `changepassword` command.
3. Verify appointments, mandates, conflicts of interest and the scope of community representation offline. Keep a private, signed record of who authorized each appointment, including its expiry. Grant only the roles required. Replace the example names and identifier below with authorized accounts and the relevant record.

```sh
python manage.py commons_access curator reviewer
python manage.py commons_access archivist institutional_editor
python manage.py commons_access safety moderator
python manage.py commons_access coordinator administrator
python manage.py commons_access custodian steward --entity RECORD_ID
python manage.py commons_access curator reviewer --revoke
```

Only a server operator can run this command. Web registration cannot grant privileges. The administrator group has all **editorial** permissions. Django superusers also have editorial privileges. Check memberships periodically, remove expired roles with `--revoke` and review decisions for conflicts.

| Access | Permitted tasks |
| --- | --- |
| Visitor | Report inaccuracies and request restriction or removal without an account |
| Contributor, any active account | Submit cited records, name translations, description edits, alternate claims, relationships or photographs. Discuss and withdraw own pending work |
| Reviewer | Review textual changes, relationships and inaccuracy reports |
| Institutional editor | Reviewer powers plus photograph review |
| Moderator | Review reports, restrictions and removals |
| Administrator | All editorial queues |
| Steward | Immediately suspend a designated record through a restriction request |

## Work a proposal

- Choose a task at `/contribute/`. Start from a record with `/contribute/?entity=RECORD_ID`. Use a sourced statement for additional accounts, interpretations or citations. Keep the scope of each claim explicit. Description changes create a cited statement and revise the summary. Language-specific names preserve earlier spellings.
- Check the private queue at `/review/` routinely. There are no outbound email notifications. Open each proposal to see evidence, history and discussion. Notes are visible to the submitter and reviewers with the corresponding role. Avoid private personal details, named complaints or restricted knowledge in these notes.
- Treat contributed URLs as untrusted. The application validates syntax without fetching them. Verify the original institution, page, date and claim in a safe browsing environment. Check the actual language with a speaker. Confirm licensing and cultural permission separately, including the scope of consent and whether the contributor can represent those involved.
- Record a decision reason. Decline duplicates, unsafe disclosures and material whose consent, rights or meaning remain unclear. Ask for a new submission when changes are necessary. A stale description edit or a link to a newly hidden record cannot be published. An accepted inaccuracy report acknowledges the report. Submit the correction separately with evidence.
- Public revisions identify the change category and applicable evidence. User account identifiers, comments, reasons and original submission files remain private. Editorial review does not imply community endorsement.

## Permission and files

The `open-v1` acknowledgement covers preservation and public reuse, including adaptation and commercial copying. Approved text and metadata use CC0 1.0. Approved photographic copies use CC BY 4.0 with public credit. Existing copies cannot be recalled. A form checkbox records an attestation. Keep independently checked consent records under community control outside the application. Decline proposals requiring narrower permissions. A Local Contexts URL must point to a community-issued label. Confirm this directly with its issuer before approval. The Commons cannot issue labels.

Only still JPEG and PNG uploads up to 5 MiB and 16 megapixels are accepted. Remove embedded location data before submission. Randomly named originals stay in private storage. The service decodes the file, applies orientation, flattens transparency, resizes it to at most 1,800 pixels on either axis and writes a fresh JPEG without embedded metadata. Check visible content for private or identifying details. Pending previews are limited to the author and authorized editors. Publication rechecks the record and media permissions at request time. Never map `MEDIA_ROOT` to a static or public server. Restrict filesystem permissions, cap request bodies at the proxy, patch Pillow, enforce quotas and scan private originals in isolation before archival use. There is no automated malware scanner.

## Restrictions and removal

1. Use `/contribute/?action=restrict` for a protective hold or `/contribute/?action=remove` for withdrawal from publication. Share only enough information to identify the concern. Visitors receive a private case reference. Anonymous requests cannot be tracked online.
2. Prioritize these requests. A signed-in designated steward's restriction immediately hides the record and dependent public resources. Other requests need moderator action. An approved restriction sets access to restricted. Removal sets access to private. No web decision, including a decline, lifts an existing hold.
3. Confirm disappearance from the record URL, related links, map, API, media and current exports. Check independently authored records for indirect disclosures, purge downstream caches and coordinate with institutions and any dataset recipients. Previously distributed public copies require separate follow-up.
4. A non-public record remains in the database for investigation. The interface does not erase storage or backups. Agree on any required deletion, retention or restoration with custodians. An operator must act on originals, derivatives, proposal notes and backups under that policy. Preserve a minimal audit trail. Review and reapply holds before serving any restored backup. Do not restore publication without renewed authorization.

## Verification

```sh
python manage.py test tests.test_editor
```

The tests use an isolated database and temporary media. They exercise real HTTP form posts, CSRF, session changes, role revocation, forged target IDs, self-review, stale decisions, linked evidence, private discussion, takedowns, upload validation and immediate withdrawal of access.
