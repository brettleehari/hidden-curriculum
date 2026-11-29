# The Hidden Curriculum of Software Engineering

American cultural metaphors embedded in software terminology, documented as an open dataset.

## The Problem

Software engineering terminology borrows from American sports, food culture, military history, car culture, household items, frontier mythology, and Silicon Valley slang. These terms feel transparent to Americans. They create barriers for every developer raised outside the United States.

This is a cultural problem before it is a linguistic one. A British developer does not know American football. An Australian does not connect "grandfathered" to post-Civil War voting laws.

The dataset uses a two-layer model:

- Layer 1, cultural. The term is opaque to all non-Americans, including native English speakers from the UK, Australia, and South Africa.
- Layer 2, linguistic. The barrier compounds for non-native English speakers.

The goal is not to judge. It is to make invisible cultural assumptions visible.

## Resources

- Site: https://brettleehari.github.io/hidden-curriculum/
- Dataset mirror: https://huggingface.co/datasets/brettleehari/hidden-curriculum
- Paper: https://brettleehari.github.io/hidden-curriculum/paper/The_Hidden_Curriculum.pdf (source in `paper/`)
- Author: Hari Prasad Sudharsan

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

The pipeline is event driven. A push touching `data/` starts the gate, the site build, the mirror sync, and the paper build. A check in `validate.yml` fails any pull request whose derived files are out of step with the master file.

Current counts live in the [dataset card](huggingface/README.md). They regenerate on every change.

## The Review Line

```
Contributor submits a term (site form or GitHub issue form)
        |
        v
Triage (triage-submission.yml)
  automated review: required fields, minimum detail, domain, duplicates
  label: ready-for-review, needs-changes, or duplicate
        |
        v
Maintainer review
  three inclusion criteria, then the "approved" label, then close the issue
        |
        v
Process (process-approved.yml)
  gate runs again, term gets an ID, row lands in the master CSV,
  full dataset is validated, candidate backlog shrinks
        |
        v
Site rebuilds, HuggingFace mirror syncs
        |
        v
Weekly health check (health-check.yml)
  master CSV valid, mirror identical to master, site serving
  opens an issue on any failure
```

A submission failing the gate at approval time is reopened with the reasons. Nothing reaches the master file without passing `scripts/validate.js`.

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
- A submission matching a candidate promotes the candidate row instead of adding a second one
- No spreadsheet formula characters, control characters, or oversized fields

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

1. Open the issue. Read the automated review comment.
2. Check the three inclusion criteria and the Layer 1 answer.
3. Edit the issue body to fix small problems. The review reruns on every edit.
4. Add the `approved` label and close the issue.
5. The term appears on the site and on HuggingFace within a few minutes.

To reject, close the issue without the `approved` label.

One-time setup for a new repository: `scripts/setup-repo.sh` creates the labels. Add an `HF_TOKEN` secret with write access to the HuggingFace dataset. Set GitHub Pages to deploy from GitHub Actions.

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
Sudharsan, H. P. (2026). The Hidden Curriculum of Software Engineering:
How American Cultural Metaphors Shape Global Technical Vocabulary
and Why AI Is Making Them Invisible.
```

## License

CC BY 4.0 for data. MIT for code.

Built by an independent researcher. Open source. Contribute freely.
