// Run with: node --test scripts/test/
const test = require('node:test');
const assert = require('node:assert');
const {
  parseCSV, escapeCSV, termKeys, domainFromText, checkDataset,
} = require('../lib/dataset');
const { parseIssueBody, evaluateSubmission } = require('../lib/issue');

// A fixed fixture, so the tests do not change as the real dataset grows.
const records = [
  { term_id: 'SPORTS-001', term: 'punt', status: 'validated', domain: 'American Sports', domain_id: '1' },
  { term_id: 'BIZ-001', term: 'sunset/sunsetting', status: 'validated', domain: 'Silicon Valley Business', domain_id: '2' },
  { term_id: 'HOUSE-003', term: 'lint/linter', status: 'validated', domain: 'American Household', domain_id: '6' },
  { term_id: 'SPORTS-009', term: 'home run', status: 'candidate', domain: 'American Sports', domain_id: '1', source_image: 'Baseball over-fence hit', software_meaning: 'Major success' },
];

const API_BODY = `## New Term Submission

**Term:** two-pizza team
**Cultural Domain:** Silicon Valley Business
**What Americans See:** Pizza as the default office meeting food
**What Software Means:** A team small enough to feed with two pizzas
**Where It Appears:** Amazon, team design
**What Non-Americans Read:** A team who eats pizza together
**Affects All Non-Americans:** yes
**Neutral Alternative:** small team

---
**Contributor:** Asha from India
**Personal Story:** N/A`;

const FORM_BODY = `### Term

home run

### Cultural Domain

American Sports

### What Americans See

A baseball hit over the fence, the best outcome of an at-bat

### What Software Means

A major success on a project or release

### Where It Appears

_No response_

### What Non-Americans Read

Running to your house

### Affects All Non-Americans?

Yes

### Neutral Alternative

_No response_

### Your Name (optional)

_No response_

### Your Country (optional)

Kenya

### Your Story (optional)

_No response_`;

test('CSV parser handles quotes, commas and embedded newlines', () => {
  const rows = parseCSV('a,b\n"x, y","he said ""hi"""\n"line1\nline2",z\n');
  assert.deepStrictEqual(rows, [['a', 'b'], ['x, y', 'he said "hi"'], ['line1\nline2', 'z']]);
  assert.strictEqual(escapeCSV('x, "y"'), '"x, ""y"""');
});

test('term keys treat slash variants as the same term', () => {
  assert.deepStrictEqual(termKeys('Lint / Linter'), ['lint', 'linter']);
  assert.ok(termKeys('sunsetting').some((k) => termKeys('sunset/sunsetting').includes(k)));
});

test('domain lookup accepts subdomains and rejects unknown domains', () => {
  assert.strictEqual(domainFromText('American Sports: Football').id, 1);
  assert.strictEqual(domainFromText('Military & Cold War').id, 3);
  assert.strictEqual(domainFromText('Roads & Traffic'), null);
});

test('every coded value in the schema is defined in the codebook', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const book = fs.readFileSync(path.join(__dirname, '..', '..', 'data', 'codebook.md'), 'utf-8');
  const schema = require('../../data/schema.json');
  for (const [key, rule] of Object.entries(schema.properties)) {
    assert.ok(book.includes('`' + key + '`'), `codebook is missing column ${key}`);
    for (const v of rule.enum || []) assert.ok(book.includes('`' + v + '`'), `codebook is missing value ${v} of ${key}`);
  }
});

test('master dataset is healthy', () => {
  const { errors } = checkDataset();
  assert.deepStrictEqual(errors, []);
});

test('API-format issue parses and passes the gate', () => {
  const fields = parseIssueBody(API_BODY);
  assert.strictEqual(fields.term, 'two-pizza team');
  assert.strictEqual(fields.contributor, 'Asha');
  assert.strictEqual(fields.country, 'India');
  const result = evaluateSubmission(fields, records);
  assert.strictEqual(result.status, 'ready');
  assert.strictEqual(result.record.term_id, 'BIZ-002');
  assert.strictEqual(result.record.domain_id, '2');
});

test('issue-form-format issue parses and passes the gate', () => {
  const fields = parseIssueBody(FORM_BODY);
  assert.strictEqual(fields.term, 'home run');
  assert.strictEqual(fields.where_it_appears, '');
  assert.strictEqual(fields.layer_1, 'yes');
  const result = evaluateSubmission(fields, records, { login: 'octocat' });
  assert.strictEqual(result.status, 'ready');
  assert.strictEqual(result.record.contributor, 'octocat');
  // "home run" sits in the backlog as a candidate, so approval promotes it.
  assert.strictEqual(result.replaces, 'SPORTS-009');
  assert.strictEqual(result.record.term_id, 'SPORTS-009');
  assert.strictEqual(result.record.status, 'validated');
});

test('duplicate terms are caught, including slash variants', () => {
  const fields = parseIssueBody(API_BODY.replace('two-pizza team', 'Linter'));
  const result = evaluateSubmission(fields, records);
  assert.strictEqual(result.status, 'duplicate');
});

test('thin, malformed and formula-injection submissions are rejected', () => {
  const thin = evaluateSubmission(parseIssueBody(API_BODY.replace('Pizza as the default office meeting food', 'pizza')), records);
  assert.strictEqual(thin.status, 'needs-changes');
  const other = evaluateSubmission(parseIssueBody(API_BODY.replace('Silicon Valley Business', 'Other')), records);
  assert.strictEqual(other.status, 'needs-changes');
  const inject = evaluateSubmission(parseIssueBody(API_BODY.replace('small team', '=HYPERLINK("http://x")')), records);
  assert.strictEqual(inject.status, 'needs-changes');
  const empty = evaluateSubmission(parseIssueBody('hello'), records);
  assert.strictEqual(empty.status, 'needs-changes');
});

test('site copy does not use the terms the dataset documents', () => {
  // The site explains these words. It should not lean on them in its own
  // prose. A line may opt out with the comment: copy-check-ignore
  const fs = require('node:fs');
  const path = require('node:path');
  const { readTable, CSV_PATH, termKeys } = require('../lib/dataset');
  const words = readTable(CSV_PATH).records
    .filter((r) => r.status === 'validated')
    .flatMap((r) => termKeys(r.term))
    .filter((w) => w.length >= 4);
  const dir = path.join(__dirname, '..', '..', 'site', 'src', 'components');
  const hits = [];
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.jsx'))) {
    fs.readFileSync(path.join(dir, file), 'utf-8').split('\n').forEach((line, i) => {
      if (line.includes('copy-check-ignore')) return;
      // Only text a visitor reads: JSX text and quoted strings with a space in them.
      const visible = [...line.matchAll(/>([^<>{}]+)</g), ...line.matchAll(/'([^']* [^']*)'/g)].map((m) => m[1]).join(' ').toLowerCase();
      for (const w of words) {
        if (new RegExp(`\\b${w.replace(/[^a-z0-9 ]/g, '.')}\\b`).test(visible)) hits.push(`${file}:${i + 1} uses "${w}"`);
      }
    });
  }
  assert.deepStrictEqual(hits, []);
});
