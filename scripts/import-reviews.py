#!/usr/bin/env python3
"""Import filled review workbooks into data/reviews.csv.

Usage: python3 scripts/import-reviews.py filled1.xlsx [filled2.xlsx ...]
       python3 scripts/import-reviews.py --dry-run filled.xlsx

Each answered cell becomes one row: reviewer, term, question, answer.
Reviewer details go to data/reviewers.csv. Names are stored only when the
reviewer typed one for credit. The workbook itself is never committed.

Importing the same reviewer twice replaces their earlier answers, so a
reviewer may send an updated file.
"""
import csv
import datetime
import hashlib
import importlib.util
import os
import re
import sys

from openpyxl import load_workbook

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MASTER = os.path.join(ROOT, 'data', 'hidden-curriculum.csv')
REVIEWS = os.path.join(ROOT, 'data', 'reviews.csv')
REVIEWERS = os.path.join(ROOT, 'data', 'reviewers.csv')

REVIEW_COLUMNS = ['term_id', 'reviewer_id', 'question', 'answer', 'reviewed_on']
REVIEWER_COLUMNS = ['reviewer_id', 'credit_name', 'country_raised', 'first_language', 'years_in_us', 'role', 'imported_on']

# The question list lives in the builder. Load it from there so the two
# scripts never drift apart.
_spec = importlib.util.spec_from_file_location('sheet', os.path.join(ROOT, 'scripts', 'build-review-sheet.py'))
_sheet = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_sheet)
ALLOWED = {q: allowed for q, _, allowed, _ in _sheet.QUESTIONS}
REVIEWER_FIELDS = [f for f, _, _ in _sheet.REVIEWER]


def tidy(value):
    """One line, no control characters, no leading formula characters."""
    text = '' if value is None else str(value)
    text = ''.join(ch if ch >= ' ' else ' ' for ch in text)
    text = re.sub(r'\s+', ' ', text).strip()
    return re.sub(r'^[=+@\-]+(?=\D)', '', text).strip()


def read_csv(path):
    if not os.path.exists(path):
        return []
    with open(path, newline='', encoding='utf-8') as f:
        return list(csv.DictReader(f))


def write_csv(path, columns, rows):
    with open(path, 'w', newline='', encoding='utf-8') as f:
        w = csv.DictWriter(f, fieldnames=columns, lineterminator='\n')
        w.writeheader()
        w.writerows(rows)


def named_cell(wb, name):
    dn = wb.defined_names.get(name) if hasattr(wb.defined_names, 'get') else None
    if dn is None:
        return None
    for sheet, ref in dn.destinations:
        return wb[sheet][ref.replace('$', '')].value
    return None


def parse(path, known_ids):
    """Return (reviewer dict, list of answers, list of problems)."""
    problems = []
    try:
        wb = load_workbook(path, data_only=True)
    except Exception as err:  # not a workbook, or damaged
        return None, [], [f'{os.path.basename(path)}: not a readable .xlsx file ({type(err).__name__}).']
    if 'Review' not in wb.sheetnames:
        return None, [], [f'{os.path.basename(path)}: no "Review" sheet. Is this the review workbook?']

    reviewer = {f: tidy(named_cell(wb, f'reviewer_{f}')) for f in REVIEWER_FIELDS}
    years = reviewer['years_in_us']
    if years and not re.fullmatch(r'\d+(\.\d+)?', years):
        problems.append(f'years_in_us is "{years}", expected a number. Kept as empty.')
        reviewer['years_in_us'] = ''

    # A stable anonymous ID. The same person sending a second file keeps it.
    identity = '|'.join(reviewer[f].lower() for f in ('credit_name', 'country_raised', 'first_language', 'years_in_us', 'role'))
    if not identity.strip('|'):
        with open(path, 'rb') as f:
            identity = hashlib.sha256(f.read()).hexdigest()
        problems.append('No reviewer details given. Answers are kept, without a country they do not count toward the American and non-American split.')
    reviewer['reviewer_id'] = 'R-' + hashlib.sha256(identity.encode('utf-8')).hexdigest()[:8]

    ws = wb['Review']
    ids = [tidy(c.value) for c in ws[2]]
    if 'term_id' not in ids:
        return None, [], [f'{os.path.basename(path)}: row 2 of the Review sheet lost its column ids.']
    id_col = ids.index('term_id')
    question_cols = [(i, q) for i, q in enumerate(ids) if q in ALLOWED]

    answers = []
    for row in ws.iter_rows(min_row=3, values_only=True):
        term_id = tidy(row[id_col]) if id_col < len(row) else ''
        if not term_id:
            continue
        for i, q in question_cols:
            value = tidy(row[i]) if i < len(row) else ''
            if not value:
                continue
            if term_id not in known_ids:
                problems.append(f'{term_id}: not in the dataset. Skipped.')
                break
            allowed = ALLOWED[q]
            if allowed:
                value = value.lower()
                if value not in allowed:
                    problems.append(f'{term_id} {q}: "{value}" is not one of {", ".join(allowed)}. Skipped.')
                    continue
            answers.append({'term_id': term_id, 'reviewer_id': reviewer['reviewer_id'], 'question': q, 'answer': value})
    return reviewer, answers, problems


def main(argv):
    dry = '--dry-run' in argv
    files = [a for a in argv if not a.startswith('--')]
    if not files:
        print(__doc__)
        return 2
    known = {t['term_id'] for t in read_csv(MASTER)}
    reviews = read_csv(REVIEWS)
    reviewers = {r['reviewer_id']: r for r in read_csv(REVIEWERS)}
    today = datetime.date.today().isoformat()
    failed = False

    for path in files:
        reviewer, answers, problems = parse(path, known)
        name = os.path.basename(path)
        if reviewer is None:
            print(f'FAILED {name}')
            for p in problems:
                print(f'  - {p}')
            failed = True
            continue
        rid = reviewer['reviewer_id']
        replaced = sum(1 for r in reviews if r['reviewer_id'] == rid)
        reviews = [r for r in reviews if r['reviewer_id'] != rid]
        for a in answers:
            a['reviewed_on'] = today
        reviews.extend(answers)
        reviewer['imported_on'] = today
        reviewers[rid] = reviewer
        terms = len({a['term_id'] for a in answers})
        print(f'{name}: reviewer {rid}, {len(answers)} answers on {terms} terms' + (f', replacing {replaced} earlier answers' if replaced else ''))
        for p in problems:
            print(f'  - {p}')
        if not answers:
            print('  - No answers found. Nothing imported from this file.')
            reviewers.pop(rid, None)

    if failed:
        return 1
    if dry:
        print('Dry run. Nothing written.')
        return 0
    reviews.sort(key=lambda r: (r['term_id'], r['reviewer_id'], r['question']))
    write_csv(REVIEWS, REVIEW_COLUMNS, reviews)
    write_csv(REVIEWERS, REVIEWER_COLUMNS, sorted(reviewers.values(), key=lambda r: r['reviewer_id']))
    print(f'Wrote {len(reviews)} answers from {len(reviewers)} reviewers.')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
