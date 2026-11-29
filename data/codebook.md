# Codebook

This file defines every column and every coded value in `hidden-curriculum.csv`. Two reviewers reading this page should code the same term the same way. `schema.json` enforces the values. A test fails when a value appears there and not here.

## The thesis in one line

Americans carry a picture in their heads before they meet the software term. The picture teaches them the meaning for free. Everyone else memorizes.

The dataset stores the picture, what it teaches, what an outsider sees instead, and the measured gap between the two groups.

## Files

- `hidden-curriculum.csv`: one row per term. The master file.
- `annotations.csv`: one row per annotator per term. Feeds the measured columns.
- `schema.json`: column order, types, coded values, required fields.

## Identity

| Column | Definition |
|---|---|
| `term_id` | Stable ID. Domain prefix plus three digits, e.g. `SPORTS-004`. Never reused. |
| `term` | The word or phrase. Variants share a row, separated by a slash: `lint/linter`. |
| `status` | Where the term stands on the review line. See below. |
| `domain` | One of the 13 domains. Domains 1 to 12 name where the picture comes from. Domain 13, AI and Machine Learning, names a field of use; the source of the picture goes in `subdomain`. |
| `subdomain` | Optional finer source: Football, Cold War, Roads. |
| `domain_id` | Number of the domain, 1 through 13. |
| `term_type` | What kind of word it is. See below. |

**`status`**

- `validated`: passed the automated gate and a maintainer review against the three inclusion criteria.
- `candidate`: documented in the paper's appendix or proposed, not yet reviewed. Carries a source and a meaning only.
- `rejected`: reviewed and excluded. The row stays, with a `reject_reason`, so the decision is visible.

**`term_type`**

- `technical_term`: names a concept in code, systems, or tooling. Example: sandbox, garbage collection.
- `tool_name`: the name of a product or project. Example: Homebrew, Rancher.
- `workplace_idiom`: used in meetings and documents, not in code. Example: punt, elevator pitch.

## The mental model

This block is the contribution of the dataset.

| Column | Definition |
|---|---|
| `source_image` | The picture an American already has. One sentence. Describe the scene, not the software. |
| `image_teaches` | The inferences the picture gives for free. Short phrases separated by semicolons. Each phrase must be true of the picture and true of the software meaning. |
| `software_meaning` | The technical or business meaning. |
| `outsider_reading` | What a developer raised outside the United States pictures on first contact. |
| `outsider_reading_type` | Why the term fails for the outsider. See below. |
| `lost_connotation` | What still does not transfer after the outsider memorizes the definition: tone, judgement, social signal. |
| `acquired_through` | How an American got the picture. One or more values, separated by semicolons. See below. |
| `insider_transparency` | The author's estimate of how much of the software meaning an American guesses from the picture alone. See below. |
| `bridge_note` | One or two sentences giving an outsider the picture and the meaning together. Written to be shown next to the term by a teacher, a document, or an AI system. |
| `neutral_alternative` | A plain replacement, if one exists. |
| `mental_model_status` | Review state of this block. See below. |

**`outsider_reading_type`**

- `opaque`: no picture at all. The word is a sound. Example: grok, shebang.
- `misleading`: a different, wrong picture. Example: punt (a boat), Hail Mary (a prayer).
- `literal`: the right object, without the connotation. Example: sandbox (a box of sand), roadmap (a map of roads).

**`acquired_through`**

- `childhood`: play, toys, family life before school age and in early school years.
- `household`: appliances, chores, home maintenance.
- `sport`: playing or watching American football, baseball, basketball, and other sports.
- `daily_life`: driving, shopping, eating out, ordinary adult routines.
- `tv_film`: television, films, news coverage.
- `school_history`: American history and civics as taught in school.
- `workplace`: learned on the job in American offices.
- `subculture`: hacker, science fiction, or internet culture. Not general knowledge, even inside the United States.

**`insider_transparency`**

- `high`: an American who never met the software term guesses the meaning from the picture. Example: sandbox, punt.
- `medium`: the picture helps, with a hint. Example: lint, sunset.
- `low`: the picture does not help an American either. The term is jargon for everyone. Example: grok, foo/bar. These terms do not support the thesis and are reported separately.

**`mental_model_status`**

- `draft`: the block is filled in and waiting for the author's review. Treat it as provisional.
- `confirmed`: the author reviewed the block. Every column in it must be filled.
- empty: the block is not written yet.

## Evidence

| Column | Definition |
|---|---|
| `origin_confidence` | How solid the claimed origin is. See below. |
| `origin_source` | A dictionary, paper, or primary source for the origin. |
| `where_it_appears` | Tools, frameworks, and settings where the term is used. |
| `usage_example` | A real quotation or link showing the term in professional use. |

**`origin_confidence`**

- `attested`: a named source documents the origin.
- `popular_association`: Americans connect the term to this picture today; first coinage is undocumented or different. The barrier claim depends on the association, not the coinage.
- `disputed`: sources disagree, or the origin predates or lies outside American culture.

## Inclusion criteria

Each is `yes` or `no`. A term needs three `yes` answers to be `validated`.

| Column | Question |
|---|---|
| `is_metaphor` | Is the term a metaphor, not a literal description or an invented word? |
| `is_american_specific` | Does the picture belong to American life specifically, and not to English-speaking or global culture in general? |
| `in_active_use` | Is the term in professional use today? |

A validated row with a `no` here is a flag for review. The validator lists these in its review queue.

## Classification and measurement

| Column | Definition |
|---|---|
| `layer_1` | `yes`: opaque to all non-Americans, including native English speakers from the UK, Australia, and South Africa. `no`: a barrier for non-native English speakers only. This is the author's classification until annotations exist. |
| `n_annotators` | Number of people who answered the guessing task for this term. |
| `guess_rate_us` | Share of annotators raised in the United States who picked the right meaning with no definition shown. 0 to 1. |
| `guess_rate_non_us` | The same share for annotators raised elsewhere. |
| `intuition_gap` | `guess_rate_us` minus `guess_rate_non_us`. The measured American advantage for this term. |

The four measured columns are computed from `annotations.csv`. Nobody types them by hand. The validator rejects values in them while the annotations file is empty.

## Review trail

| Column | Definition |
|---|---|
| `reject_reason` | Why a rejected term was excluded. Required for `rejected` rows. |
| `notes` | Open questions for the reviewer. |
| `contributor` | Who documented the term. |
| `source_citation` | "Original research", "Paper Appendix A", "Community contribution", or a citation. |
| `review_state` | Where the row stands in the full review that began in November 2026. See below. |
| `reviewed_by` | Who reviewed the row. |
| `reviewed_on` | Review date, YYYY-MM-DD. |

**`review_state`**

- `unreviewed`: no human reviewer has judged the row yet. Every row started here on 2026-11-29, validated terms included. Cells in an unreviewed row are drafts. An AI assistant wrote many of them.
- `in_review`: at least one reviewer has answered; the author has not decided.
- `reviewed`: the author read the reviews and settled the row.

`status` and `review_state` answer different questions. `status` says whether the term belongs in the dataset. `review_state` says whether people other than the author have checked the row.

## Review files

- `reviews.csv`: one row per reviewer per term per question. Imported from review workbooks by `scripts/import-reviews.py`.
- `reviewers.csv`: one row per reviewer. Country, first language, years in the United States. A name appears only when the reviewer gave one for credit.
- `agent-review.csv`: doubts raised by an automated first pass. Leads for human reviewers, not verdicts.

| Question in `reviews.csv` | Answers |
|---|---|
| `picture_ok` | Is `source_image` the picture Americans have? agree, disagree, not sure |
| `teaches_ok` | Does the picture teach the meaning? agree, disagree, not sure |
| `meaning_ok` | Is `software_meaning` right? agree, disagree, not sure |
| `outsider_ok` | Is `outsider_reading` what an outsider reads first? agree, disagree, not sure |
| `origin_ok` | Is the claimed origin right? agree, disagree, not sure |
| `american_specific` | Is the picture American, not global? yes, no, not sure |
| `keep` | Keep the term? keep, cut, not sure |
| `first_reading` | Free text: what the reviewer thought the term meant the first time |
| `comment` | Free text |

## Annotations file

| Column | Definition |
|---|---|
| `term_id` | The term judged. |
| `annotator_id` | An anonymous ID. No names, no emails. |
| `country_raised` | Country where the annotator grew up. |
| `first_language` | The annotator's first language. |
| `years_in_us` | Years lived in the United States. 0 for none. |
| `guessed_meaning` | The option the annotator picked. |
| `guessed_correctly` | `yes` or `no`. |
| `annotated_on` | Date, YYYY-MM-DD. |
