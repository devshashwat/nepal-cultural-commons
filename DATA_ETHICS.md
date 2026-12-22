# Community authority, consent and withdrawal

The Commons is a limited public catalogue. An open license can settle a copyright question while leaving privacy, safety, cultural authority and consent unresolved. Any of these issues can justify withholding a record. This policy applies to contributors, reviewers and operators, including when a source is already online.

## Request a correction, restriction or removal

1. On the deployed site, open **Contribute** at `/contribute/`. Choose **Report an inaccuracy**, **Request restriction** or **Request removal**. These requests work without an account. Select the affected public record. Include the media title if needed.
2. Give the least information necessary. For example, explain that an image needs a community review. Do not describe a protected ceremony, attach an identity document, identify someone else, or paste secret links. A report goes to the private review queue. Never use public GitHub issues for confidential reports.
3. Retain the request reference. Signed-in authors can follow their proposal and participate in its private discussion while it is pending. A guest receipt is a reference only. It does not provide access to the case or enable a private reply. A signed-in steward assigned to a record can immediately take it out of public view by requesting **restriction**.
4. An authorized reviewer can acknowledge an inaccuracy report. A separate, sourced proposal corrects the catalogue. A moderator or administrator can approve a restriction or removal. Restriction hides the record. Removal sets its access to private. Neither operation physically erases source files, historical backups or previous downloads.

A hosted instance needs a named, monitored community contact and a non-web route for people who cannot use the form, need interpretation, or need to dispute an earlier decision. Publish these locally before inviting field submissions. Share a case reference with that contact through an agreed private channel. Operators must never require proof of caste, ancestry or identity documents to flag a risk.

## Before any collection

Start with a conversation in the participant’s preferred language. Invite the people whose knowledge or likeness would be involved to decide what should stay undocumented. Identify the relevant cultural authorities through local deliberation. Invite dissenting voices and recognize overlapping authority. An institution, a platform account or one individual cannot grant rights on behalf of everyone.

Use the [CARE Principles for Indigenous Data Governance](https://www.gida-global.org/careprinciples) to make decisions that participants can revisit.

| Principle | Decision to record with participants |
| --- | --- |
| Collective benefit | What need does documentation meet? Who will receive copies, translation, payment or training? |
| Authority to control | Who may record, interpret, restrict and authorize each use? How will successors be recognized? |
| Responsibility | Who maintains preferred spellings, shares results, responds to concerns and pays the costs of review? |
| Ethics | Who could be harmed now or later, including by links, location inference or machine processing? When will permission be reviewed? |

Give each participant a genuine option to refuse without losing access to services. Separate permission for recording, local custody, transcription, translation, attribution, public display, downloads, commercial adaptation and machine use. Explain that worldwide public copies can persist and be recombined. Check comprehension with a concrete example of reuse. Revisit consent after editing and before every material change in purpose.

Store the agreed authority, scope, chosen credits, review date, withdrawal route and evidence of permission with the designated local custodian. Agree on an accessible format, including an oral process when appropriate. Restrict access to consent evidence, set a retention period and give participants a copy. Keep signatures, phone numbers, identification papers and private recordings out of public citations, repository history and review notes.

## Publication boundary

The current contribution flow accepts material approved for open release. The form records a versioned consent attestation. This is a contributor’s statement. An editor must still check the scope of permission with the custodian outside the application. Never infer that historical imports carry a new fieldwork consent record.

- Approved original text and metadata enter the public catalogue under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Approved contributed photographs use [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Existing third-party works retain their licenses. See [data licenses](DATA_LICENSES.md).
- A contributor who cannot authorize those uses should withhold the material. Seasonal, ceremony-specific, gender-limited, community-only and time-limited uses require a separate custodial arrangement. A pending queue is unsuitable for storing such material. A source link can itself reveal protected knowledge.
- Never solicit private lineage or individual caste details, genetic information, personal contact details, accounts of vulnerable individuals, identifiable children, medical histories, private rituals or confidential locations. Keep sensitive coordinates out of URLs, EXIF, descriptions, indirect links and files. Where a broader place is safe, use only that approved place. Omit location entirely when a wider area still creates risk.
- Remove location and device metadata before uploading. The application keeps each uploaded original private. It prepares a resized copy at submission and makes the copy public only after approval. Check visible clues such as faces, addresses, inscriptions and landmarks. Keep evidence of permissions for photographer, subject and relevant collective interests separate.
- Record the source language and preferred spelling. Preserve differing accounts with speaker-approved attribution, context, period, uncertainty and sources. Distinguish interpretations from observations. Do not convert a language relationship or historical place association into identity, membership or territorial ownership.
- Keep machine output outside the verified record. A translated interface, generated wording or a match to an external database is insufficient evidence of human review. Exclude sensitive and restricted content from model prompts, training, embeddings and all suggestion services.

## Community stewardship and labels

[Mukurtu’s cultural protocols and community records](https://mukurtu.org/about/) provide a useful precedent for differing interpretations and changing access. Here a steward can suspend public access to an assigned record. This release does not implement a separate community reading room, seasonal schedules, inherited group permissions or a binding resolution of competing authority.

Verify a steward’s mandate through the community’s own process. Confirm the account privately with the nominated person. Agree a review date, a replacement process, who else may request a hold and a route for appeal. An operator can grant or revoke the scoped role with the following commands.

```sh
python manage.py commons_access "$ACCOUNT" steward --entity "$RECORD_ID"
python manage.py commons_access "$ACCOUNT" steward --entity "$RECORD_ID" --revoke
```

The role conveys no approval or restoration power. Record the appointment and periodically recheck it outside the public catalogue. A declined or withdrawn request cannot lift a steward hold.

Only an authorized community can determine an appropriate [Local Contexts Traditional Knowledge Label](https://localcontexts.org/labels/traditional-knowledge-labels/). The new-record form can carry an approved public reference and a community credit. Confirm the precise project, authority and public visibility with the community. Verify the target manually even if the hostname is recognized. Never assign a Label based on a keyword or a researcher’s interpretation. Do not replace community language with generic text. A Label communicates obligations and does not itself grant copyright permission or enforce access.

The implementation stores a link. It does not synchronize the Hub or certify that a Label is current. Reconfirm changes and withdrawal manually. Follow the [Hub agreements](https://localcontexts.org/hub-agreements/) and [display guidance](https://localcontexts.org/support/api-guide/v2/) before integrating official assets. Keep both titles and the customized description accessible, preserve the community’s language, and never alter an icon. Withhold records when their terms conflict with open publication.

## Reviewer and operator response

The following steps require people. Record only minimal administrative facts in the private audit trail.

1. **Triage promptly.** Treat credible threats to safety, restricted knowledge, rights or consent as urgent. Suspend publication first. Avoid circulating the allegation. A moderator can approve a hold without waiting for the underlying dispute to be resolved. Escalate a conflict of interest to another qualified person. The system blocks self-approval.
2. **Check exposure.** Verify the affected record, images, related records, citations, alternate names, direct URLs, maps, API results, revision history, public downloads and search. Hide linked records independently where their wording could reveal the same information. Purge caches, derived files and indexes where applicable. Pause reimports and exclude the affected item from future builds.
3. **Coordinate with custodians.** Confirm safe channels for discussion. Ask which details can be corrected, generalized, withheld or erased. Consult affected individuals separately from institutions where appropriate. Give parties a chance to offer distinct accounts without disclosing another party’s identity.
4. **Follow through.** Record the decision and rationale privately. Communicate safe outcomes when a channel exists. Offer reconsideration by an uninvolved reviewer. Restoration needs renewed authorization, a separate operator action and a repeat exposure check. Never restore by default after a dispute.
5. **Address retained copies.** Record retention and disposal obligations for private originals, rejected uploads, accounts, reviewer notes, access logs and backups. Limit operator access and encrypt storage and backups. Schedule deletion where appropriate. After a restore, reapply all later restrictions before serving traffic. Contact mirrors or downstream custodians when appropriate. A public Git release or a valid open license can leave copies beyond the operator’s control.

The application provides review and access controls. It cannot recall downloads, remove upstream material, enforce downstream behavior or automatically purge Git history and backups. A publication decision must account for those limits.

## Starting a documentation partnership

Invite community organizations to design a small, paid, locally directed pilot before fieldwork. Start with a public description selected by its custodians. Test spelling, oral review, credit, return of copies and a simulated withdrawal in a private staging environment. Agree on local custody and success measures with participants, then publish only what they explicitly release. Evaluate success by benefit and ability to exercise control, including decisions to withhold material. See [the source register](DATA_SOURCES.md) for the national inventory initiative and potential institutional contacts.
