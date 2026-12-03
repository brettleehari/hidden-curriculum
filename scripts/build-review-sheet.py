#!/usr/bin/env python3
"""Build the review workbook from the master CSV.

Usage: python3 scripts/build-review-sheet.py [output.xlsx]

The workbook is for reviewers without a GitHub account. They fill it in,
email it to the address in site/src/config.js, and a maintainer runs
scripts/import-reviews.py to turn it into data/reviews.csv.
The workbook is a derived file. Never edit it by hand.
"""
import csv
import datetime
import os
import re
import sys

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from openpyxl.workbook.defined_name import DefinedName
from openpyxl.worksheet.datavalidation import DataValidation

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MASTER = os.path.join(ROOT, 'data', 'hidden-curriculum.csv')
AGENT = os.path.join(ROOT, 'data', 'agent-review.csv')
CONFIG = os.path.join(ROOT, 'site', 'src', 'config.js')
DEFAULT_OUT = os.path.join(ROOT, 'site', 'public', 'review', 'hidden-curriculum-review.xlsx')

# Shown to the reviewer, read-only by convention. (header, master column, width)
SHOWN = [
    ('ID', 'term_id', 13),
    ('Term', 'term', 20),
    ('Domain', 'domain', 22),
    ('The picture an American has', 'source_image', 38),
    ('What the picture teaches', 'image_teaches', 34),
    ('What it means at work', 'software_meaning', 38),
    ('What an outsider reads first', 'outsider_reading', 34),
    ('Claimed origin', 'origin_source', 34),
]

# Filled by the reviewer. (question id, header, allowed answers, width)
# The question ids are the contract with import-reviews.py.
AGREE = ['agree', 'disagree', 'not sure']
YESNO = ['yes', 'no', 'not sure']
QUESTIONS = [
    ('picture_ok', 'Is this the picture Americans have?', AGREE, 16),
    ('teaches_ok', 'Does the picture teach the meaning?', AGREE, 16),
    ('meaning_ok', 'Is the work meaning right?', AGREE, 16),
    ('outsider_ok', 'Is this what an outsider reads first?', AGREE, 16),
    ('origin_ok', 'Is the claimed origin right?', AGREE, 16),
    ('american_specific', 'Is the picture American, not global?', YESNO, 16),
    ('keep', 'Keep this term in the dataset?', ['keep', 'cut', 'not sure'], 16),
    ('first_reading', 'What did YOU think it meant the first time?', None, 36),
    ('comment', 'Comment or correction', None, 44),
]

# Reviewer details on the first sheet. (field id, label, hint)
REVIEWER = [
    ('credit_name', 'Your name, for credit (optional, published if given)', ''),
    ('country_raised', 'Country where you grew up', ''),
    ('first_language', 'Your first language', ''),
    ('years_in_us', 'Years lived in the United States (0 for none)', ''),
    ('role', 'Your work (developer, student, linguist, other)', ''),
]

HEAD_FILL = PatternFill('solid', fgColor='1E3A5F')
ASK_FILL = PatternFill('solid', fgColor='F59E0B')
INPUT_FILL = PatternFill('solid', fgColor='FFF7E0')
WRAP = Alignment(wrap_text=True, vertical='top')


def read_csv(path):
    if not os.path.exists(path):
        return []
    with open(path, newline='', encoding='utf-8') as f:
        return list(csv.DictReader(f))


def review_email():
    """The return address. site/src/config.js is the one place it is written."""
    with open(CONFIG, encoding='utf-8') as f:
        found = re.search(r"REVIEW_EMAIL\s*=\s*'([^'@\s]+@[^'@\s]+)'", f.read())
    if not found:
        sys.exit('No REVIEW_EMAIL in site/src/config.js. The sheet needs a return address.')
    return found.group(1)


def build(out):
    email = review_email()
    terms = [t for t in read_csv(MASTER) if t['status'] != 'rejected']
    terms.sort(key=lambda t: (int(t['domain_id']), t['term_id']))
    today = datetime.date.today().isoformat()

    wb = Workbook()

    # Sheet 1: instructions and reviewer details.
    ws = wb.active
    ws.title = 'Start here'
    ws.column_dimensions['A'].width = 58
    ws.column_dimensions['B'].width = 44
    lines = [
        ('The Hidden Curriculum of Software Engineering: review sheet', True),
        (f'Dataset snapshot: {today}. {len(terms)} terms.', False),
        ('', False),
        ('The claim under review: an American already holds a picture from daily life. The picture teaches the software meaning for free. Everyone else memorizes.', False),
        ('Nobody is wrong here. Americans use these words without noticing the picture. Everyone else meets the word without it. Your answers help both sides understand each other.', False),
        ('', False),
        ('How to review', True),
        ('1. Fill in the five lines below. Your country and first language matter most.', False),
        ('2. Open the Review sheet. Each row is one term.', False),
        ('3. Answer in the amber columns. Pick from the list in each cell. Skip any cell or any row.', False),
        ('4. Review the terms you know. Ten honest rows help more than 300 guesses.', False),
        (f'5. Save the file. Attach it to an email to {email}', False),
        ('6. We upload your answers for you. No GitHub account needed. Your email address is never published.', False),
        ('', False),
        ('Most stories here are drafts written with an AI assistant. None is confirmed. Disagree freely.', False),
        ('Your answers are published as open data without your name, unless you give one for credit.', False),
        ('', False),
        ('About you', True),
    ]
    for text, bold in lines:
        ws.append([text])
        cell = ws.cell(row=ws.max_row, column=1)
        cell.alignment = WRAP
        if bold:
            cell.font = Font(bold=True, size=13)
    for field, label, _ in REVIEWER:
        ws.append([label, ''])
        r = ws.max_row
        ws.cell(row=r, column=1).font = Font(bold=True)
        ws.cell(row=r, column=2).fill = INPUT_FILL
        # A defined name per field keeps the parser independent of row numbers.
        wb.defined_names[f'reviewer_{field}'] = DefinedName(f'reviewer_{field}', attr_text=f"'Start here'!$B${r}")
    wb.defined_names['snapshot'] = DefinedName('snapshot', attr_text="'Start here'!$A$2")

    # Sheet 2: the review grid.
    rs = wb.create_sheet('Review')
    headers = [h for h, _, _ in SHOWN] + [h for _, h, _, _ in QUESTIONS]
    rs.append(headers)
    # Row 2 carries machine ids. The parser reads these, not the headers.
    rs.append([c for _, c, _ in SHOWN] + [q for q, _, _, _ in QUESTIONS])
    for i, (_, _, width) in enumerate(SHOWN, start=1):
        rs.column_dimensions[get_column_letter(i)].width = width
    for j, (_, _, _, width) in enumerate(QUESTIONS, start=len(SHOWN) + 1):
        rs.column_dimensions[get_column_letter(j)].width = width
    for col in range(1, len(headers) + 1):
        c = rs.cell(row=1, column=col)
        asked = col > len(SHOWN)
        c.fill = ASK_FILL if asked else HEAD_FILL
        c.font = Font(bold=True, color='1E293B' if asked else 'FFFFFF')
        c.alignment = Alignment(wrap_text=True, vertical='center')
    rs.row_dimensions[1].height = 48
    rs.row_dimensions[2].hidden = True

    for t in terms:
        rs.append([t.get(c, '') for _, c, _ in SHOWN] + [''] * len(QUESTIONS))
        r = rs.max_row
        for col in range(1, len(headers) + 1):
            cell = rs.cell(row=r, column=col)
            cell.alignment = WRAP
            if col > len(SHOWN):
                cell.fill = INPUT_FILL
    last = rs.max_row
    for j, (_, _, allowed, _) in enumerate(QUESTIONS, start=len(SHOWN) + 1):
        if not allowed:
            continue
        dv = DataValidation(type='list', formula1='"' + ','.join(allowed) + '"', allow_blank=True)
        dv.error = 'Pick a value from the list, or leave the cell empty.'
        rs.add_data_validation(dv)
        letter = get_column_letter(j)
        dv.add(f'{letter}3:{letter}{last}')
    rs.freeze_panes = 'C3'
    rs.auto_filter.ref = f'A1:{get_column_letter(len(headers))}{last}'

    # Sheet 3: what an automated first pass doubted. Kept apart from the
    # answer grid so reviewers form their own view first.
    notes = read_csv(AGENT)
    if notes:
        ns = wb.create_sheet('Machine notes')
        ns.append(['These notes come from an automated first pass. They are leads, not verdicts. Read them after you answer.'])
        ns.append(['ID', 'Term', 'About', 'Verdict', 'Reason', 'Suggestion', 'Source'])
        for c in ns[2]:
            c.font = Font(bold=True, color='FFFFFF')
            c.fill = HEAD_FILL
        names = {t['term_id']: t['term'] for t in terms}
        for n in notes:
            if n['term_id'] not in names:
                continue
            ns.append([n['term_id'], names[n['term_id']], n['column'], n['verdict'], n['reason'], n['suggestion'], n['source']])
        for letter, width in zip('ABCDEFG', (13, 20, 22, 12, 60, 44, 36)):
            ns.column_dimensions[letter].width = width
        for row in ns.iter_rows(min_row=3):
            for c in row:
                c.alignment = WRAP
        ns.freeze_panes = 'A3'

    os.makedirs(os.path.dirname(out), exist_ok=True)
    wb.save(out)
    print(f'Built the review sheet: {len(terms)} terms, {len(notes)} machine notes -> {os.path.relpath(out, ROOT)}')


if __name__ == '__main__':
    build(sys.argv[1] if len(sys.argv) > 1 else DEFAULT_OUT)
