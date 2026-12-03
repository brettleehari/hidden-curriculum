#!/usr/bin/env python3
"""The author's daily review batch.

Usage: python3 scripts/daily-review.py                 build today's batch (20 rows)
       python3 scripts/daily-review.py --count 30      pick the batch size
       python3 scripts/daily-review.py --apply review-today.xlsx [--dry-run]
       python3 scripts/daily-review.py --status        progress and days left

Build writes review-today.xlsx in the repository root. Fill the amber
columns, fix any white cell you disagree with, save, then run --apply.
Apply writes your decisions to data/hidden-curriculum.csv, marks the rows
reviewed, and runs the health gate. A failed gate restores the file.

Order of work: validated terms first (the paper's tables rest on them),
then candidates the machine pass kept, then the unsure ones, then the
proposed cuts. Rows without a decision stay in the queue.
"""
import csv
import datetime
import os
import re
import subprocess
import sys

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MASTER = os.path.join(ROOT, 'data', 'hidden-curriculum.csv')
AGENT = os.path.join(ROOT, 'data', 'agent-review.csv')
OUT = os.path.join(ROOT, 'review-today.xlsx')
AUTHOR = 'Hariprasad Sudharshan'

YESNO = ['yes', 'no']
# (header, master column, width, editable, allowed values)
SHOWN = [
    ('ID', 'term_id', 13, False, None),
    ('Term', 'term', 18, False, None),
    ('Now', 'status', 11, False, None),
    ('Domain', 'domain', 18, False, None),
    ('The picture an American has', 'source_image', 34, True, None),
    ('What the picture teaches', 'image_teaches', 28, True, None),
    ('What it means at work', 'software_meaning', 34, True, None),
    ('What an outsider reads first', 'outsider_reading', 30, True, None),
    ('Origin source', 'origin_source', 26, True, None),
    ('Metaphor?', 'is_metaphor', 10, True, YESNO),
    ('American, not global?', 'is_american_specific', 11, True, YESNO),
    ('In active use?', 'in_active_use', 10, True, YESNO),
    ('Layer 1?', 'layer_1', 9, True, YESNO),
]
# (id, header, width, allowed values)
ASKED = [
    ('decision', 'DECISION', 12, ['validate', 'candidate', 'reject']),
    ('model_confirmed', 'Story confirmed?', 11, YESNO),
    ('reject_reason', 'Reject reason (needed for reject)', 30, None),
    ('note', 'Note', 30, None),
]
STATUS = {'validate': 'validated', 'candidate': 'candidate', 'reject': 'rejected'}
ORDER = {'keep': 1, 'unsure': 2, 'cut': 3}

HEAD_FILL = PatternFill('solid', fgColor='1E3A5F')
ASK_FILL = PatternFill('solid', fgColor='F59E0B')
INPUT_FILL = PatternFill('solid', fgColor='FFF7E0')
WRAP = Alignment(wrap_text=True, vertical='top')


def read_csv(path):
    if not os.path.exists(path):
        return []
    with open(path, newline='', encoding='utf-8') as f:
        return list(csv.DictReader(f))


def write_master(columns, rows):
    with open(MASTER, 'w', newline='', encoding='utf-8') as f:
        w = csv.DictWriter(f, fieldnames=columns, lineterminator='\n')
        w.writeheader()
        w.writerows(rows)


def tidy(value):
    """One line, no control characters, no leading formula characters."""
    text = '' if value is None else str(value)
    text = ''.join(ch if ch >= ' ' else ' ' for ch in text)
    text = re.sub(r'\s+', ' ', text).strip()
    return re.sub(r'^[=+@\-]+(?=\D)', '', text).strip()


def machine_notes():
    """Per term: the machine verdict on keeping it, and every doubt it raised."""
    verdict, doubts = {}, {}
    for n in read_csv(AGENT):
        if n['column'] == 'keep':
            verdict[n['term_id']] = n['verdict']
        line = f"{n['column']}: {n['verdict']}. {n['reason']}"
        if n['suggestion']:
            line += f" Suggestion: {n['suggestion']}"
        doubts.setdefault(n['term_id'], []).append(line)
    return verdict, doubts


def queue(rows, verdict):
    todo = [r for r in rows if r['review_state'] != 'reviewed']
    return sorted(todo, key=lambda r: (
        0 if r['status'] == 'validated' else ORDER.get(verdict.get(r['term_id']), 2),
        int(r['domain_id']), r['term_id'],
    ))


def progress(rows):
    done = sum(1 for r in rows if r['review_state'] == 'reviewed')
    left = len(rows) - done
    by = {}
    for r in rows:
        if r['review_state'] == 'reviewed':
            by[r['status']] = by.get(r['status'], 0) + 1
    split = ', '.join(f'{v} {k}' for k, v in sorted(by.items())) or 'none yet'
    print(f'Reviewed {done} of {len(rows)} ({split}). {left} left.')
    if left:
        print(f'At 10 a day: {-(-left // 10)} days. At 20: {-(-left // 20)} days. At 30: {-(-left // 30)} days.')
    else:
        print('The review round is complete.')


def build(count):
    rows = read_csv(MASTER)
    verdict, doubts = machine_notes()
    batch = queue(rows, verdict)[:count]
    if not batch:
        progress(rows)
        return 0

    wb = Workbook()
    ws = wb.active
    ws.title = 'Today'
    headers = [h for h, *_ in SHOWN] + ['Machine first pass (a lead, not a verdict)'] + [h for _, h, *_ in ASKED]
    ids = [c for _, c, *_ in SHOWN] + ['machine'] + [a for a, *_ in ASKED]
    ws.append(headers)
    ws.append(ids)  # row 2: machine ids, read by --apply
    ws.row_dimensions[2].hidden = True
    ws.row_dimensions[1].height = 44
    widths = [w for _, _, w, *_ in SHOWN] + [50] + [w for _, _, w, _ in ASKED]
    for i, width in enumerate(widths, start=1):
        ws.column_dimensions[get_column_letter(i)].width = width
        c = ws.cell(row=1, column=i)
        asked = i > len(SHOWN) + 1
        c.fill = ASK_FILL if asked else HEAD_FILL
        c.font = Font(bold=True, color='1E293B' if asked else 'FFFFFF')
        c.alignment = Alignment(wrap_text=True, vertical='center')

    for r in batch:
        ws.append([r[c] for _, c, *_ in SHOWN] + ['\n'.join(doubts.get(r['term_id'], []))] + [''] * len(ASKED))
        for col in range(1, len(headers) + 1):
            cell = ws.cell(row=ws.max_row, column=col)
            cell.alignment = WRAP
            if col > len(SHOWN) + 1:
                cell.fill = INPUT_FILL
    last = ws.max_row
    lists = [(i, allowed) for i, (*_, allowed) in enumerate(SHOWN, start=1) if allowed]
    lists += [(len(SHOWN) + 1 + j, allowed) for j, (*_, allowed) in enumerate(ASKED, start=1) if allowed]
    for col, allowed in lists:
        dv = DataValidation(type='list', formula1='"' + ','.join(allowed) + '"', allow_blank=True)
        ws.add_data_validation(dv)
        letter = get_column_letter(col)
        dv.add(f'{letter}3:{letter}{last}')
    ws.freeze_panes = 'C3'

    wb.save(OUT)
    kinds = {}
    for r in batch:
        k = 'validated' if r['status'] == 'validated' else f"machine says {verdict.get(r['term_id'], 'unsure')}"
        kinds[k] = kinds.get(k, 0) + 1
    print(f'Built review-today.xlsx: {len(batch)} rows (' + ', '.join(f'{v} {k}' for k, v in kinds.items()) + ').')
    print('Fill DECISION for each row, save, then: python3 scripts/daily-review.py --apply review-today.xlsx')
    progress(rows)
    return 0


def apply(path, dry):
    try:
        ws = load_workbook(path, data_only=True)['Today']
    except Exception as err:
        print(f'{os.path.basename(path)}: not a daily review file ({type(err).__name__}).')
        return 1
    with open(MASTER, newline='', encoding='utf-8') as f:
        original = f.read()
    rows = read_csv(MASTER)
    columns = list(rows[0].keys())
    by_id = {r['term_id']: r for r in rows}
    ids = [tidy(c.value) for c in ws[2]]
    editable = {c: allowed for _, c, _, can_edit, allowed in SHOWN if can_edit}
    today = datetime.date.today().isoformat()
    settled, skipped, problems, edits = 0, 0, [], 0

    for values in ws.iter_rows(min_row=3, values_only=True):
        got = {k: tidy(v) for k, v in zip(ids, values)}
        tid = got.get('term_id', '')
        if not tid:
            continue
        decision = got.get('decision', '').lower()
        if not decision:
            skipped += 1
            continue
        row = by_id.get(tid)
        if row is None:
            problems.append(f'{tid}: not in the dataset. Skipped.')
            continue
        if decision not in STATUS:
            problems.append(f'{tid}: decision "{decision}" is not validate, candidate or reject. Skipped.')
            continue
        if decision == 'reject' and not got.get('reject_reason'):
            problems.append(f'{tid}: reject needs a reject reason. Skipped.')
            continue
        bad = [c for c, allowed in editable.items() if allowed and got.get(c, '').lower() not in allowed]
        if bad:
            problems.append(f'{tid}: {", ".join(bad)} must be yes or no. Skipped.')
            continue
        for c, allowed in editable.items():
            new = got.get(c, '').lower() if allowed else got.get(c, '')
            if new != row[c]:
                row[c] = new
                edits += 1
        row['status'] = STATUS[decision]
        row['reject_reason'] = got.get('reject_reason', '') if decision == 'reject' else ''
        if got.get('model_confirmed', '').lower() == 'yes':
            row['mental_model_status'] = 'confirmed'
        if got.get('note'):
            row['notes'] = '. '.join(x for x in (row['notes'].rstrip('. '), got['note']) if x)
        row['review_state'] = 'reviewed'
        row['reviewed_by'] = AUTHOR
        row['reviewed_on'] = today
        settled += 1

    print(f'{settled} rows settled, {edits} cells corrected, {skipped} left without a decision.')
    for p in problems:
        print(f'  - {p}')
    if dry:
        print('Dry run. Nothing written.')
        return 0
    if not settled:
        return 0
    write_master(columns, rows)
    gate = subprocess.run(['node', os.path.join(ROOT, 'scripts', 'validate.js')], capture_output=True, text=True)
    if gate.returncode != 0:
        with open(MASTER, 'w', newline='', encoding='utf-8') as f:
            f.write(original)
        print('The health gate failed. The master file is restored. Fix these and apply again:')
        print('\n'.join(line for line in gate.stdout.splitlines() if 'error' in line))
        return 1
    print('Health gate passed.')
    progress(rows)
    print('Next: git add data/hidden-curriculum.csv, commit, push. The site, the mirror and the paper rebuild.')
    return 0


def main(argv):
    if '--status' in argv:
        progress(read_csv(MASTER))
        return 0
    if '--apply' in argv:
        files = [a for a in argv if not a.startswith('--')]
        if not files:
            print(__doc__)
            return 2
        return apply(files[0], '--dry-run' in argv)
    count = 20
    if '--count' in argv:
        count = max(1, min(60, int(argv[argv.index('--count') + 1])))
    return build(count)


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
