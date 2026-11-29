// Generates paper/The_Hidden_Curriculum.md from paper/paper.src.md and the
// master CSV. Counts in the prose are {{tokens}}. Tables are data blocks.
// Edit the .src.md file or the CSV, never the generated file.

const fs = require('fs');
const path = require('path');
const { ROOT, CSV_PATH, DOMAINS, readTable, datasetStats } = require('./lib/dataset');

const SRC = path.join(ROOT, 'paper', 'paper.src.md');
const OUT = path.join(ROOT, 'paper', 'The_Hidden_Curriculum.md');

const { records } = readTable(CSV_PATH);
const live = records.filter((r) => r.status !== 'rejected');
const validated = live.filter((r) => r.status === 'validated');
const stats = datasetStats(records);
const cell = (s) => String(s || '').replace(/\|/g, '/').trim();
const byTerm = (a, b) => a.term.toLowerCase().localeCompare(b.term.toLowerCase());

const tokens = {
  total: live.length,
  n_domains: DOMAINS.length,
  validated: stats.validated,
  candidates: stats.candidates,
  layer1: stats.layer1,
  layer1_pct: stats.layer1Pct,
  mm_draft: stats.mentalModel.draft || 0,
  transparency_high: stats.transparency.high || 0,
  early: stats.earlyAcquired,
  misleading: stats.outsiderReading.misleading || 0,
};

const READING = { opaque: 'No picture', misleading: 'Wrong picture', literal: 'Object without meaning' };

const blocks = {
  'domain-table': () => {
    const rows = ['| # | Domain | Validated | Candidates | Total | Example terms |', '|---|---|---|---|---|---|'];
    for (const d of stats.byDomain) {
      const inDomain = live.filter((r) => Number(r.domain_id) === d.id);
      // Validated terms first, so the examples are reviewed ones where they exist.
      const examples = [...inDomain.filter((r) => r.status === 'validated'), ...inDomain.filter((r) => r.status !== 'validated')]
        .slice(0, 5).map((r) => cell(r.term)).join(', ');
      rows.push(`| ${d.id} | ${d.name} | ${d.count} | ${d.candidates} | ${d.count + d.candidates} | ${examples} |`);
    }
    rows.push(`| | **Total** | **${stats.validated}** | **${stats.candidates}** | **${live.length}** | |`);
    return rows.join('\n');
  },

  'mental-model-table': () => {
    const rows = ['| Term | What the picture teaches | Outsider reading | Guessable for an American |', '|---|---|---|---|'];
    for (const r of [...validated].sort((a, b) => Number(a.domain_id) - Number(b.domain_id) || byTerm(a, b))) {
      if (!r.image_teaches) continue;
      rows.push(`| ${cell(r.term)} | ${cell(r.image_teaches)} | ${READING[r.outsider_reading_type] || ''} | ${cell(r.insider_transparency)} |`);
    }
    return rows.join('\n');
  },

  appendix: () => {
    const out = [
      `This appendix lists every term in the dataset: ${live.length} terms, ${stats.validated} validated and ${stats.candidates} awaiting review. It is generated from the master file. A check mark (✓) marks a validated term. Each row gives the term, the picture an American holds, and the technical or business meaning.`,
      '',
      'This is a living list. Send additions, corrections, and translations through github.com/brettleehari/hidden-curriculum.',
      '',
    ];
    DOMAINS.forEach((d, i) => {
      const rows = live.filter((r) => Number(r.domain_id) === d.id).sort(byTerm);
      out.push(`### A.${i + 1} ${d.name} (${rows.length} terms)`, '');
      out.push('| Term | American cultural source | Technical or business meaning |', '|---|---|---|');
      for (const r of rows) out.push(`| ${cell(r.term)}${r.status === 'validated' ? ' ✓' : ''} | ${cell(r.source_image)} | ${cell(r.software_meaning)} |`);
      out.push('');
    });
    return out.join('\n');
  },
};

let text = fs.readFileSync(SRC, 'utf-8');
text = text.replace(/<!-- data:([a-z-]+) -->/g, (m, name) => {
  if (!blocks[name]) throw new Error(`Unknown data block: ${name}`);
  return blocks[name]();
});
text = text.replace(/\{\{([a-z0-9_]+)\}\}/g, (m, name) => {
  if (tokens[name] === undefined) throw new Error(`Unknown token: ${name}`);
  return String(tokens[name]);
});
fs.writeFileSync(OUT, text.trimEnd() + '\n');
console.log(`Built the paper from ${live.length} terms.`);
