// Review report for a pull request touching the master CSV.
// Compares the base version with the working copy and lists what changed.
// Usage: node scripts/pr-report.js <base.csv>     (prints markdown)
// Exit code 1 when the change breaks a rule a maintainer should not merge.

const { CSV_PATH, COLUMNS, readTable, checkRecord } = require('./lib/dataset');

const basePath = process.argv[2];
if (!basePath) { console.error('Usage: node scripts/pr-report.js <base.csv>'); process.exit(2); }

const base = new Map(readTable(basePath).records.map((r) => [r.term_id, r]));
const head = new Map(readTable(CSV_PATH).records.map((r) => [r.term_id, r]));

const added = [...head.values()].filter((r) => !base.has(r.term_id));
const removed = [...base.values()].filter((r) => !head.has(r.term_id));
const changed = [...head.values()].filter((r) => base.has(r.term_id))
  .map((r) => ({ r, cols: COLUMNS.filter((c) => (r[c] || '') !== (base.get(r.term_id)[c] || '')) }))
  .filter((x) => x.cols.length);

const problems = [];
const lines = ['### Dataset change report', ''];
lines.push(`${added.length} added, ${changed.length} changed, ${removed.length} removed.`, '');

const describe = (r) => {
  const { errors, warnings } = checkRecord(r);
  const out = [];
  errors.forEach((e) => out.push(`  - must fix: ${e}`));
  warnings.forEach((w) => out.push(`  - review: ${w}`));
  return out;
};

if (added.length) {
  lines.push('**Added**');
  for (const r of added) {
    lines.push(`- \`${r.term_id}\` ${r.term} (${r.status}, ${r.domain})`, ...describe(r));
    if (r.status === 'validated') lines.push('  - review: added directly as validated. A maintainer confirms the three inclusion criteria before merging');
  }
  lines.push('');
}
if (changed.length) {
  lines.push('**Changed**');
  for (const { r, cols } of changed) {
    const was = base.get(r.term_id);
    lines.push(`- \`${r.term_id}\` ${r.term}: ${cols.join(', ')}`, ...describe(r));
    if (cols.includes('status')) lines.push(`  - review: status ${was.status} -> ${r.status}`);
    if (cols.includes('term')) lines.push(`  - review: term renamed from "${was.term}"`);
    if (cols.some((c) => ['n_annotators', 'guess_rate_us', 'guess_rate_non_us', 'intuition_gap'].includes(c))) {
      problems.push(`${r.term_id}: measured columns are computed from annotations and are not edited by hand`);
    }
  }
  lines.push('');
}
if (removed.length) {
  lines.push('**Removed**');
  for (const r of removed) {
    lines.push(`- \`${r.term_id}\` ${r.term}`);
    problems.push(`${r.term_id}: rows are never deleted. Set status to rejected and give a reject_reason`);
  }
  lines.push('');
}
if (problems.length) {
  lines.push('**Blocking**', ...problems.map((p) => `- ${p}`), '');
}
lines.push('Maintainer checklist before merging:');
lines.push('- [ ] The term is a metaphor, not a literal description');
lines.push('- [ ] The picture traces to American life specifically');
lines.push('- [ ] The term is in active professional use');
lines.push('- [ ] Status is right: candidate until all three hold, then validated');

console.log(lines.join('\n'));
process.exit(problems.length ? 1 : 0);
