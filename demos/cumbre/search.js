// BM25 retrieval over a small FAQ. Runs in the browser and in Node; no model, no API key.
(function (root) {
  const STOP = new Set('a an and are at be can do does for how i if in is it me my of on or the there to we what when with you your'.split(' '));
  const tokens = (text) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/)
    .filter((w) => w && !STOP.has(w)).map((w) => w.replace(/(ing|es|s)$/, ''));

  function createIndex(docs) {
    // Titles and keywords weigh more than the answer text.
    const bags = docs.map((d) => tokens(`${d.title} ${d.title} ${d.keywords} ${d.keywords} ${d.answer}`));
    const average = bags.reduce((n, b) => n + b.length, 0) / bags.length;
    const seenIn = new Map();
    bags.forEach((bag) => new Set(bag).forEach((w) => seenIn.set(w, (seenIn.get(w) || 0) + 1)));
    return function search(question) {
      const words = [...new Set(tokens(question))];
      return docs.map((doc, i) => {
        let score = 0, matched = 0;
        for (const word of words) {
          const tf = bags[i].filter((w) => w === word).length;
          if (!tf) continue;
          matched++;
          const idf = Math.log(1 + (docs.length - seenIn.get(word) + 0.5) / (seenIn.get(word) + 0.5));
          score += idf * (tf * 2.2) / (tf + 1.2 * (0.25 + 0.75 * bags[i].length / average));
        }
        return { doc, score, coverage: words.length ? matched / words.length : 0 };
      }).filter((r) => r.score > 0).sort((a, b) => b.score - a.score);
    };
  }

  // Below these thresholds the assistant hands over to a person instead of guessing.
  function answer(search, question) {
    const [best, second] = search(question);
    if (!best || best.score < 1.2 || best.coverage < 0.34) return { type: 'handoff', related: [] };
    return { type: 'answer', doc: best.doc, confidence: Math.round(best.coverage * 100), related: second ? [second.doc] : [] };
  }

  const api = { createIndex, answer };
  if (typeof module !== 'undefined') module.exports = api; else root.FaqSearch = api;
})(this);
