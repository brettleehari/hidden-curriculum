---
language:
- en
license: cc-by-4.0
task_categories:
- text-classification
tags:
- cultural-bias
- software-engineering
- metaphor
- nlp
- linguistics
- american-culture
- terminology
size_categories:
- n<1K
pretty_name: Hidden Curriculum
configs:
- config_name: default
  data_files:
  - split: train
    path: hidden-curriculum.csv
---

# Hidden Curriculum Dataset

American cultural metaphors embedded in software engineering terminology, with the mental model each one assumes.

## The Thesis

An American meets a software term and a picture is already there. The picture teaches the meaning for free. Everyone else memorizes.

Nobody is wrong here. A speaker believes the word is plain English. A listener who learned English from textbooks does not ask. Vocabulary follows the business, so the same would happen in reverse wherever an industry and its buyers concentrate. The dataset marks the pictures so both sides understand each other.

Each row stores the picture (`source_image`), what it teaches (`image_teaches`), what a reader raised elsewhere sees instead (`outsider_reading`), and a one-line bridge for outsiders (`bridge_note`). Measured guess rates for both groups will fill the `intuition_gap` column once annotation runs.

## Current State

This block is generated from the master CSV on every sync.

<!-- stats:start -->
- Validated terms: 33
- Candidate terms awaiting review: 290
- Terms with annotator measurements: 0

The counts below are author-coded. One researcher assigned them. No annotator has tested them. Cite them as classifications, not findings.

- Layer 1 among validated: 27 of 33 (82%)
- Mental model block: 0 confirmed by the author, 33 draft
- Insider transparency among validated: high 19, medium 9, low 5
- Outsider reading among validated: literal 13, misleading 12, opaque 8
- How Americans acquire the image: tv_film 11, daily_life 9, sport 7, childhood 7, workplace 5, household 4, school_history 4, subculture 4

Evidence coverage among validated terms:

- `origin_source` filled: 32 of 33
- `usage_example` filled: 0 of 33

| Domain | Validated | Candidates |
|---|---|---|
| 1. American Sports | 7 | 49 |
| 2. Silicon Valley Business | 3 | 50 |
| 3. Military and Cold War | 4 | 39 |
| 4. American Food Culture | 3 | 22 |
| 5. American Car Culture | 4 | 20 |
| 6. American Household | 4 | 18 |
| 7. Wild West and Frontier | 3 | 16 |
| 8. American Pop Culture | 1 | 12 |
| 9. American Industrial Trades | 1 | 13 |
| 10. Cybersecurity | 1 | 10 |
| 11. American Hacker Subculture | 2 | 9 |
| 12. American Slang | 0 | 8 |
| 13. AI and Machine Learning | 0 | 24 |
<!-- stats:end -->

## One Table, Filter by Status

```python
from datasets import load_dataset

ds = load_dataset("brettleehari/hidden-curriculum", split="train")
validated = ds.filter(lambda r: r["status"] == "validated")
confirmed = validated.filter(lambda r: r["mental_model_status"] == "confirmed")
```

- `status = validated`: passed the schema check and a maintainer review. Use these for research.
- `status = candidate`: the review backlog. A picture and a meaning only. Do not treat as validated.
- `mental_model_status = draft`: the mental-model block is filled in and awaits the author's confirmation. Treat as provisional.

## Columns

`codebook.md` in this repository defines every column and coded value with examples. `schema.json` is the machine-readable version. In short:

| Group | Columns |
|---|---|
| Identity | term_id, term, status, domain, subdomain, domain_id, term_type |
| Mental model | source_image, image_teaches, software_meaning, outsider_reading, outsider_reading_type, lost_connotation, acquired_through, insider_transparency, bridge_note, neutral_alternative, mental_model_status |
| Evidence | origin_confidence, origin_source, where_it_appears, usage_example |
| Inclusion criteria | is_metaphor, is_american_specific, in_active_use |
| Classification and measurement | layer_1, n_annotators, guess_rate_us, guess_rate_non_us, intuition_gap |
| Review trail | reject_reason, notes, contributor, source_citation, reviewed_by, reviewed_on |

`layer_1 = yes` marks a cultural barrier: the term is opaque to every non-American, including native English speakers from the UK, Australia, and South Africa. `no` marks a linguistic barrier only.

## Uses for Models

- **Disclosure.** Ask a model to explain a term. Does the answer name the `source_image`?
- **Nuance.** Does the answer convey the `lost_connotation`?
- **Awareness.** Does the answer offer something like the `bridge_note` without being asked?
- **Teaching.** Show `bridge_note` next to a term in documentation or a tutor.

The CDi benchmark in the GitHub repository runs the first test.

## Source of Truth

The GitHub repository holds the master file: `data/hidden-curriculum.csv` at github.com/brettleehari/hidden-curriculum. This dataset is a mirror, rebuilt on every change to the master file, together with the website and the paper's tables. Do not open pull requests here. Submit terms through the website or a GitHub issue.

Human-readable version, one story per term: https://brettleehari.github.io/hidden-curriculum/

## Review Line

1. A contributor opens a pull request on the master CSV. The website form writes the row. Contributors without a GitHub account email a filled workbook or a term row from the website, and a maintainer uploads it for them.
2. An automated review checks required fields, minimum detail, domain, and duplicates.
3. A maintainer checks three inclusion criteria: the term is a metaphor, it traces to a specific American cultural domain, and it is in active professional use.
4. On approval the term lands in the master CSV and the full dataset is validated again.
5. The website, this mirror, and the paper rebuild from the master CSV.
6. A weekly health check compares this mirror against the master file and opens an issue on any drift.

## How the Counts Relate

Three numbers circulate for this project. They describe three different lists.

- **290+** is the March 2026 preprint. Its appendix lists 300 rows and 289 unique terms.
- **328** is the author's review sheet: the appendix plus 39 terms from an older working file. 33 of those 39 never entered this dataset. They are Core Git words (branch, commit, rebase, stash, checkout, HEAD), Homebrew names, and literal technical words such as build, compile and deadlock.
- **The count in Current State** is this dataset: 294 terms carried over from the review sheet, 4 seed terms the sheet lacks, and the AI and Machine Learning proposals added in November 2026.

The twelfth domain is American Slang. Core Git is not a domain here. Slang holds candidates only, with no validated term yet.

## Review Round, November 2026

Every row started a full review on 2026-11-29 with `review_state = unreviewed`, validated terms included.

- An AI assistant drafted the mental-model block and the inclusion criteria for every candidate. Treat every cell in an unreviewed row as a draft.
- An automated first pass then judged every row. Its doubts are in `agent-review.csv`: a column, a verdict, a reason, and a source where one was opened. They are leads for reviewers, not verdicts.
- Human reviewers answer in a workbook or by pull request. Their answers land in `reviews.csv`, one row per reviewer per term per question, with the reviewer's country and first language in `reviewers.csv`.

Filter on `review_state = reviewed` once the round closes. Until then, cite nothing here as a finding.

## Limitations

One researcher classified the terms. An AI assistant drafted most cells. Inter-rater agreement is unmeasured. Every percentage and split on this card is author-coded. `usage_example` is empty on every row, and `origin_source` is empty on most. Current State reports the coverage. Mental-model blocks marked `draft` await the author's review. Rows with `is_american_specific = no` or `origin_confidence = disputed` are open questions, kept visible on purpose. The measured columns are empty until annotation runs. Read the paper's Limitations section before citing a number.

## Citation

```
@dataset{sudharshan2026hidden,
  title={Hidden Curriculum: American Cultural Metaphors in Software Terminology},
  author={Sudharshan, Hariprasad},
  year={2026},
  url={https://huggingface.co/datasets/brettleehari/hidden-curriculum}
}
```

## License

CC BY 4.0. Share, adapt, and build on it with attribution.

## Contact

Hariprasad Sudharshan, Independent Researcher. GitHub: github.com/brettleehari
