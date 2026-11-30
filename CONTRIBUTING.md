# Contributing

Contributions arrive as pull requests against one file: `data/hidden-curriculum.csv`. No GitHub account? Use email. A maintainer uploads your work for you.

## The quick way

1. Open https://brettleehari.github.io/hidden-curriculum/#contribute
2. Fill in the term and what you first thought it meant. The site builds the CSV row.
3. Press "Copy row", then "Open the file on GitHub".
4. Paste the row on a new line at the end of the file. For a term already in review, replace the line starting with its ID.
5. Press "Commit changes", then "Create pull request". GitHub makes a fork for you.

## Without a GitHub account

Send everything to arivu.ai.org@gmail.com. Your email address is never published.

Review existing terms:

1. Open https://brettleehari.github.io/hidden-curriculum/#contribute and download the review sheet (Excel).
2. Fill in the "Start here" sheet. Answer in the amber columns of the "Review" sheet, for the terms you know.
3. Save the file and attach it to an email.

Add a term:

1. Fill in the form on the same page and press "Build my row".
2. Press "Email my row". Your mail app opens with the row in the message.

A maintainer imports your answers or opens the pull request for you. Your name appears only if you gave one for credit.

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
