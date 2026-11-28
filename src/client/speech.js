// The browser's own speech recognition and speech synthesis. Nothing here
// records or stores audio; the app only ever keeps the text.

import { forSpeech, voiceChoices } from '../shared/spoken.js';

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

// The list of voices arrives a moment after the page loads. Speaking before
// then uses the default voice, which may not be able to read Hindi at all.
const voicesLoaded = new Promise((resolve) => {
  const synth = window.speechSynthesis;
  if (!synth || synth.getVoices().length) return resolve();
  synth.addEventListener?.('voiceschanged', () => resolve(), { once: true });
  setTimeout(resolve, 2000); // some browsers never announce them
});

const AFTER_CANCEL_MS = 150; // Chrome can drop a line spoken right after cancel
let finishSpeaking = null;
let cancelledAt = 0;
let current = null; // kept so the browser does not discard it mid-sentence
const silentVoices = new Set(); // voices that failed to speak on this device

export function stopSpeaking() {
  cancelledAt = Date.now();
  finishSpeaking?.(); // first, so the cancelled line is not mistaken for a failure
  window.speechSynthesis?.cancel();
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

    const start = () => {
      if (finishSpeaking !== done) return; // stopped while waiting
      const choices = voiceChoices(synth.getVoices(), lang);
      const voice = choices.find((v) => !silentVoices.has(v.name));
      const voiceLang = voice?.lang.replace('_', '-') ?? lang;
      const words = forSpeech(text, lang, voiceLang);
      // No voice here can read it, so leave time to read it on screen.
      if (!voice && choices.length) {
        timer = setTimeout(done, words.length * 60);
        return;
      }

      const line = new SpeechSynthesisUtterance(words);
      line.lang = voiceLang;
      line.rate = 0.95;
      if (voice) line.voice = voice;
      const began = Date.now();
      const ended = (event) => {
        if (finishSpeaking !== done || current !== line) return;
        clearTimeout(timer);
        // Some voices "finish" at once without a sound. Try the next one.
        const tooQuick = Date.now() - began < Math.min(words.length * 20, 2500);
        if (voice && (tooQuick || event?.type === 'error')) {
          silentVoices.add(voice.name);
          start();
        } else done();
      };
      line.onend = ended;
      line.onerror = ended;
      current = line;
      // Some browsers never report the end of a line.
      timer = setTimeout(done, 2500 + words.length * 110);
      synth.speak(current);
    };

    voicesLoaded.then(() => {
      if (finishSpeaking !== done) return;
      const wait = cancelledAt + AFTER_CANCEL_MS - Date.now();
      if (wait > 0) timer = setTimeout(start, wait);
      else start();
    });
  });
}
