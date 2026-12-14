/* Matching words typed in the search box (the masthead's suggestions and the results page; lib/feed.ts builds the
   indexes with the same norm). */

/** NFKC, lower case: 全角 / 半角 and upper / lower case match each other */
export const norm = (s: string) => s.normalize('NFKC').toLowerCase();

/** the words of a query (spaces, 全角 spaces and commas split them) */
export const terms = (q: string) => norm(q).split(/[\s,、]+/).filter(Boolean);

/** every word of the query is somewhere in the text (already normalised) */
export const matchesAll = (text: string, words: string[]) => words.length > 0 && words.every((w) => text.includes(w));

export const RESULTS = (q: string) => `/results?search_query=${encodeURIComponent(q.trim())}`;
