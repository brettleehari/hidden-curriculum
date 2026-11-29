import { useEffect, useRef } from 'react';
import { X, ArrowRight, Eye, Lightbulb, Code2, Globe, CloudOff, Link2, PenLine } from 'lucide-react';
import {
  DOMAIN_STYLE, ACQUIRED, OUTSIDER, TRANSPARENCY, ORIGIN, split, termHash, relatedTerms, reviewUrl, openQuestions,
} from '../lib/story';

function Beat({ icon, step, title, tone, children }) {
  const Icon = icon;
  return (
    <div className="relative pl-12 pb-8 last:pb-0">
      <div className="absolute left-[18px] top-10 bottom-0 w-px bg-slate-200" aria-hidden="true" />
      <div className={`absolute left-0 top-0 w-9 h-9 rounded-full flex items-center justify-center ${tone}`}>
        <Icon className="w-4 h-4" />
      </div>
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1">{step}. {title}</div>
      {children}
    </div>
  );
}

// One term told as a story in six beats. Every sentence comes from a
// column in the master CSV.
export function StoryArc({ term }) {
  const teaches = split(term.image_teaches);
  const outsider = OUTSIDER[term.outsider_reading_type];
  // Number only the steps this term has, so a short story reads 1, 2, 3.
  let n = 0;
  const next = () => String(++n);
  return (
    <div>
      {term.source_image && (
        <Beat icon={Eye} step={next()} title="The picture" tone="bg-blue-100 text-blue-800">
          <p className="text-slate-500 text-sm mb-1">An American already has this picture.</p>
          <p className="text-lg text-slate-900">{term.source_image}</p>
        </Beat>
      )}

      {teaches.length > 0 && (
        <Beat icon={Lightbulb} step={next()} title="What the picture teaches" tone="bg-amber-100 text-amber-800">
          <p className="text-slate-500 text-sm mb-2">Before the first line of code, an American knows:</p>
          <ul className="flex flex-wrap gap-2">
            {teaches.map((t) => (
              <li key={t} className="bg-amber-50 border border-amber-200 text-amber-900 px-3 py-1 rounded-full text-sm">{t}</li>
            ))}
          </ul>
        </Beat>
      )}

      <Beat icon={Code2} step={next()} title="The software meaning" tone="bg-slate-200 text-slate-800">
        <p className="text-lg text-slate-900">{term.software_meaning}</p>
        {teaches.length > 0 && <p className="text-slate-500 text-sm mt-1">For an American, the meaning arrives with the word.</p>}
      </Beat>

      {term.outsider_reading && (
        <Beat icon={Globe} step={next()} title="What everyone else sees" tone="bg-rose-100 text-rose-800">
          <p className="text-lg text-slate-900">{term.outsider_reading}</p>
          {outsider && <p className="text-rose-700 text-sm mt-1">{outsider.line}</p>}
        </Beat>
      )}

      {term.lost_connotation && (
        <Beat icon={CloudOff} step={next()} title="What stays lost" tone="bg-violet-100 text-violet-800">
          <p className="text-slate-500 text-sm mb-1">Even after memorizing the definition:</p>
          <p className="text-slate-900">{term.lost_connotation}</p>
        </Beat>
      )}

      {term.bridge_note && (
        <Beat icon={Link2} step={next()} title="The bridge" tone="bg-green-100 text-green-800">
          <p className="bg-green-50 border border-green-200 rounded-lg p-4 text-slate-900">{term.bridge_note}</p>
          {term.neutral_alternative && (
            <p className="text-sm text-slate-600 mt-2">Plain alternative: <span className="font-semibold text-slate-900">{term.neutral_alternative}</span></p>
          )}
        </Beat>
      )}
    </div>
  );
}

function Fact({ label, children }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="text-sm text-slate-800 mt-0.5">{children}</dd>
    </div>
  );
}

export default function StoryDetail({ term, all, onClose }) {
  const panel = useRef(null);
  // Move focus into the story, keep Tab inside it, and give focus back on close.
  useEffect(() => {
    const before = document.activeElement;
    const focusable = () => [...panel.current.querySelectorAll('a[href], button:not([disabled])')];
    focusable()[0]?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key !== 'Tab') return;
      const items = focusable();
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      if (before && before.focus) before.focus();
    };
  }, [onClose, term.term_id]);

  const style = DOMAIN_STYLE[term.domain_id];
  const isCandidate = term.status === 'candidate';
  const related = isCandidate ? [] : relatedTerms(term, all);
  const transparency = TRANSPARENCY[term.insider_transparency];
  const flags = openQuestions(term);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 overflow-y-auto" onClick={onClose} role="dialog" aria-modal="true" aria-label={term.term}>
      <div className="max-w-3xl mx-auto my-6 md:my-12 px-4" onClick={(e) => e.stopPropagation()}>
        <article ref={panel} className="bg-white rounded-2xl shadow-2xl overflow-hidden">
          <header className="bg-gradient-to-r from-blue-950 to-blue-900 text-white p-6 md:p-8">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <span className={`px-2 py-1 rounded text-xs font-semibold ${style.badge}`}>
                    {term.domain}{term.subdomain ? `: ${term.subdomain}` : ''}
                  </span>
                  <span className="text-xs text-blue-200 font-mono">{term.term_id}</span>
                  {isCandidate && <span className="px-2 py-1 rounded text-xs font-semibold bg-amber-400 text-amber-950">In review</span>}
                  {term.mental_model_status === 'draft' && <span className="px-2 py-1 rounded text-xs font-semibold bg-white/15 text-blue-50">Draft story</span>}
                </div>
                <h3 className="text-3xl md:text-4xl font-bold">{term.term}</h3>
              </div>
              <button onClick={onClose} aria-label="Close" className="p-2 rounded-full hover:bg-white/10 transition">
                <X className="w-6 h-6" />
              </button>
            </div>
          </header>

          <div className="p-6 md:p-8">
            <StoryArc term={term} />

            {isCandidate ? (
              <div className="mt-8 bg-amber-50 border border-amber-200 rounded-xl p-5">
                <h4 className="font-bold text-amber-950 mb-1 flex items-center gap-2"><PenLine className="w-4 h-4" /> The rest of this story is not written yet</h4>
                <p className="text-sm text-amber-900 mb-4">
                  This term comes from the research backlog. It has a meaning and, in most cases, a picture. It still needs your first reading: what did the word mean to you before someone explained it?
                </p>
                {term.notes && <p className="text-sm text-amber-900 mb-4">Reviewer note: {term.notes}.</p>}
                <a href={reviewUrl(term)} className="inline-flex items-center bg-amber-400 hover:bg-amber-300 text-slate-900 px-4 py-2 rounded font-semibold transition">
                  Help write this story <ArrowRight className="ml-2 w-4 h-4" />
                </a>
              </div>
            ) : (
              <>
                {flags.length > 0 && (
                  <ul className="mt-6 space-y-1 bg-slate-50 border border-slate-200 rounded-lg p-4 text-sm text-slate-700">
                    {flags.map((f) => <li key={f}>{f}</li>)}
                  </ul>
                )}
                <dl className="mt-8 grid sm:grid-cols-2 gap-x-8 gap-y-5 border-t border-slate-200 pt-6">
                  {term.acquired_through && (
                    <Fact label="How Americans get the picture">{split(term.acquired_through).map((a) => ACQUIRED[a] || a).join(', ')}</Fact>
                  )}
                  {transparency && <Fact label="How guessable for an American">{transparency.line}</Fact>}
                  <Fact label="Who it stops">
                    {term.layer_1 === 'yes'
                      ? 'Everyone raised outside the United States, including native English speakers.'
                      : 'Non-native English speakers. Native English speakers outside the United States manage.'}
                  </Fact>
                  <Fact label="Measured gap">
                    {term.n_annotators
                      ? `${Math.round(term.intuition_gap * 100)} points, from ${term.n_annotators} annotators.`
                      : 'Not measured yet. Annotation opens soon.'}
                  </Fact>
                  {term.where_it_appears && <Fact label="Where it appears">{term.where_it_appears}</Fact>}
                  {term.origin_confidence && (
                    <Fact label={ORIGIN[term.origin_confidence]}>{term.origin_source || 'No source recorded yet.'}</Fact>
                  )}
                </dl>
                {term.mental_model_status === 'draft' && (
                  <p className="mt-6 text-xs text-slate-500">Draft story. The author has not confirmed "What the picture teaches", "What stays lost", and "The bridge" yet.</p>
                )}
              </>
            )}

            {related.length > 0 && (
              <div className="mt-8 border-t border-slate-200 pt-6">
                <h4 className="text-sm font-semibold uppercase tracking-wide text-slate-500 mb-3">Stories connected to this one</h4>
                <div className="flex flex-wrap gap-2">
                  {related.map((r) => (
                    <a key={r.term_id} href={termHash(r)} className={`px-3 py-1.5 rounded-full text-sm font-semibold hover:ring-2 hover:ring-amber-400 transition ${DOMAIN_STYLE[r.domain_id].badge}`}>
                      {r.term}
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        </article>
      </div>
    </div>
  );
}
