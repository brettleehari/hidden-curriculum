import { useState, useEffect, useMemo } from 'react';
import { Copy, Check, ExternalLink, ChevronDown, Download } from 'lucide-react';
import terms from '../data/terms.json';
import stats from '../data/stats.json';
import { REPO_URL, REVIEW_SHEET_URL } from '../config';

const EDIT_URL = `${REPO_URL}/edit/main/data/hidden-curriculum.csv`;
const byId = Object.fromEntries(terms.map((t) => [t.term_id, t]));

const blank = {
  term: '', domain_id: '1', software_meaning: '', outsider_reading: '',
  source_image: '', image_teaches: '', where_it_appears: '', layer_1: '',
  neutral_alternative: '', contributor: '', country: '',
};

// Keep a pasted value on one CSV line and stop spreadsheet formulas.
// \s covers line breaks and tabs; the filter drops any other control character.
const tidy = (v) => [...String(v || '')].filter((c) => c >= ' ' || /\s/.test(c)).join('').replace(/\s+/g, ' ').trim().replace(/^[=+@]+/, '');
const csvCell = (v) => (/[",]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

function readHash() {
  const m = window.location.hash.match(/^#\/contribute\/([A-Z]+-\d{3})$/);
  return m && byId[m[1]] && byId[m[1]].status === 'candidate' ? byId[m[1]] : null;
}

// A term in review arrives with what the backlog already knows about it.
const fromTerm = (t) => (t ? {
  ...blank,
  term: t.term,
  domain_id: String(t.domain_id),
  software_meaning: t.software_meaning || '',
  source_image: t.source_image || '',
} : blank);

const field = 'w-full px-4 py-2 border border-slate-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500';
const label = 'block text-sm font-semibold text-slate-900 mb-1';
const hint = 'text-sm text-slate-600 mb-2';

// Contributions arrive as pull requests. This form builds the CSV row and
// walks the contributor through GitHub's web editor. No account on any
// other service, no server.
export default function ContributeForm() {
  const [existing, setExisting] = useState(readHash);
  const [form, setForm] = useState(() => fromTerm(readHash()));
  const [built, setBuilt] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const scroll = () => document.getElementById('contribute')?.scrollIntoView({ behavior: 'smooth' });
    const onHash = () => {
      const t = readHash();
      setExisting(t);
      setForm(fromTerm(t));
      setBuilt(false);
      if (t) scroll();
    };
    window.addEventListener('hashchange', onHash);
    if (readHash()) scroll();
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const set = (e) => { setBuilt(false); setForm((f) => ({ ...f, [e.target.name]: e.target.value })); };
  const domain = stats.byDomain.find((d) => String(d.id) === form.domain_id);

  const { row, termId } = useMemo(() => {
    // An existing candidate keeps its ID while its domain is unchanged.
    const keep = existing && String(existing.domain_id) === form.domain_id;
    const id = keep ? existing.term_id : domain.nextId;
    const note = form.country ? `Contributor raised in ${tidy(form.country)}` : '';
    const record = {
      ...(existing || {}),
      term_id: id,
      term: tidy(form.term),
      status: 'candidate',
      review_state: 'unreviewed',
      domain: domain.name,
      domain_id: String(domain.id),
      source_image: tidy(form.source_image),
      image_teaches: tidy(form.image_teaches),
      software_meaning: tidy(form.software_meaning),
      outsider_reading: tidy(form.outsider_reading),
      where_it_appears: tidy(form.where_it_appears),
      neutral_alternative: tidy(form.neutral_alternative),
      mental_model_status: tidy(form.image_teaches) ? 'draft' : '',
      layer_1: form.layer_1,
      notes: [existing?.notes, note].filter(Boolean).join('. '),
      contributor: tidy(form.contributor) || existing?.contributor || 'Community contributor',
      source_citation: existing?.source_citation || 'Community contribution',
    };
    return { termId: id, row: stats.columns.map((c) => csvCell(String(record[c] ?? ''))).join(',') };
  }, [form, existing, domain]);

  const duplicate = !existing && form.term.trim()
    && terms.find((t) => t.term.toLowerCase().split('/').map((s) => s.trim()).includes(form.term.trim().toLowerCase()));

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(row);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section id="contribute" className="py-16 px-4 bg-slate-50 border-t border-slate-200">
      <div className="max-w-3xl mx-auto">
        <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-3">Add a Term</h2>
        <p className="text-lg text-slate-700 mb-2">
          You only need two things: a term, and what you first thought it meant. If you grew up outside the United States, your first reading is the evidence this project needs.
        </p>
        <p className="text-slate-600 mb-8">
          Terms arrive as pull requests on GitHub. This form writes the row for you. You need a GitHub account.
        </p>

        <div className="mb-8 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-xl font-bold text-slate-900 mb-2">Review the terms, no account needed</h3>
          <p className="text-slate-700 mb-4">
            Every term is open for review, including the validated ones. Download the sheet, answer for the terms you know, and send it back to the author. Ten honest rows help more than 300 guesses.
          </p>
          <a href={REVIEW_SHEET_URL} download className="inline-flex items-center bg-slate-900 hover:bg-slate-700 text-white px-5 py-2.5 rounded-lg font-semibold transition">
            <Download className="mr-2 w-4 h-4" /> Download the review sheet (Excel)
          </a>
        </div>

        {existing && (
          <div className="mb-6 bg-amber-50 border border-amber-300 rounded-lg p-4 text-amber-950">
            You are completing <strong>{existing.term}</strong> ({existing.term_id}), a term already in review.{' '}
            <a href="#contribute" className="underline font-semibold">Start a new term instead</a>
          </div>
        )}

        <form onSubmit={(e) => { e.preventDefault(); setBuilt(true); }} className="bg-white rounded-xl border border-slate-200 p-6 md:p-8 space-y-6">
          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <label className={label} htmlFor="c-term">The term</label>
              <input id="c-term" name="term" value={form.term} onChange={set} required readOnly={!!existing} placeholder="e.g. ballpark figure" className={field} />
              {duplicate && (
                <p className="text-sm text-rose-700 mt-2">
                  Already in the dataset as {duplicate.term_id}.{' '}
                  {duplicate.status === 'candidate'
                    ? <a className="underline font-semibold" href={`#/contribute/${duplicate.term_id}`}>Complete it instead</a>
                    : <a className="underline font-semibold" href={`#/term/${duplicate.term_id}`}>Read its story</a>}
                </p>
              )}
            </div>
            <div>
              <label className={label} htmlFor="c-domain">Where does the picture come from?</label>
              <select id="c-domain" name="domain_id" value={form.domain_id} onChange={set} className={field}>
                {stats.byDomain.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className={label} htmlFor="c-outsider">What did you think it meant the first time?</label>
            <p className={hint}>Your honest first reading, even if it was "nothing at all".</p>
            <textarea id="c-outsider" name="outsider_reading" value={form.outsider_reading} onChange={set} required minLength={10} rows={2} className={field} />
          </div>

          <div>
            <label className={label} htmlFor="c-meaning">What does it mean at work?</label>
            <textarea id="c-meaning" name="software_meaning" value={form.software_meaning} onChange={set} required minLength={10} rows={2} className={field} />
          </div>

          <details className="group border border-slate-200 rounded-lg">
            <summary className="flex items-center justify-between cursor-pointer px-4 py-3 font-semibold text-slate-900 select-none">
              More detail, if you have it
              <ChevronDown className="w-5 h-5 transition group-open:rotate-180" />
            </summary>
            <div className="px-4 pb-4 space-y-5">
              <div>
                <label className={label} htmlFor="c-image">The picture an American has</label>
                <p className={hint}>The scene from American life, not the software.</p>
                <textarea id="c-image" name="source_image" value={form.source_image} onChange={set} rows={2} className={field} />
              </div>
              <div>
                <label className={label} htmlFor="c-teaches">What the picture teaches</label>
                <p className={hint}>Short phrases separated by semicolons. e.g. Contained; safe; mess stays inside</p>
                <textarea id="c-teaches" name="image_teaches" value={form.image_teaches} onChange={set} rows={2} className={field} />
              </div>
              <div>
                <label className={label} htmlFor="c-where">Where you met it</label>
                <input id="c-where" name="where_it_appears" value={form.where_it_appears} onChange={set} placeholder="A tool, a meeting, a document" className={field} />
              </div>
              <fieldset>
                <legend className={label}>Would a native English speaker from outside the United States understand it?</legend>
                <div className="flex flex-wrap gap-6 mt-1">
                  {[['yes', 'No, they would be lost too'], ['no', 'Yes, they would manage'], ['', 'Not sure']].map(([v, text]) => (
                    <label key={text} className="flex items-center gap-2 cursor-pointer">
                      <input type="radio" name="layer_1" value={v} checked={form.layer_1 === v} onChange={set} className="w-4 h-4" />
                      <span className="text-slate-800">{text}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <div>
                <label className={label} htmlFor="c-alt">A plain alternative</label>
                <input id="c-alt" name="neutral_alternative" value={form.neutral_alternative} onChange={set} className={field} />
              </div>
              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <label className={label} htmlFor="c-name">Your name, for credit</label>
                  <input id="c-name" name="contributor" value={form.contributor} onChange={set} className={field} />
                </div>
                <div>
                  <label className={label} htmlFor="c-country">Where you grew up</label>
                  <input id="c-country" name="country" value={form.country} onChange={set} className={field} />
                </div>
              </div>
            </div>
          </details>

          <button type="submit" className="bg-amber-400 hover:bg-amber-300 text-slate-900 px-6 py-3 rounded-lg font-semibold transition">
            Build my row
          </button>
        </form>

        {built && (
          <div className="mt-8 bg-white rounded-xl border-2 border-green-300 p-6 md:p-8" aria-live="polite">
            <h3 className="text-xl font-bold text-slate-900 mb-1">Your row is ready</h3>
            <p className="text-slate-700 mb-4">ID <code className="bg-slate-100 px-1.5 py-0.5 rounded">{termId}</code>. Three steps turn it into a pull request.</p>
            <pre className="bg-slate-900 text-slate-100 text-xs rounded-lg p-4 overflow-x-auto whitespace-pre-wrap break-all mb-4">{row}</pre>
            <ol className="space-y-4 text-slate-800">
              <li className="flex flex-wrap items-center gap-3">
                <span className="font-bold">1.</span>
                <button onClick={copy} className="inline-flex items-center bg-slate-900 hover:bg-slate-700 text-white px-4 py-2 rounded font-semibold transition">
                  {copied ? <Check className="mr-2 w-4 h-4" /> : <Copy className="mr-2 w-4 h-4" />}{copied ? 'Copied' : 'Copy row'}
                </button>
              </li>
              <li className="flex flex-wrap items-center gap-3">
                <span className="font-bold">2.</span>
                <a href={EDIT_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center bg-slate-900 hover:bg-slate-700 text-white px-4 py-2 rounded font-semibold transition">
                  Open the file on GitHub <ExternalLink className="ml-2 w-4 h-4" />
                </a>
                <span className="basis-full text-sm text-slate-600">
                  {existing && termId === existing.term_id
                    ? `Find the line starting with ${termId} and replace the whole line with your row.`
                    : 'Scroll to the end of the file and paste your row on a new line.'}
                </span>
              </li>
              <li>
                <span className="font-bold">3.</span> Press "Commit changes", then "Create pull request". Suggested title: <em>Add term: {tidy(form.term)}</em>
              </li>
            </ol>
            <p className="mt-5 text-sm text-slate-600">
              An automated check validates your row and reports what changed. A maintainer reviews it. After the merge, your term appears here, on HuggingFace, and in the paper's appendix.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
