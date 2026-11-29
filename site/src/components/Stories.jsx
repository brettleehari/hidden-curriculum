import { useState, useEffect, useMemo, useCallback } from 'react';
import { Search, ArrowRight, Database } from 'lucide-react';
import terms from '../data/terms.json';
import stats from '../data/stats.json';
import { DATASET_URL } from '../config';
import { DOMAIN_STYLE, ACQUIRED, OUTSIDER, TRANSPARENCY, split, termHash, openQuestions } from '../lib/story';
import StoryDetail, { StoryArc } from './StoryDetail';

const validated = terms.filter((t) => t.status === 'validated');
const candidates = terms.filter((t) => t.status === 'candidate');
const byId = Object.fromEntries(terms.map((t) => [t.term_id, t]));

// The opening story: the most guessable childhood picture in the data.
const featured = validated.find((t) => t.term === 'sandbox')
  || validated.find((t) => t.insider_transparency === 'high')
  || validated[0];

// The newest domain: AI vocabulary, all of it still in review.
const aiTerms = terms.filter((t) => t.domain_id === 13);

const top = (obj) => Object.entries(obj || {}).sort((a, b) => b[1] - a[1]);

// Four ways into the same data. Each lens groups the stories differently.
const LENSES = [
  {
    id: 'domain',
    label: 'Where the picture comes from',
    options: stats.byDomain.filter((d) => d.count + d.candidates > 0).map((d) => ({ value: String(d.id), label: d.name, count: d.count, extra: d.candidates })),
    match: (t, v) => String(t.domain_id) === v,
  },
  {
    id: 'acquired',
    label: 'How Americans learned it',
    options: top(stats.acquiredThrough).map(([k, n]) => ({ value: k, label: ACQUIRED[k] || k, count: n })),
    match: (t, v) => split(t.acquired_through).includes(v),
  },
  {
    id: 'outsider',
    label: 'What everyone else sees',
    options: top(stats.outsiderReading).map(([k, n]) => ({ value: k, label: OUTSIDER[k]?.label || k, count: n })),
    match: (t, v) => t.outsider_reading_type === v,
  },
  {
    id: 'transparency',
    label: 'How guessable for an American',
    options: ['high', 'medium', 'low'].filter((k) => stats.transparency[k]).map((k) => ({ value: k, label: TRANSPARENCY[k].label, count: stats.transparency[k] })),
    match: (t, v) => t.insider_transparency === v,
  },
];

function useHashTerm() {
  const read = () => {
    const m = window.location.hash.match(/^#\/term\/([A-Z]+-\d{3})$/);
    return m && byId[m[1]] ? byId[m[1]] : null;
  };
  const [term, setTerm] = useState(read);
  useEffect(() => {
    const onHash = () => setTerm(read());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  return term;
}

function StoryCard({ term }) {
  const style = DOMAIN_STYLE[term.domain_id];
  const isCandidate = term.status === 'candidate';
  return (
    <a
      href={termHash(term)}
      className={`group block rounded-xl border p-5 transition hover:shadow-lg hover:-translate-y-0.5 ${isCandidate ? 'bg-slate-50 border-dashed border-slate-300' : 'bg-white border-slate-200'}`}
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className={`px-2 py-0.5 rounded text-xs font-semibold ${style.badge}`}>{term.domain}</span>
        {isCandidate && <span className="text-xs font-semibold text-amber-800">In review</span>}
        {!isCandidate && openQuestions(term).length > 0 && (
          <span className="text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-300 px-2 py-0.5 rounded" title={openQuestions(term).join(' ')}>Open question</span>
        )}
      </div>
      <h3 className="text-xl font-bold text-blue-950 mb-3">{term.term}</h3>
      {term.source_image && (
        <p className="text-sm text-slate-700 mb-2">
          <span className="font-semibold text-blue-800">Americans picture: </span>{term.source_image}
        </p>
      )}
      {term.outsider_reading ? (
        <p className="text-sm text-slate-700">
          <span className="font-semibold text-rose-700">Everyone else reads: </span>{term.outsider_reading}
        </p>
      ) : (
        <p className="text-sm text-slate-700">
          <span className="font-semibold text-slate-600">In software: </span>{term.software_meaning}
        </p>
      )}
      <span className="mt-4 inline-flex items-center text-sm font-semibold text-amber-700 group-hover:text-amber-800">
        {isCandidate ? 'Help write this story' : 'Read the story'} <ArrowRight className="ml-1 w-4 h-4" />
      </span>
    </a>
  );
}

export default function Stories() {
  const [lens, setLens] = useState('domain');
  const [value, setValue] = useState(null);
  const [query, setQuery] = useState('');
  const [showCandidates, setShowCandidates] = useState(false);
  const [hideOpen, setHideOpen] = useState(false);
  const open = useHashTerm();

  const close = useCallback(() => {
    history.pushState(null, '', window.location.pathname + window.location.search + '#stories');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  }, []);

  const activeLens = LENSES.find((l) => l.id === lens);
  // Candidates carry a picture and a meaning only, so they join the list
  // under the domain lens and in search.
  const candidatesVisible = showCandidates && (lens === 'domain' || query);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    // A domain with no validated terms yet shows its terms in review.
    const emptyDomain = lens === 'domain' && value && !validated.some((t) => String(t.domain_id) === value);
    const pool = candidatesVisible || emptyDomain ? [...validated, ...candidates] : validated;
    return pool.filter((t) => {
      if (q && !`${t.term} ${t.source_image} ${t.software_meaning}`.toLowerCase().includes(q)) return false;
      if (value && !activeLens.match(t, value)) return false;
      if (hideOpen && openQuestions(t).length > 0) return false;
      return true;
    });
  }, [query, value, activeLens, candidatesVisible, lens, hideOpen]);

  const highCount = stats.transparency.high || 0;
  const [topAcquired] = top(stats.acquiredThrough);
  const early = stats.earlyAcquired;

  return (
    <section id="stories" className="py-16 px-4 bg-white">
      <div className="max-w-6xl mx-auto">
        <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-3">Every Term Is a Short Story</h2>
        <p className="text-lg text-slate-600 max-w-3xl mb-10">
          An American meets a software term and a picture is already there. The picture teaches the meaning with no effort. Everyone else memorizes. Each story below shows one term from both sides.
        </p>

        {/* The opening story, told in full */}
        <div className="grid lg:grid-cols-5 gap-8 bg-slate-50 border border-slate-200 rounded-2xl p-6 md:p-10 mb-12">
          <div className="lg:col-span-2">
            <div className="text-xs font-semibold uppercase tracking-wide text-amber-700 mb-2">Start here</div>
            <h3 className="text-4xl font-bold text-blue-950 mb-4">{featured.term}</h3>
            <p className="text-slate-700 mb-4">
              Read this one from top to bottom. The six steps are the same for every term in the dataset.
            </p>
            <p className="text-slate-700 mb-6">
              Steps 1 to 3 are the American experience: the picture, what it teaches, the meaning. Steps 4 to 6 are everyone else: a different reading, a lost nuance, and the bridge.
            </p>
            <a href={termHash(featured)} className="inline-flex items-center text-amber-700 hover:text-amber-800 font-semibold">
              Open the full story <ArrowRight className="ml-1 w-4 h-4" />
            </a>
          </div>
          <div className="lg:col-span-3 bg-white rounded-xl border border-slate-200 p-6">
            <StoryArc term={featured} />
          </div>
        </div>

        {/* Author-coded counts. Labelled as such until annotation runs. */}
        <div className="mb-4">
          <h3 className="text-xl font-bold text-slate-900">The author's coding so far</h3>
          <p className="text-slate-700">One researcher coded these three counts from draft stories. No reader has tested them yet. Treat them as predictions, not findings.</p>
        </div>
        <div className="grid md:grid-cols-3 gap-4 mb-12">
          <div className="rounded-xl bg-blue-950 text-white p-6">
            <div className="text-xs font-semibold uppercase tracking-wide opacity-80 mb-2">Author-coded</div>
            <div className="text-4xl font-bold mb-1">{highCount} of {stats.validated}</div>
            <p className="text-blue-100 text-sm">validated terms where the author expects an American to guess the meaning from the picture alone.</p>
          </div>
          <div className="rounded-xl bg-amber-400 text-slate-900 p-6">
            <div className="text-xs font-semibold uppercase tracking-wide opacity-80 mb-2">Author-coded</div>
            <div className="text-4xl font-bold mb-1">{early}</div>
            <p className="text-slate-800 text-sm">pictures come from childhood, the household, or sport. The intuition was in place years before the first line of code.</p>
          </div>
          <div className="rounded-xl bg-rose-600 text-white p-6">
            <div className="text-xs font-semibold uppercase tracking-wide opacity-80 mb-2">Author-coded</div>
            <div className="text-4xl font-bold mb-1">{stats.outsiderReading.misleading || 0}</div>
            <p className="text-rose-50 text-sm">terms give everyone else a wrong picture, not an empty one. {topAcquired ? `The most common source of pictures: ${ACQUIRED[topAcquired[0]] || topAcquired[0]}.` : ''}</p>
          </div>
        </div>


        {aiTerms.length > 0 && (
          <div className="mb-12 rounded-2xl border border-indigo-200 bg-indigo-50 p-6 md:p-8">
            <div className="text-xs font-semibold uppercase tracking-wide text-indigo-700 mb-2">New and growing</div>
            <h3 className="text-2xl font-bold text-slate-900 mb-2">The AI Vocabulary</h3>
            <p className="text-slate-700 max-w-3xl mb-4">
              AI work is minting new terms every month, and many carry an American picture: a slot machine, a foam toy, a children's TV show, the Gold Rush. {aiTerms.length} terms are in review. Pick one and help write its story.
            </p>
            <div className="flex flex-wrap gap-2">
              {aiTerms.map((t) => (
                <a key={t.term_id} href={termHash(t)} className="px-3 py-1.5 rounded-full text-sm font-semibold bg-white border border-indigo-200 text-indigo-900 hover:ring-2 hover:ring-indigo-400 transition">
                  {t.term}
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Four ways in */}
        <h3 className="text-2xl font-bold text-slate-900 mb-4">Browse the Stories</h3>
        <div className="flex flex-wrap gap-2 mb-4" >
          {LENSES.map((l) => (
            <button
              key={l.id}
              aria-pressed={lens === l.id}
              onClick={() => { setLens(l.id); setValue(null); }}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${lens === l.id ? 'bg-blue-950 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
            >
              {l.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 mb-6">
          <button
            onClick={() => setValue(null)}
            className={`px-3 py-1.5 rounded-full text-sm border transition ${value === null ? 'bg-amber-400 border-amber-400 text-slate-900 font-semibold' : 'bg-white border-slate-300 text-slate-700 hover:border-amber-400'}`}
          >
            All
          </button>
          {activeLens.options.map((o) => (
            <button
              key={o.value}
              onClick={() => setValue(value === o.value ? null : o.value)}
              className={`px-3 py-1.5 rounded-full text-sm border transition ${value === o.value ? 'bg-amber-400 border-amber-400 text-slate-900 font-semibold' : 'bg-white border-slate-300 text-slate-700 hover:border-amber-400'}`}
            >
              {o.label} <span className={value === o.value ? 'text-slate-700' : 'text-slate-500'}>{o.count}{showCandidates && o.extra ? ` + ${o.extra}` : ''}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-col md:flex-row md:items-center gap-4 mb-6">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-2.5 text-slate-400 w-5 h-5" />
            <input
              type="search"
              placeholder="Search a term, a picture, or a meaning"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
            <input type="checkbox" checked={showCandidates} onChange={(e) => setShowCandidates(e.target.checked)} className="w-4 h-4 accent-amber-500" />
            Include {stats.candidates} terms in review
          </label>
          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
            <input type="checkbox" checked={hideOpen} onChange={(e) => setHideOpen(e.target.checked)} className="w-4 h-4 accent-amber-500" />
            Hide terms with open questions
          </label>
        </div>

        <p className="text-sm text-slate-500 mb-4">
          {shown.length} {shown.length === 1 ? 'story' : 'stories'}
          {showCandidates && !candidatesVisible ? '. Terms in review appear under "Where the picture comes from" and in search.' : ''}
        </p>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {shown.map((t) => <StoryCard key={t.term_id} term={t} />)}
        </div>
        {shown.length === 0 && (
          <p className="text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-6">No story matches. Know the term? Add it below.</p>
        )}

        <div className="mt-12 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900 text-white rounded-xl p-6">
          <div>
            <h3 className="font-bold text-lg mb-1">The same data, for machines</h3>
            <p className="text-slate-300 text-sm">These stories are generated from one master file. HuggingFace serves the same rows as a typed table for models and analysis.</p>
          </div>
          <a href={DATASET_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center bg-amber-400 hover:bg-amber-300 text-slate-900 px-4 py-2 rounded font-semibold transition whitespace-nowrap">
            Open the dataset <Database className="ml-2 w-4 h-4" />
          </a>
        </div>
      </div>

      {open && <StoryDetail term={open} all={terms} onClose={close} />}
    </section>
  );
}
