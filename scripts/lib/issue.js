// Turns a GitHub issue into a dataset record and judges it.
// Two body formats exist and both are supported:
//   1. The API format written by api/submit-term.js:  **Term:** playbook
//   2. The issue form format written by GitHub:       ### Term\n\nplaybook

const { DOMAINS, checkRecord, findDuplicate, nextTermId, domainFromText, plain } = require('./dataset');

// field key -> labels used across the two formats
const FIELD_LABELS = {
  term: ['Term'],
  domain: ['Cultural Domain'],
  source_image: ['What Americans See'],
  image_teaches: ['What the Image Teaches (optional)', 'What the Image Teaches'],
  software_meaning: ['What Software Means'],
  where_it_appears: ['Where It Appears'],
  outsider_reading: ['What Non-Americans Read'],
  layer_1: ['Affects All Non-Americans?', 'Affects All Non-Americans'],
  neutral_alternative: ['Neutral Alternative'],
  contributor: ['Contributor', 'Your Name (optional)', 'Your Name'],
  country: ['Your Country (optional)', 'Your Country'],
  story: ['Personal Story', 'Your Story (optional)', 'Your Story'],
};

const EMPTY = /^(_no response_|none|n\/a|-)?$/i;

function clean(value) {
  const v = String(value || '').replace(/[\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim();
  return EMPTY.test(v) ? '' : v;
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseIssueBody(body) {
  const text = String(body || '').replace(/\r\n/g, '\n');
  const fields = {};

  // Issue form format: split on "### Heading".
  const sections = {};
  const parts = text.split(/^###\s+/m).slice(1);
  for (const part of parts) {
    const nl = part.indexOf('\n');
    const heading = (nl === -1 ? part : part.slice(0, nl)).trim().toLowerCase();
    sections[heading] = nl === -1 ? '' : part.slice(nl + 1);
  }

  for (const [key, labels] of Object.entries(FIELD_LABELS)) {
    let value = '';
    for (const label of labels) {
      if (sections[label.toLowerCase()] !== undefined) {
        value = clean(sections[label.toLowerCase()]);
        break;
      }
      const m = text.match(new RegExp(`^\\*\\*${escapeRe(label)}:?\\*\\*:?[ \\t]*(.*)$`, 'mi'));
      if (m) { value = clean(m[1]); break; }
    }
    fields[key] = value;
  }

  // API format writes "Name from Country" on one line.
  const from = fields.contributor.match(/^(.*?)\s+from\s+(.+)$/i);
  if (from) {
    fields.contributor = clean(from[1]);
    if (!fields.country) fields.country = clean(from[2]);
  }
  if (/^anonymous$/i.test(fields.contributor)) fields.contributor = '';

  const a = fields.layer_1.toLowerCase();
  fields.layer_1 = a.startsWith('yes') ? 'yes' : a.startsWith('no') ? 'no' : a;
  return fields;
}

// Judges a submission against the schema and the current dataset.
// status: 'ready' | 'needs-changes' | 'duplicate'
// A submission matching a candidate row promotes that row instead of
// counting as a duplicate. `replaces` then names the row to overwrite.
function evaluateSubmission(fields, records, { login = '' } = {}) {
  const domain = domainFromText(fields.domain);
  const existing = fields.term ? findDuplicate(fields.term, records) : null;
  const promoting = existing && existing.status === 'candidate' ? existing : null;

  const record = plain({
    ...(promoting ? plain(promoting) : {}),
    term: promoting ? promoting.term : fields.term,
    status: 'validated',
    domain: domain ? domain.name : fields.domain,
    subdomain: domain && fields.domain.includes(':') ? fields.domain.split(':').slice(1).join(':').trim() : '',
    source_image: fields.source_image,
    image_teaches: fields.image_teaches,
    software_meaning: fields.software_meaning,
    outsider_reading: fields.outsider_reading,
    where_it_appears: fields.where_it_appears,
    neutral_alternative: fields.neutral_alternative,
    mental_model_status: fields.image_teaches ? 'draft' : '',
    layer_1: fields.layer_1,
    contributor: fields.contributor || login || 'Community contributor',
    source_citation: 'Community contribution',
  });
  record.term_id = '';
  record.domain_id = '';

  const { errors, warnings } = checkRecord(record, undefined, { requireId: false });
  if (/^other\b/i.test(fields.domain)) {
    const i = errors.findIndex((e) => e.startsWith('domain "'));
    if (i !== -1) errors.splice(i, 1);
    errors.push('domain is "Other". A maintainer must assign one of the ' + DOMAINS.length + ' domains before approval');
  }

  if (existing && !promoting) {
    return { status: 'duplicate', record, errors, warnings, duplicate: existing, replaces: null };
  }
  if (errors.length) return { status: 'needs-changes', record, errors, warnings, duplicate: null, replaces: null };

  record.domain_id = String(domain.id);
  // A promoted candidate keeps its ID unless the domain changed.
  const keepId = promoting && promoting.term_id.startsWith(`${domain.prefix}-`);
  record.term_id = keepId ? promoting.term_id : nextTermId(domain, records);
  return {
    status: 'ready', record, errors, warnings, duplicate: null,
    replaces: promoting ? promoting.term_id : null,
  };
}

function reportMarkdown(result) {
  const lines = ['<!-- hidden-curriculum-triage -->', '### Automated review'];
  if (result.status === 'ready') {
    lines.push('', 'All required checks pass. This submission is ready for a maintainer to review.');
    lines.push('', result.replaces
      ? `This term is already in the candidate backlog as \`${result.replaces}\`. Approval promotes it to validated as \`${result.record.term_id}\`.`
      : `Proposed ID: \`${result.record.term_id}\``);
  } else if (result.status === 'duplicate') {
    lines.push('', `The dataset already holds this term as \`${result.duplicate.term_id}\` (${result.duplicate.term}, ${result.duplicate.status}).`);
    lines.push('', 'If your entry adds a different cultural origin or a correction, say so in a comment. A maintainer will decide.');
  } else {
    lines.push('', 'This submission needs changes before review. Edit the issue and the checks run again.');
  }
  if (result.errors.length) {
    lines.push('', '**Must fix**', ...result.errors.map((e) => `- ${e}`));
  }
  if (result.warnings.length) {
    lines.push('', '**Worth adding**', ...result.warnings.map((w) => `- ${w}`));
  }
  lines.push('', 'Maintainer checklist before adding the `approved` label:');
  lines.push('- [ ] The term is a metaphor, not a literal description');
  lines.push('- [ ] The origin traces to a specific American cultural domain');
  lines.push('- [ ] The term is in active professional use');
  lines.push('- [ ] The Layer 1 answer (affects all non-Americans) is correct');
  return lines.join('\n');
}

module.exports = { parseIssueBody, evaluateSubmission, reportMarkdown };
