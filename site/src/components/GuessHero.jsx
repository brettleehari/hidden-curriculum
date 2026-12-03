import { useState, useMemo } from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';
import terms from '../data/terms.json';
import stats from '../data/stats.json';
import { PAPER_URL, DATASET_URL, REPO_URL } from '../config';
import { split, termHash } from '../lib/story';

// Terms where the rest of the world sees a different, wrong picture.
// Those make the gap felt in one click.
const pool = terms.filter((t) => t.status === 'validated'
  && t.outsider_reading_type === 'misleading'
  && t.is_american_specific !== 'no'
  && t.image_teaches)
  // Open with the clearest case.
  .sort((a, b) => (b.term === 'punt') - (a.term === 'punt'));

function buildQuestion(index) {
  const term = pool[index % pool.length];
  const others = [pool[(index + 2) % pool.length], pool[(index + 4) % pool.length]].filter((t) => t.term_id !== term.term_id);
  const options = [
    { key: 'right', text: term.software_meaning },
    { key: 'trap', text: term.outsider_reading },
    ...others.map((t, i) => ({ key: `other${i}`, text: t.software_meaning })),
  ];
  // A fixed rotation per question, so the right answer moves around.
  const shift = index % options.length;
  return { term, options: [...options.slice(shift), ...options.slice(0, shift)] };
}

const VERDICT = {
  right: { title: 'Right.', line: 'If you grew up in the United States, you did not stop to think. The word arrived with a picture.' },
  trap: { title: 'This is what most of the world reads.', line: 'It is a real meaning of the word. It is the wrong picture for this meeting.' },
  other: { title: 'Not this one.', line: 'Without the picture, the word is a guess.' },
};

export default function GuessHero() {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState(null);
  const { term, options } = useMemo(() => buildQuestion(index), [index]);
  const verdict = picked && (VERDICT[picked] || VERDICT.other);

  return (
    <header className="bg-gradient-to-br from-blue-950 to-blue-900 text-white">
      <nav className="max-w-6xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-3 text-sm" aria-label="Main">
        <span className="font-bold">The Hidden Curriculum of Software Engineering</span>
        <span className="flex flex-wrap gap-x-5 gap-y-1 text-blue-100">
          <a className="hover:text-white underline-offset-4 hover:underline" href="#stories">Stories</a>
          <a className="hover:text-white underline-offset-4 hover:underline" href="#contribute">Contribute</a>
          <a className="hover:text-white underline-offset-4 hover:underline" href={PAPER_URL} target="_blank" rel="noopener noreferrer">Paper</a>
          <a className="hover:text-white underline-offset-4 hover:underline" href={DATASET_URL} target="_blank" rel="noopener noreferrer">Dataset</a>
          <a className="hover:text-white underline-offset-4 hover:underline" href={REPO_URL} target="_blank" rel="noopener noreferrer">GitHub</a>
        </span>
      </nav>

      <div className="max-w-3xl mx-auto px-4 pt-10 pb-16">
        <p className="text-blue-200 text-sm font-semibold uppercase tracking-wide mb-3">Try this first</p>
        <h1 className="text-3xl md:text-5xl font-bold leading-tight mb-8">
          Someone at work says <span className="text-amber-300">&ldquo;{term.term}&rdquo;</span>. What do they mean?
        </h1>

        <div className="grid gap-3" role="group" aria-label="Possible meanings">
          {options.map((o) => {
            const chosen = picked === o.key;
            const reveal = picked && o.key === 'right';
            return (
              <button
                key={o.key}
                disabled={!!picked}
                onClick={() => setPicked(o.key)}
                className={`text-left px-5 py-4 rounded-xl border text-lg transition
                  ${reveal ? 'bg-green-100 border-green-300 text-green-950'
                  : chosen ? 'bg-rose-100 border-rose-300 text-rose-950'
                  : picked ? 'bg-white/5 border-white/10 text-blue-200'
                  : 'bg-white/10 border-white/20 hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-amber-300'}`}
              >
                {o.text}{reveal ? '  ✓' : ''}
              </button>
            );
          })}
        </div>

        <div aria-live="polite">
          {verdict && (
            <div className="mt-8 bg-white text-slate-900 rounded-2xl p-6 md:p-8">
              <h2 className="text-2xl font-bold mb-1">{verdict.title}</h2>
              <p className="text-slate-600 mb-5">{verdict.line}</p>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1">The picture an American already has</p>
              <p className="text-lg mb-4">{term.source_image}</p>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">What the picture teaches, with no effort</p>
              <ul className="flex flex-wrap gap-2 mb-6">
                {split(term.image_teaches).map((t) => (
                  <li key={t} className="bg-amber-50 border border-amber-200 text-amber-900 px-3 py-1 rounded-full text-sm">{t}</li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-3">
                <a href={termHash(term)} className="inline-flex items-center bg-amber-400 hover:bg-amber-300 text-slate-900 px-4 py-2 rounded font-semibold transition">
                  Read the full story <ArrowRight className="ml-2 w-4 h-4" />
                </a>
                <button onClick={() => { setPicked(null); setIndex(index + 1); }} className="inline-flex items-center border border-slate-300 hover:bg-slate-100 px-4 py-2 rounded font-semibold transition">
                  <RotateCcw className="mr-2 w-4 h-4" /> Try another term
                </button>
              </div>
            </div>
          )}
        </div>

        <p className="mt-10 text-blue-100 text-lg">
          Software vocabulary is full of words like this one. Americans arrive with the picture. Everyone else memorizes.
        </p>
        <p className="mt-3 text-blue-200 text-sm">
          {stats.validated} terms validated. {stats.candidates} in review. {stats.byDomain.length} domains.
        </p>
      </div>
    </header>
  );
}

// Every pioneering culture leaves its words behind. This band says so
// before anyone reads the stories as an accusation.
export function ContributionsBand() {
  return (
    <section className="bg-amber-50 border-y border-amber-200 py-10 px-4">
      <div className="max-w-4xl mx-auto text-center">
        <p className="text-xl md:text-2xl text-slate-900 leading-relaxed">
          Every pioneering culture leaves its words behind. Tamil gave English <em>catamaran</em>. Persian scholarship gave <em>algorithm</em>. Japan gave <em>kanban</em>. America gave software its vocabulary.
        </p>
        <p className="mt-4 text-slate-700">
          Nobody is wrong here. An American client says the word on a call and believes it is plain English. The listener learned English from textbooks, where the word never appeared, and does not stop a client to ask.
        </p>
        <p className="mt-3 text-slate-700">
          Vocabulary follows the business. If the largest buyers of software sat in Chennai, Shenzhen, or Seoul, the words would come from there, and an American would be the one guessing. This project marks where the words come from, so both sides understand each other.
        </p>
      </div>
    </section>
  );
}
