// Decides what is spoken and by which voice. The screen keeps the original text.

const RUPEES = { hi: 'रुपये', en: 'rupees' };

// The numbers used in the English lines. A Hindi voice would say digits in
// Hindi, so they are written out when it reads English.
const IN_WORDS = { '50,000': 'fifty thousand', 10: 'ten', 5: 'five', 2: 'two' };

const tag = (voice) => voice.lang.replace('_', '-');

/**
 * The voices to try for a language, best first. Chrome's online Google Hindi
 * voice reads Hindi and English, so one speaker is used for both.
 */
export function voiceChoices(voices, lang) {
  const ranked = [
    ...voices.filter((v) => tag(v) === 'hi-IN' && v.name.startsWith('Google')),
    ...voices.filter((v) => tag(v) === lang),
    ...voices.filter((v) => tag(v).startsWith(lang.slice(0, 2))),
  ];
  return [...new Set(ranked)];
}

export function forSpeech(text, lang, voiceLang = lang) {
  const code = lang.slice(0, 2);
  // Some voices skip the rupee sign. Commas count only between digits, so the
  // one after "₹50,000," stays put.
  let spoken = text.replace(
    /₹\s?(\d{1,3}(?:,\d{2,3})+|\d+)/g,
    `$1 ${RUPEES[code] ?? RUPEES.en}`,
  );
  // "(FD)" in brackets is read more clearly as letters set off by commas.
  if (code === 'hi') spoken = spoken.replace(/\s?\(FD\)/g, ', एफ डी,').replace(/\bFD\b/g, 'एफ डी');
  if (code === 'en' && voiceLang.startsWith('hi'))
    spoken = spoken.replace(/\d+(?:,\d+)*/g, (n) => IN_WORDS[n] ?? n);
  return spoken;
}
