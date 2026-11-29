// Display vocabulary for the coded values in the dataset. The codes come
// from data/schema.json; the definitions live in data/codebook.md.

export const DOMAIN_STYLE = {
  1: { badge: 'bg-blue-100 text-blue-800', bar: 'bg-blue-500' },
  2: { badge: 'bg-purple-100 text-purple-800', bar: 'bg-purple-500' },
  3: { badge: 'bg-red-100 text-red-800', bar: 'bg-red-600' },
  4: { badge: 'bg-orange-100 text-orange-800', bar: 'bg-orange-500' },
  5: { badge: 'bg-cyan-100 text-cyan-800', bar: 'bg-cyan-600' },
  6: { badge: 'bg-green-100 text-green-800', bar: 'bg-green-500' },
  7: { badge: 'bg-amber-100 text-amber-800', bar: 'bg-amber-700' },
  8: { badge: 'bg-pink-100 text-pink-800', bar: 'bg-pink-500' },
  9: { badge: 'bg-stone-200 text-stone-800', bar: 'bg-stone-600' },
  10: { badge: 'bg-rose-100 text-rose-800', bar: 'bg-rose-600' },
  11: { badge: 'bg-violet-100 text-violet-800', bar: 'bg-violet-500' },
  12: { badge: 'bg-teal-100 text-teal-800', bar: 'bg-teal-500' },
  13: { badge: 'bg-indigo-100 text-indigo-800', bar: 'bg-indigo-500' },
};

export const ACQUIRED = {
  childhood: 'Childhood',
  household: 'The household',
  sport: 'Sport',
  daily_life: 'Daily life',
  tv_film: 'TV and film',
  school_history: 'School history',
  workplace: 'The workplace',
  subculture: 'A subculture',
};

export const OUTSIDER = {
  opaque: { label: 'No picture', line: 'No picture at all. The word is a sound to memorize.' },
  misleading: { label: 'Wrong picture', line: 'A different picture. The wrong one.' },
  literal: { label: 'Object without meaning', line: 'The right object, without the meaning Americans attach to it.' },
};

export const TRANSPARENCY = {
  high: { label: 'Guessed from the picture', line: 'An American who never met the software term guesses the meaning from the picture.' },
  medium: { label: 'Guessed with a hint', line: 'The picture helps an American, with a hint.' },
  low: { label: 'Jargon for everyone', line: 'The picture does not help an American either. This term is jargon for everyone, and does not support the thesis.' },
};

export const ORIGIN = {
  attested: 'Origin documented',
  popular_association: 'Origin by popular association',
  disputed: 'Origin disputed',
};

export const split = (value) => String(value || '').split(';').map((v) => v.trim()).filter(Boolean);

export function termHash(term) {
  return `#/term/${term.term_id}`;
}

// Terms connected to this one: same subdomain first, then a shared way
// of acquiring the picture, then the same domain.
export function relatedTerms(term, all, limit = 6) {
  const mine = split(term.acquired_through);
  return all
    .filter((t) => t.term_id !== term.term_id && t.status === 'validated')
    .map((t) => {
      let score = 0;
      if (t.domain_id === term.domain_id) score += 2;
      if (term.subdomain && t.subdomain === term.subdomain) score += 3;
      score += split(t.acquired_through).filter((a) => mine.includes(a)).length;
      if (term.outsider_reading_type && t.outsider_reading_type === term.outsider_reading_type) score += 1;
      return { t, score };
    })
    .filter((x) => x.score >= 2)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.t);
}

// A term still in review is completed through the contribute form.
export function reviewUrl(term) {
  return `#/contribute/${term.term_id}`;
}

// Open questions on a validated term. Shown on the card and in the story.
export function openQuestions(term) {
  if (term.status !== 'validated') return [];
  return [
    term.is_american_specific === 'no' && 'The picture is not specific to American life. Under review against the inclusion criteria.',
    term.is_metaphor === 'no' && 'This is an invented word or placeholder, not a metaphor. Under review against the inclusion criteria.',
    term.origin_confidence === 'disputed' && 'Sources disagree on the origin of this term.',
  ].filter(Boolean);
}
