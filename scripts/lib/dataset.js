// Shared dataset logic. Every script and workflow reads and checks the
// master CSV through this file, so the rules live in one place.
// Column names, coded values and required fields come from data/schema.json.

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const CSV_PATH = path.join(ROOT, 'data', 'hidden-curriculum.csv');
const ANNOTATIONS_PATH = path.join(ROOT, 'data', 'annotations.csv');
const SCHEMA_PATH = path.join(ROOT, 'data', 'schema.json');

function loadSchema() {
  return JSON.parse(fs.readFileSync(SCHEMA_PATH, 'utf-8'));
}

const SCHEMA = loadSchema();
const COLUMNS = SCHEMA['x-columns'];
const MENTAL_MODEL = SCHEMA['x-mental-model-block'];
const MEASURED = SCHEMA['x-measured'];

const ANNOTATION_COLUMNS = [
  'term_id', 'annotator_id', 'country_raised', 'first_language', 'years_in_us',
  'guessed_meaning', 'guessed_correctly', 'annotated_on',
];

// The canonical domains. Domains 1 to 12 name where the picture comes from.
// Domain 13 names a field of use: its terms record the source of the picture
// in `subdomain`. `match` lists the lowercase prefixes a
// domain value is allowed to start with when it arrives from a form.
const DOMAINS = [
  { id: 1, prefix: 'SPORTS', name: 'American Sports', match: ['american sports'] },
  { id: 2, prefix: 'BIZ', name: 'Silicon Valley Business', match: ['silicon valley business'] },
  { id: 3, prefix: 'MIL', name: 'Military and Cold War', match: ['military'] },
  { id: 4, prefix: 'FOOD', name: 'American Food Culture', match: ['american food culture'] },
  { id: 5, prefix: 'CAR', name: 'American Car Culture', match: ['american car culture'] },
  { id: 6, prefix: 'HOUSE', name: 'American Household', match: ['american household'] },
  { id: 7, prefix: 'FRONTIER', name: 'Wild West and Frontier', match: ['wild west'] },
  { id: 8, prefix: 'POP', name: 'American Pop Culture', match: ['american pop culture'] },
  { id: 9, prefix: 'TRADE', name: 'American Industrial Trades', match: ['american industrial trades'] },
  { id: 10, prefix: 'CYBER', name: 'Cybersecurity', match: ['cybersecurity'] },
  { id: 11, prefix: 'HACK', name: 'American Hacker Subculture', match: ['american hacker subculture'] },
  { id: 12, prefix: 'SLANG', name: 'American Slang', match: ['american slang'] },
  { id: 13, prefix: 'AI', name: 'AI and Machine Learning', match: ['ai and machine learning', 'ai and ml'] },
];

function domainFromText(text) {
  const t = String(text || '').trim().toLowerCase().replace(/&/g, 'and');
  return DOMAINS.find((d) => d.match.some((m) => t.startsWith(m))) || null;
}

// RFC 4180 parser. Handles quoted fields, escaped quotes, and newlines
// inside quotes.
function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  const src = text.replace(/^﻿/, '');
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQuotes) {
      if (c === '"') {
        if (src[i + 1] === '"') { field += '"'; i++; } else { inQuotes = false; }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ',') {
      row.push(field); field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((v) => v !== '')) rows.push(row);
      row = [];
    } else {
      field += c;
    }
  }
  if (field !== '' || row.length) {
    row.push(field);
    if (row.some((v) => v !== '')) rows.push(row);
  }
  return rows;
}

function escapeCSV(value) {
  const v = value === undefined || value === null ? '' : String(value);
  return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

function readTable(file) {
  const rows = parseCSV(fs.readFileSync(file, 'utf-8'));
  const header = rows[0].map((h) => h.trim());
  const records = rows.slice(1).map((cells, idx) => {
    const rec = { _line: idx + 2, _cells: cells.length };
    header.forEach((h, i) => { rec[h] = (cells[i] || '').trim(); });
    return rec;
  });
  return { header, records };
}

function writeTable(file, columns, records) {
  const lines = [columns.join(',')];
  for (const r of records) lines.push(columns.map((c) => escapeCSV(r[c])).join(','));
  fs.writeFileSync(file, lines.join('\n') + '\n');
}

// "lint/linter" and "Lint / Linter" are the same term. So are "sunset" and
// "sunset/sunsetting": each slash-separated part counts as a key.
function termKeys(term) {
  return String(term || '')
    .toLowerCase()
    .split('/')
    .map((p) => p.replace(/\(.*?\)/g, '').replace(/[^a-z0-9#! ]+/g, ' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

// Checks one record against data/schema.json plus the domain rules.
// Returns { errors, warnings }. `requireId` is false for a submission
// with no term_id yet.
function checkRecord(rec, schema = SCHEMA, { requireId = true } = {}) {
  const errors = [];
  const warnings = [];
  const props = schema.properties;
  const status = rec.status;

  if (!props.status.enum.includes(status)) {
    errors.push(`status is "${status}", expected one of: ${props.status.enum.join(', ')}`);
  }
  const required = (schema['x-required-by-status'][status] || ['term', 'domain'])
    .filter((k) => requireId || (k !== 'term_id' && k !== 'domain_id'));
  for (const key of required) {
    if (!rec[key]) errors.push(`${key} is empty`);
  }

  for (const [key, rule] of Object.entries(props)) {
    const value = rec[key];
    if (!value) continue;
    // Minimum detail applies to validated rows. Candidates carry short notes.
    if (rule.minLength && status === 'validated' && value.length < rule.minLength) {
      errors.push(`${key} is too short (${value.length} characters, minimum ${rule.minLength})`);
    }
    if (rule.enum) {
      const values = rule['x-multi'] ? value.split(';').map((v) => v.trim()).filter(Boolean) : [value];
      for (const v of values) {
        if (!rule.enum.includes(v)) errors.push(`${key} has "${v}", expected: ${rule.enum.join(', ')}`);
      }
    }
    if (rule.pattern && !new RegExp(rule.pattern).test(value)) {
      errors.push(`${key} "${value}" does not match ${rule.pattern}`);
    }
    if ((rule.type === 'number' || rule.type === 'integer') && key !== 'domain_id') {
      const n = Number(value);
      if (Number.isNaN(n) || (rule.type === 'integer' && !Number.isInteger(n))
        || (rule.minimum !== undefined && n < rule.minimum) || (rule.maximum !== undefined && n > rule.maximum)) {
        errors.push(`${key} "${value}" is not a valid ${rule.type} in range`);
      }
    }
  }

  const domain = DOMAINS.find((d) => d.name === rec.domain) || null;
  if (rec.domain && !domain) {
    errors.push(`domain "${rec.domain}" is not one of the ${DOMAINS.length} domains`);
  }
  if (requireId) {
    const id = Number(rec.domain_id);
    if (!Number.isInteger(id) || id < 1 || id > DOMAINS.length) {
      errors.push(`domain_id "${rec.domain_id}" is not an integer from 1 to ${DOMAINS.length}`);
    } else if (domain && domain.id !== id) {
      errors.push(`domain_id ${id} does not match domain "${rec.domain}" (expected ${domain.id})`);
    }
    if (domain && rec.term_id && !rec.term_id.startsWith(`${domain.prefix}-`)) {
      errors.push(`term_id ${rec.term_id} does not carry the ${domain.prefix}- prefix of its domain`);
    }
  }

  // A confirmed mental model must be complete.
  if (rec.mental_model_status === 'confirmed') {
    for (const key of schema['x-mental-model-block']) {
      if (!rec[key]) errors.push(`mental_model_status is confirmed but ${key} is empty`);
    }
  }
  if (rec.mental_model_status && !rec.image_teaches) {
    errors.push('mental_model_status is set but image_teaches is empty');
  }

  if (status === 'validated') {
    if (!rec.mental_model_status) warnings.push('mental model block not drafted');
    for (const key of ['is_metaphor', 'is_american_specific', 'in_active_use']) {
      if (rec[key] === 'no') warnings.push(`validated, but ${key} is "no". Review against the inclusion criteria`);
    }
    if (rec.origin_confidence === 'disputed') warnings.push('origin is disputed');
    if (!rec.where_it_appears) warnings.push('where_it_appears is empty');
    if (!rec.contributor) warnings.push('contributor is empty');
  }

  for (const key of schema['x-columns']) {
    const value = rec[key] || '';
    // A cell starting with = + or @ runs as a formula when someone opens the CSV in a spreadsheet.
    if (/^[=+@]/.test(value)) errors.push(`${key} starts with "${value[0]}", a spreadsheet formula character`);
    if (value.length > 600) errors.push(`${key} is too long (${value.length} characters, maximum 600)`);
    if (/[\u0000-\u001f]/.test(value)) errors.push(`${key} contains a line break or control character`);
  }
  return { errors, warnings, domain };
}

// Full health check of the master CSV.
function checkDataset() {
  const { header, records } = readTable(CSV_PATH);
  const errors = [];
  const warnings = [];

  if (header.join(',') !== COLUMNS.join(',')) {
    errors.push('header mismatch. Expected the x-columns list in data/schema.json');
  }
  const seenIds = new Map();
  const seenTerms = new Map();
  for (const rec of records) {
    const where = `line ${rec._line} (${rec.term_id || '?'} ${rec.term || '?'})`;
    if (rec._cells !== COLUMNS.length) {
      errors.push(`${where}: ${rec._cells} columns, expected ${COLUMNS.length}`);
    }
    const res = checkRecord(rec);
    res.errors.forEach((e) => errors.push(`${where}: ${e}`));
    res.warnings.forEach((w) => warnings.push(`${where}: ${w}`));

    if (rec.term_id) {
      if (seenIds.has(rec.term_id)) errors.push(`${where}: term_id duplicates line ${seenIds.get(rec.term_id)}`);
      seenIds.set(rec.term_id, rec._line);
    }
    for (const key of termKeys(rec.term)) {
      if (seenTerms.has(key) && seenTerms.get(key) !== rec._line) {
        errors.push(`${where}: term "${key}" duplicates line ${seenTerms.get(key)}`);
      }
      seenTerms.set(key, rec._line);
    }
  }

  // Measured columns come from annotations, never from a hand edit.
  if (!fs.existsSync(ANNOTATIONS_PATH) || readTable(ANNOTATIONS_PATH).records.length === 0) {
    for (const rec of records) {
      if (MEASURED.some((k) => rec[k])) {
        errors.push(`line ${rec._line} (${rec.term_id}): measured columns are filled but data/annotations.csv has no rows`);
      }
    }
  }

  return { errors, warnings, records, stats: datasetStats(records) };
}

function countBy(records, key, multi = false) {
  const out = {};
  for (const r of records) {
    const values = multi ? String(r[key] || '').split(';').map((v) => v.trim()).filter(Boolean) : [r[key]];
    for (const v of values) if (v) out[v] = (out[v] || 0) + 1;
  }
  return out;
}

function datasetStats(records) {
  const validated = records.filter((r) => r.status === 'validated');
  const candidates = records.filter((r) => r.status === 'candidate');
  const layer1 = validated.filter((r) => r.layer_1 === 'yes').length;
  const byDomain = DOMAINS.map((d) => ({
    id: d.id,
    name: d.name,
    count: validated.filter((r) => Number(r.domain_id) === d.id).length,
    candidates: candidates.filter((r) => Number(r.domain_id) === d.id).length,
  }));
  return {
    total: records.length,
    validated: validated.length,
    candidates: candidates.length,
    rejected: records.filter((r) => r.status === 'rejected').length,
    layer1,
    layer1Pct: validated.length ? Math.round((layer1 / validated.length) * 100) : 0,
    mentalModel: countBy(validated, 'mental_model_status'),
    transparency: countBy(validated, 'insider_transparency'),
    outsiderReading: countBy(validated, 'outsider_reading_type'),
    acquiredThrough: countBy(validated, 'acquired_through', true),
    // Terms whose picture comes from childhood, the household, or sport.
    earlyAcquired: validated.filter((r) => /\b(childhood|household|sport)\b/.test(r.acquired_through || '')).length,
    annotated: records.filter((r) => Number(r.n_annotators) > 0).length,
    byDomain,
    emptyDomains: byDomain.filter((d) => d.count === 0).map((d) => d.name),
  };
}

function findDuplicate(term, records) {
  const keys = termKeys(term);
  return records.find((r) => termKeys(r.term).some((k) => keys.includes(k))) || null;
}

function nextTermId(domain, records) {
  let max = 0;
  for (const r of records) {
    const m = (r.term_id || '').match(new RegExp(`^${domain.prefix}-(\\d{3})$`));
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return `${domain.prefix}-${String(max + 1).padStart(3, '0')}`;
}

function plain(rec) {
  return Object.fromEntries(COLUMNS.map((c) => [c, rec[c] === undefined ? '' : rec[c]]));
}

module.exports = {
  ROOT, CSV_PATH, ANNOTATIONS_PATH, SCHEMA_PATH, SCHEMA, COLUMNS, MENTAL_MODEL, MEASURED,
  ANNOTATION_COLUMNS, DOMAINS,
  domainFromText, parseCSV, escapeCSV, readTable, writeTable, termKeys,
  loadSchema, checkRecord, checkDataset, datasetStats, findDuplicate, nextTermId, plain,
};
