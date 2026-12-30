/* "Add from a photo": what the AI says is in the picture, and which pieces in the library are closest.
   A single photo cannot make an exact copy, so this picks from the library and borrows the size and colour. */
(function (root) {
  'use strict';

  const clean = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9' -]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
  const metres = (v) => (Number.isFinite(v) && v >= 0.05 && v <= 8 ? +v.toFixed(3) : 0);

  /* The reply is untrusted: only short plain words, believable sizes and a real colour get through. */
  function tidy(answer) {
    const a = answer || {};
    return {
      name: clean(a.name),
      words: (Array.isArray(a.words) ? a.words : []).slice(0, 6).map(clean).filter(Boolean),
      width: metres(a.width), depth: metres(a.depth), height: metres(a.height),
      colour: /^#[0-9a-f]{6}$/i.test(a.colour) ? a.colour.toLowerCase() : '',
    };
  }

  // words that describe a thing without saying what it is
  const PLAIN = new Set(['the', 'and', 'with', 'for', 'modern', 'small', 'large', 'big', 'white', 'black', 'grey', 'gray', 'brown', 'beige', 'blue', 'green', 'red', 'wood', 'wooden', 'metal', 'style', 'piece', 'set']);
  const has = (text, word) => new RegExp(`(^|[^a-z0-9])${word.replace(/[^a-z0-9 ]/g, '.')}(s|es)?([^a-z0-9]|$)`).test(text);

  /* The library pieces that best fit these phrases, the closest in size first among equals. */
  function suggest(items, phrases, size = {}, most = 8) {
    const asked = phrases.map(clean).filter(Boolean);
    const scored = items.map((entry) => {
      const name = entry.name.toLowerCase(), words = (entry.words || []).map((w) => w.toLowerCase()), group = String(entry.group || '').toLowerCase();
      let score = 0;
      asked.forEach((phrase, i) => {
        const weight = i < 2 ? 2 : 1; // what it is called counts for more than the other words
        if (name === phrase || words.includes(phrase)) score += 12 * weight;
        else if (has(name, phrase)) score += 8 * weight;
        for (const token of phrase.split(' ')) {
          if (token.length < 3 || PLAIN.has(token)) continue;
          const one = token.replace(/s$/, '');
          if (has(name, one)) score += 3 * weight;
          else if (words.some((w) => has(w, one)) || has(group, one)) score += weight;
        }
      });
      const off = size.width ? Math.abs((entry.w || 0) - size.width) : 0;
      return { entry, score, off };
    });
    return scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score || a.off - b.off).slice(0, most).map((s) => s.entry);
  }

  /* The photo's size for this piece, when it is near enough to the piece's own to be the same kind of thing. */
  function sizeFor(entry, said) {
    const near = (v, own) => (v && (!own || (v > own * 0.4 && v < own * 2.5)) ? v : 0);
    return { w: near(said.width, entry.w), h: near(said.depth, entry.h), tall: near(said.height, entry.tall) };
  }

  const Photo = { tidy, suggest, sizeFor };
  if (typeof module !== 'undefined' && module.exports) module.exports = Photo;
  else root.Photo = Photo;
})(this);
