// Turns messy speech-recognition text (Hindi, Hinglish or English, in
// Devanagari or Latin script) into something the scorer can compare.

const DEVANAGARI_DIGITS = '०१२३४५६७८९';

export function normalise(input) {
  return String(input ?? '')
    .normalize('NFD')
    .replace(/़/g, '') // nukta: हज़ार and हजार are the same word
    .replace(/ँ/g, 'ं') // chandrabindu: हाँ and हां
    .normalize('NFC')
    .toLowerCase()
    .replace(/[०-९]/g, (d) => String(DEVANAGARI_DIGITS.indexOf(d)))
    .replace(/(\d),(?=\d)/g, '$1') // 50,000 -> 50000
    .replace(/['’]/g, '') // can't -> cant
    .replace(/(\d)([^\d\s.])/g, '$1 $2') // 50k -> 50 k
    .replace(/[^\p{L}\p{M}\p{N}\s.]/gu, ' ')
    .replace(/\.(?!\d)/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/(\d) (?=(?:00 )?000(?!\d))/g, '$1') // Chrome writes "50 000"
    .trim();
}

const words = (map) =>
  new Map(
    Object.entries(map).flatMap(([value, list]) =>
      list.split(' ').map((w) => [normalise(w), Number(value)]),
    ),
  );

const UNITS = words({
  1: 'one ek एक',
  2: 'two',
  3: 'three teen तीन',
  4: 'four char chaar चार',
  5: 'five paanch panch पांच पाँच',
  6: 'six chhe che chah छह छः',
  7: 'seven saat सात',
  8: 'eight aath आठ',
  9: 'nine nau नौ',
  10: 'ten das dus दस',
  15: 'fifteen pandrah पंद्रह',
  20: 'twenty bees बीस',
  50: 'fifty pachas pachaas पचास',
});

const MULTIPLIERS = words({
  100: 'hundred sau सौ',
  1000: 'thousand hazar hazaar hajar hajaar k हजार',
  100000: 'lakh lac lakhs लाख',
});

// "do" / "दो" means 2 in Hindi but also "do" or "give", so it only counts
// when a unit follows it.
const AFTER_DO = /^(saal|sal|hazar|hazaar|hajar|lakh|साल|हजार|लाख)/;

/** Replaces number words with digits: "pachaas hazaar" -> "50000". */
export function toDigits(text) {
  const tokens = normalise(text).split(' ').filter(Boolean);
  const out = [];
  let current = null;
  const flush = () => {
    if (current !== null) out.push(String(current));
    current = null;
  };
  tokens.forEach((token, i) => {
    const isDo =
      (token === 'do' || token === 'दो') && AFTER_DO.test(tokens[i + 1] ?? '');
    if (/^\d+(\.\d+)?$/.test(token)) {
      flush();
      current = Number(token);
    } else if (isDo || UNITS.has(token)) {
      flush();
      current = isDo ? 2 : UNITS.get(token);
    } else if (MULTIPLIERS.has(token) && current !== null) {
      current *= MULTIPLIERS.get(token);
    } else {
      flush();
      out.push(token);
    }
  });
  flush();
  return out.join(' ');
}

/**
 * Builds a matcher for a list of words or phrases. Matching is by whole word,
 * so "no" does not match "nominee". A trailing * matches any ending.
 */
export function matcher(list) {
  const pattern = list
    .map((entry) => {
      const stem = entry.endsWith('*');
      const body = normalise(stem ? entry.slice(0, -1) : entry);
      return body.replace(/[.]/g, '\\.') + (stem ? '[^ ]*' : '');
    })
    .join('|');
  const find = new RegExp(`(?<=^| )(?:${pattern})(?= |$)`, 'u');
  const all = new RegExp(find.source, 'gu');
  return {
    test: (text) => find.test(text),
    strip: (text) => text.replace(all, ' ').replace(/\s+/g, ' ').trim(),
  };
}
