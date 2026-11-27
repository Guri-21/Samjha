// The browser's own speech recognition and speech synthesis. Nothing here
// records or stores audio; the app only ever keeps the text.

const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
export const canListen = Boolean(Recognition);

const SILENCE_MS = 2000; // stop this long after the customer stops talking
const START_MS = 8000; // time allowed to begin talking
const MAX_MS = 15000; // longest single answer

// Errors that mean voice will not work here, so typing takes over.
const UNUSABLE = [
  'not-allowed', 'service-not-allowed', 'audio-capture', 'network',
  'language-not-supported',
];

/**
 * Listens for one answer.
 * Returns { promise, stop, abort }. The promise resolves with
 * { text, confidence }, or null if aborted, and rejects if voice is unusable.
 */
export function listen(lang, { onText } = {}) {
  let recognition;
  let aborted = false;
  let stop = () => {};

  const promise = new Promise((resolve, reject) => {
    let text = '';
    let confidence = 0;
    let failure = null;
    let settled = false;
    const timers = {};

    const finish = () => {
      if (settled) return;
      settled = true;
      Object.values(timers).forEach(clearTimeout);
      if (aborted) resolve(null);
      else if (UNUSABLE.includes(failure)) reject(new Error(failure));
      else resolve({ text, confidence });
    };

    stop = () => {
      recognition.stop();
      // Some phones never report the end, so do not wait forever.
      timers.end ??= setTimeout(finish, 1500);
    };

    try {
      recognition = new Recognition();
      recognition.lang = lang;
      // Android Chrome repeats words in continuous mode.
      recognition.continuous = !/android/i.test(navigator.userAgent);
      recognition.interimResults = true;

      recognition.onresult = (event) => {
        const results = Array.from(event.results);
        text = results.map((r) => r[0].transcript.trim()).join(' ').trim();
        const sure = results
          .filter((r) => r.isFinal && r[0].confidence > 0)
          .map((r) => r[0].confidence);
        confidence = sure.length ? sure.reduce((a, b) => a + b) / sure.length : 0;
        onText?.(text);
        clearTimeout(timers.silence);
        timers.silence = setTimeout(stop, SILENCE_MS);
      };
      recognition.onerror = (event) => {
        failure = event.error;
      };
      recognition.onend = finish;

      timers.silence = setTimeout(stop, START_MS);
      timers.max = setTimeout(stop, MAX_MS);
      recognition.start();
    } catch (error) {
      reject(error);
    }
  });

  return {
    promise,
    stop: () => stop(),
    abort: () => {
      aborted = true;
      recognition?.abort();
    },
  };
}

let finishSpeaking = null;

export function stopSpeaking() {
  window.speechSynthesis?.cancel();
  finishSpeaking?.();
}

/** Speaks one line and resolves when it has finished. */
export function speak(text, lang) {
  if (finishSpeaking) stopSpeaking();
  return new Promise((resolve) => {
    const synth = window.speechSynthesis;
    let timer;
    const done = () => {
      clearTimeout(timer);
      if (finishSpeaking === done) finishSpeaking = null;
      resolve();
    };
    finishSpeaking = done;

    if (!synth) {
      timer = setTimeout(done, 1500);
      return;
    }
    const line = new SpeechSynthesisUtterance(text);
    line.lang = lang;
    line.rate = 0.95;
    const voices = synth.getVoices();
    const voice =
      voices.find((v) => v.lang.replace('_', '-') === lang) ??
      voices.find((v) => v.lang.startsWith(lang.slice(0, 2)));
    if (voice) line.voice = voice;
    line.onend = done;
    line.onerror = done;
    // Some browsers never report the end of a line.
    timer = setTimeout(done, 2500 + text.length * 110);
    synth.speak(line);
  });
}
