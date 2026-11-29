// Derives every downstream artifact from the master CSV:
//   site/src/data/terms.json   the table the site renders (all statuses)
//   site/src/data/stats.json   the numbers the site shows
//   huggingface/README.md      the stats block in the dataset card
// Nothing downstream is edited by hand. Change the CSV, then run this.

const fs = require('fs');
const path = require('path');
const { ROOT, CSV_PATH, COLUMNS, DOMAINS, readTable, datasetStats, nextTermId, plain } = require('./lib/dataset');

const outDir = path.join(ROOT, 'site', 'src', 'data');
fs.mkdirSync(outDir, { recursive: true });

const { records } = readTable(CSV_PATH);
const terms = records.filter((r) => r.status !== 'rejected').map((r) => {
  const t = plain(r);
  t.domain_id = parseInt(t.domain_id, 10);
  // Drop empty cells to keep the site bundle small.
  for (const k of Object.keys(t)) if (t[k] === '') delete t[k];
  return t;
});
fs.writeFileSync(path.join(outDir, 'terms.json'), JSON.stringify(terms) + '\n');

const stats = datasetStats(records);
// The contribute form builds a CSV row in the browser. It needs the column
// order and the next free ID in each domain.
stats.columns = COLUMNS;
for (const d of stats.byDomain) d.nextId = nextTermId(DOMAINS.find((x) => x.id === d.id), records);
fs.writeFileSync(path.join(outDir, 'stats.json'), JSON.stringify(stats, null, 2) + '\n');

const tally = (obj) => Object.entries(obj).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ') || 'none yet';

const filled = (col) => records.filter((r) => r.status === 'validated' && r[col]).length;

// Dataset card: replace the block between the two markers.
const cardPath = path.join(ROOT, 'huggingface', 'README.md');
const card = fs.readFileSync(cardPath, 'utf-8');
const block = [
  '<!-- stats:start -->',
  `- Validated terms: ${stats.validated}`,
  `- Candidate terms awaiting review: ${stats.candidates}`,
  `- Terms with annotator measurements: ${stats.annotated}`,
  '',
  'The counts below are author-coded. One researcher assigned them. No annotator has tested them. Cite them as classifications, not findings.',
  '',
  `- Layer 1 among validated: ${stats.layer1} of ${stats.validated} (${stats.layer1Pct}%)`,
  `- Mental model block: ${stats.mentalModel.confirmed || 0} confirmed by the author, ${stats.mentalModel.draft || 0} draft`,
  `- Insider transparency among validated: ${tally(stats.transparency)}`,
  `- Outsider reading among validated: ${tally(stats.outsiderReading)}`,
  `- How Americans acquire the image: ${tally(stats.acquiredThrough)}`,
  '',
  'Evidence coverage among validated terms:',
  '',
  `- \`origin_source\` filled: ${filled('origin_source')} of ${stats.validated}`,
  `- \`usage_example\` filled: ${filled('usage_example')} of ${stats.validated}`,
  '',
  '| Domain | Validated | Candidates |',
  '|---|---|---|',
  ...stats.byDomain.map((d) => `| ${d.id}. ${d.name} | ${d.count} | ${d.candidates} |`),
  '<!-- stats:end -->',
].join('\n');
if (!/<!-- stats:start -->[\s\S]*?<!-- stats:end -->/.test(card)) {
  console.error('huggingface/README.md has no stats markers.');
  process.exit(1);
}
fs.writeFileSync(cardPath, card.replace(/<!-- stats:start -->[\s\S]*?<!-- stats:end -->/, block));

console.log(`Derived ${stats.validated} validated and ${stats.candidates} candidate terms from the master CSV.`);
