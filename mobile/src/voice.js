// Speech on the phone. Speaking works everywhere. Listening needs a native
// module that is not part of Expo Go, so there the app asks for typed answers.

import { requireOptionalNativeModule } from 'expo';
import * as Speech from 'expo-speech';
import { forSpeech } from '../../src/shared/spoken.js';

const native = requireOptionalNativeModule('ExpoSpeechRecognition');
const Recognizer = native
  ? require('expo-speech-recognition').ExpoSpeechRecognitionModule
  : null;

export const canListen = Boolean(Recognizer?.isRecognitionAvailable());

const SILENCE_MS = 2000; // stop this long after the customer stops talking
const START_MS = 8000; // time allowed to begin talking
const MAX_MS = 15000; // longest single answer
const END_MS = 1500; // some phones never report the end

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
  let aborted = false;
  let started = false;
  let stop = () => {};
  let finish = () => {};

  const hear = () =>
    new Promise((resolve, reject) => {
      const finals = []; // the phrases already settled
      const sure = [];
      const timers = {};
      let latest = ''; // the phrase still being heard
      let failure = null;
      let begun = false;
      let settled = false;

      const text = () => [...finals, latest].filter(Boolean).join(' ');

      const events = [
        Recognizer.addListener('start', () => {
          begun = true;
        }),
        Recognizer.addListener('result', ({ results, isFinal }) => {
          const { transcript = '', confidence = 0 } = results[0] ?? {};
          latest = transcript.trim();
          if (isFinal) {
            if (latest) finals.push(latest);
            latest = '';
            if (confidence > 0) sure.push(confidence);
          }
          onText?.(text());
          clearTimeout(timers.silence);
          timers.silence = setTimeout(stop, SILENCE_MS);
        }),
        // A recording that was just cancelled can still report 'aborted' and
        // 'end' after this one is set up. Those are not about this answer.
        Recognizer.addListener('error', ({ error }) => {
          if (error !== 'aborted') failure = error;
        }),
        Recognizer.addListener('end', () => {
          if (begun || failure) finish();
        }),
      ];

      finish = () => {
        if (settled) return;
        settled = true;
        Object.values(timers).forEach(clearTimeout);
        events.forEach((event) => event.remove());
        if (aborted) resolve(null);
        else if (UNUSABLE.includes(failure)) reject(new Error(failure));
        else {
          const confidence = sure.length ? sure.reduce((a, b) => a + b) / sure.length : 0;
          resolve({ text: text(), confidence });
        }
      };

      stop = () => {
        Recognizer.stop();
        timers.end ??= setTimeout(finish, END_MS);
      };

      timers.silence = setTimeout(stop, START_MS);
      timers.max = setTimeout(stop, MAX_MS);
      started = true;
      Recognizer.start({
        lang,
        interimResults: true,
        maxAlternatives: 1,
        continuous: false,
        // Keeps Samjha's own voice on the loudspeaker, not the earpiece.
        iosCategory: {
          category: 'playAndRecord',
          categoryOptions: ['defaultToSpeaker', 'allowBluetooth'],
          mode: 'default',
        },
      });
    });

  const promise = Recognizer.requestPermissionsAsync().then(({ granted }) => {
    if (aborted) return null;
    if (!granted) throw new Error('not-allowed');
    return hear();
  });

  return {
    promise,
    stop: () => stop(),
    abort: () => {
      aborted = true;
      if (started) Recognizer.abort();
      finish();
    },
  };
}

let finishSpeaking = null;

export function stopSpeaking() {
  const done = finishSpeaking;
  finishSpeaking = null;
  done?.();
  Speech.stop();
}

/** Speaks one line and resolves when it has finished. */
export function speak(text, lang) {
  if (finishSpeaking) stopSpeaking();
  return new Promise((resolve) => {
    const words = forSpeech(text, lang);
    let timer;
    const done = () => {
      clearTimeout(timer);
      if (finishSpeaking === done) finishSpeaking = null;
      resolve();
    };
    finishSpeaking = done;
    // In case the phone never reports the end of a line.
    timer = setTimeout(done, 2500 + words.length * 110);
    Speech.speak(words, {
      language: lang,
      rate: 0.95,
      onDone: done,
      onStopped: done,
      onError: done,
    });
  });
}
