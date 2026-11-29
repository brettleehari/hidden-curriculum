# Contributing

Contributions arrive as pull requests against one file: `data/hidden-curriculum.csv`.

## The quick way

1. Open https://brettleehari.github.io/hidden-curriculum/#contribute
2. Fill in the term and what you first thought it meant. The site builds the CSV row.
3. Press "Copy row", then "Open the file on GitHub".
4. Paste the row on a new line at the end of the file. For a term already in review, replace the line starting with its ID.
5. Press "Commit changes", then "Create pull request". GitHub makes a fork for you.

## What happens next

1. The "Validate Dataset" check runs. It rejects malformed rows, duplicate terms, and unknown coded values, and it writes a report of what your pull request changes.
2. A maintainer reviews the term against three criteria: it is a metaphor, the picture traces to American life specifically, and it is in professional use.
3. On merge, the story site, the HuggingFace mirror, and the paper tables rebuild from the file.

## Rules

- New terms use status `candidate`. A maintainer changes the status to `validated`.
- Never delete a row. To exclude a term, set status to `rejected` and fill `reject_reason`.
- Do not fill the measured columns (`n_annotators`, `guess_rate_us`, `guess_rate_non_us`, `intuition_gap`).
- Do not edit generated files: `site/src/data/`, `huggingface/README.md`, `paper/The_Hidden_Curriculum.md`.
- Column definitions and coded values: [data/codebook.md](data/codebook.md).

## Working locally

```bash
node scripts/validate.js          # the health gate
node scripts/validate.js --queue  # open review questions
node --test scripts/test/pipeline.test.js
```
