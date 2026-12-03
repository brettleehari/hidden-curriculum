# The Hidden Curriculum of Software Engineering

American cultural metaphors embedded in software terminology, documented as an open dataset.

## The Problem

Software engineering terminology borrows from American sports, food culture, military history, car culture, household items, frontier mythology, and Silicon Valley slang. These terms feel transparent to Americans. They create barriers for every developer raised outside the United States.

This is a cultural problem before it is a linguistic one. A British developer does not know American football. An Australian does not connect "grandfathered" to post-Civil War voting laws.

The dataset uses a two-layer model:

- Layer 1, cultural. The term is opaque to all non-Americans, including native English speakers from the UK, Australia, and South Africa.
- Layer 2, linguistic. The barrier compounds for non-native English speakers.

Nobody is wrong here. A speaker believes the word is plain English and does not notice the picture behind it. A listener who learned English from textbooks hears an ordinary word and does not ask. Vocabulary follows the business, so the same would happen in reverse wherever an industry and its buyers concentrate. The goal is not to judge. It is to mark the pictures so both sides understand each other.

## Resources

- Site: https://brettleehari.github.io/hidden-curriculum/
- Dataset mirror: https://huggingface.co/datasets/brettleehari/hidden-curriculum
- Paper: https://brettleehari.github.io/hidden-curriculum/paper/The_Hidden_Curriculum.pdf (source in `paper/`)
- Author: Hariprasad Sudharshan

## One Source of Truth

`data/hidden-curriculum.csv` is the master file. One row per term, validated and in review together. Every other artifact is generated from it. Nothing downstream is edited by hand.

```
                    data/hidden-curriculum.csv
                    (the only file a person edits)
                               |
              a change lands on main (approved issue or merged PR)
                               |
                   validate.js: the health gate
                               |
        +----------------------+----------------------+
        |                      |                      |
  csv-to-json.js        sync_huggingface.py     build-paper.js
        |                      |                      |
  Story site             HuggingFace dataset     Paper tables,
  (for people)           (for machines)          appendix, PDF
  GitHub Pages                                   (published with the site)
```

- **For people:** the site tells each term as a six-step story: the picture, what it teaches, the software meaning, what everyone else sees, what stays lost, the bridge.
- **For machines:** HuggingFace serves the same rows as a typed table. `data/schema.json` lists the columns. `data/codebook.md` defines every coded value.
- **For the paper:** counts in the prose are tokens and the tables are data blocks in `paper/paper.src.md`. `scripts/build-paper.js` fills them from the master file.

The pipeline is event driven. A push touching `data/` starts the gate, the site build, the mirror sync, and the paper build. Contributors change the CSV only. On merge, a workflow regenerates the committed copies of the derived files.

Current counts live in the [dataset card](huggingface/README.md). They regenerate on every change.

## The Review Line

Contributions arrive as pull requests against the master CSV. See [CONTRIBUTING.md](CONTRIBUTING.md).

Contributors without a GitHub account email arivu.ai.org@gmail.com: a filled review workbook, or a term row built by the site form. A maintainer uploads it for them, and it passes the same gate. The site has no server and no upload endpoint.

```
Contributor fills the form on the site
  the form writes the CSV row; new terms enter as "candidate"
        |
        v
Pull request (GitHub web editor makes the fork)
        |
        v
Validate Dataset check
  schema, coded values, domains, duplicates
  change report: rows added, changed, removed
  blocks deleted rows and hand-edited measurement columns
        |
        v
Maintainer review
  three inclusion criteria; status moves to "validated" when all hold
        |
        v
Merge to main  (the event everything else follows)
        |
        +--> story site rebuilds, with the paper PDF
        +--> HuggingFace mirror syncs
        +--> generated files in the repo refresh
        |
        v
Weekly health check
  master CSV valid, mirror identical to master, site serving
  opens an issue on any failure
```

Nothing reaches the site, the mirror, or the paper without passing `scripts/validate.js`.

Submission through GitHub issues is built and switched off. Set the repository variable `ISSUE_SUBMISSIONS` to `on` and move the template back from `.github/ISSUE_TEMPLATE_disabled/` to reopen it.

### Inclusion criteria

1. The term is a metaphor, not a literal description.
2. The origin traces to a specific American cultural domain.
3. The term is in active professional use.

### What the gate checks

- All required fields present, with minimum detail
- `affects_all_non_americans` is yes or no
- Domain is one of the 13, and `domain_id` and the `term_id` prefix agree with it
- No duplicate IDs, no duplicate terms (slash variants count: lint and lint/linter collide)
- Every coded value is in the codebook; a confirmed mental model is complete
- No spreadsheet formula characters, control characters, or oversized fields

## The Review Round

Every row is open for review, validated terms included. `review_state` tracks it.

```
master CSV  ->  review workbook (Excel, on the site)  ->  reviewer fills it in
                                                              |
data/reviews.csv  <-  scripts/import-reviews.py  <-  workbook emailed back
```

1. Reviewers download the workbook from the site. No account needed.
2. They answer for the terms they know and email the file to arivu.ai.org@gmail.com. The address is set once, in `site/src/config.js`. The site and the workbook both read it from there.
3. The maintainer runs `python3 scripts/import-reviews.py filled.xlsx`. Add `--dry-run` to preview.
4. Commit `data/reviews.csv` and `data/reviewers.csv`. Never commit the workbook or the email: they hold the reviewer's details. `.gitignore` blocks `*.xlsx`.

A term row arriving by email goes in as a pull request opened by the maintainer, with the sender in `contributor`.

Importing a second file from the same reviewer replaces their earlier answers.

### The author's daily batch

The author settles every row, 10 to 30 a day.

```bash
python3 scripts/daily-review.py --count 20                  # writes review-today.xlsx
python3 scripts/daily-review.py --apply review-today.xlsx   # writes decisions to the master CSV, runs the gate
python3 scripts/daily-review.py --status                    # rows settled, days left
```

Each row gets a decision: validate, candidate, or reject with a reason. Corrected cells go back to the master file. Settled rows carry `review_state` `reviewed`, the author's name, and the date. Validated terms come first, then the candidates the machine pass kept, then the unsure ones, then the proposed cuts.

`data/agent-review.csv` holds the doubts an automated first pass raised on every row. The workbook shows them on a separate sheet so reviewers answer first.

## Run It Locally

```bash
node scripts/validate.js                 # health gate
node --test scripts/test/pipeline.test.js
node scripts/validate.js --queue         # the maintainer's review queue
node scripts/csv-to-json.js              # regenerate site data and the dataset card
node scripts/build-paper.js              # regenerate the paper from the data
scripts/build-paper-pdf.sh               # paper PDF (needs pandoc and Chrome)
cd site && npm ci && npm run dev         # site at localhost:5173
```

Review a submission offline:

```bash
node scripts/issue-to-csv.js --check --file issue.json
```

## Maintainer Guide

1. Open the pull request. Read the change report in the summary of the "Validate Dataset" check.
2. Check the three inclusion criteria.
3. Edit the row in the pull request if needed. To validate a term, set `status` to `validated`; the check then requires the full record.
4. Merge. The term appears on the site, on HuggingFace, and in the paper within a few minutes.

`node scripts/validate.js --queue` lists every open review question in the dataset.

One-time setup for a new repository: add an `HF_TOKEN` secret with write access to the HuggingFace dataset, and set GitHub Pages to deploy from GitHub Actions.

## Dataset Schema

The thesis: an American meets a software term and a picture is already there. The picture teaches the meaning for free. Everyone else memorizes. The schema stores both sides.

| Group | Columns |
|---|---|
| Identity | term_id, term, status, domain, subdomain, domain_id, term_type |
| Mental model | source_image, image_teaches, software_meaning, outsider_reading, outsider_reading_type, lost_connotation, acquired_through, insider_transparency, bridge_note, neutral_alternative, mental_model_status |
| Evidence | origin_confidence, origin_source, where_it_appears, usage_example |
| Inclusion criteria | is_metaphor, is_american_specific, in_active_use |
| Classification and measurement | layer_1, n_annotators, guess_rate_us, guess_rate_non_us, intuition_gap |
| Review trail | reject_reason, notes, contributor, source_citation, reviewed_by, reviewed_on |

Full definitions with examples: [data/codebook.md](data/codebook.md). The measured columns are computed from `data/annotations.csv` and stay empty until annotation runs.

### Domains

| ID | Prefix | Domain |
|----|--------|--------|
| 1 | SPORTS | American Sports |
| 2 | BIZ | Silicon Valley Business |
| 3 | MIL | Military and Cold War |
| 4 | FOOD | American Food Culture |
| 5 | CAR | American Car Culture |
| 6 | HOUSE | American Household |
| 7 | FRONTIER | Wild West and Frontier |
| 8 | POP | American Pop Culture |
| 9 | TRADE | American Industrial Trades |
| 10 | CYBER | Cybersecurity |
| 11 | HACK | American Hacker Subculture |
| 12 | SLANG | American Slang |
| 13 | AI | AI and Machine Learning |

Domains 1 to 12 name where the picture comes from. Domain 13 names a field of use, added because AI vocabulary is growing fast. Its terms record the source of the picture in `subdomain` (Casino, Toys, Cold War, and so on).

## Benchmark

`benchmark/` holds the Cultural Disclosure index (CDi). It measures whether a language model names the American origin of a term or presents the term as universal. It reads the master CSV. See [benchmark/README.md](benchmark/README.md).

## Citation

```
Sudharshan, H. (2026). The Hidden Curriculum of Software Engineering:
How American Cultural Metaphors Shape Global Technical Vocabulary
and Why AI Is Making Them Invisible.
```

## License

CC BY 4.0 for data. MIT for code.

Built by an independent researcher. Open source. Contribute freely.
