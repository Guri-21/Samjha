// Runs one customer check from consent to summary, and connects the
// conversation logic to the microphone, the speaker, the server and the screen.

import { Cancelled, readConsent, runCheck } from '../shared/conversation.js';
import { FACTS, LANGS, LINES } from '../shared/policy.js';
import { canListen, listen, speak, stopSpeaking } from './speech.js';

export const initialView = {
  stage: 'start',
  mode: canListen ? 'voice' : 'typing',
  micProblem: !canListen,
  caption: null,
  factId: null,
  explaining: false,
  verdict: null,
  transcript: '',
  waiting: false, // an answer is wanted now
  listening: false,
  speaking: false,
  checking: false,
  dots: {},
  results: [],
  status: null,
  saved: null,
  receipt: null, // { id, consentAt, finishedAt } for the printed result
};

async function postJson(url, body) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return response.json();
}

export function createController({ update, getLang, assignment }) {
  let cancelled = false;
  let mode = initialView.mode;
  let pending = null; // the answer the conversation is waiting for
  let early = null; // a consent button tapped while the notice is being read
  let mic = null;
  let consentAt = null;

  const show = (patch) => {
    if (cancelled) return;
    update((view) => {
      const next = { ...view, ...patch };
      if (patch.verdict && next.factId)
        next.dots = { ...view.dots, [next.factId]: patch.verdict.verdict };
      if (patch.settled)
        next.dots = { ...view.dots, [patch.settled.factId]: patch.settled.final };
      return next;
    });
  };

  const check = () => {
    if (cancelled) throw new Cancelled();
  };

  const stopMic = () => {
    mic?.abort();
    mic = null;
    show({ listening: false });
  };

  const deliver = (answer) => {
    const waiting = pending;
    if (!waiting) return;
    pending = null;
    stopMic();
    show({ waiting: false });
    waiting.resolve(answer);
  };

  const setMode = (next, extra = {}) => {
    mode = next;
    show({ mode, ...extra });
  };

  const startMic = () => {
    if (!pending || mode !== 'voice') return;
    stopMic();
    const session = listen(LANGS[getLang()], {
      onText: (transcript) => show({ transcript }),
    });
    mic = session;
    show({ listening: true, transcript: '' });
    session.promise.then(
      (heard) => {
        if (mic !== session || !heard) return;
        mic = null;
        deliver({ ...heard, typed: false });
      },
      () => {
        if (mic !== session) return;
        mic = null;
        setMode('typing', { micProblem: true, listening: false });
      },
    );
  };

  const nextAnswer = () => {
    check();
    if (early) {
      const answer = early;
      early = null;
      return Promise.resolve(answer);
    }
    return new Promise((resolve, reject) => {
      pending = { resolve, reject };
      show({ waiting: true });
      startMic();
    });
  };

  const say = async (text) => {
    check();
    show({ speaking: true });
    await speak(text, LANGS[getLang()]);
    check();
    show({ speaking: false });
  };

  const sayLine = (line) => {
    show({ caption: line });
    return say(line[getLang()]);
  };

  const io = {
    lang: getLang,
    say,
    show,
    listen: nextAnswer,
    offerTyping: () => {
      stopMic();
      setMode('typing');
    },
    score: async (factId, transcript) => {
      const result = await postJson('/api/score', { factId, transcript });
      check();
      return result;
    },
  };

  async function consent() {
    show({ stage: 'consent' });
    await sayLine(LINES.consent);
    for (let misses = 0; ; misses += 1) {
      const answer = await nextAnswer();
      const reply = answer.button ?? readConsent(answer.text);
      if (reply) return reply === 'yes';
      if (misses === 2) io.offerTyping();
      await sayLine(LINES.miss);
    }
  }

  // Reads the five facts aloud until the customer says they are ready.
  async function policyCard() {
    let ready = false;
    const button = new Promise((resolve, reject) => {
      pending = {
        resolve: () => {
          ready = true;
          stopSpeaking();
          resolve();
        },
        reject,
      };
    });
    show({ stage: 'card', transcript: '' });
    const reading = (async () => {
      for (const line of [LINES.cardIntro, ...FACTS.map((f) => f.fact)]) {
        if (ready) return;
        await sayLine(line);
      }
    })();
    await Promise.all([button, reading]);
    show({ speaking: false });
  }

  async function save(results) {
    const receipt = { id: null, consentAt, finishedAt: new Date().toISOString() };
    show({ saved: 'saving', receipt });
    try {
      const body = { ...assignment, lang: getLang(), consentAt, results };
      const { id } = await postJson('/api/sessions', body);
      show({ saved: 'saved', receipt: { ...receipt, id } });
      return true;
    } catch {
      show({ saved: 'failed' });
      return false;
    }
  }

  async function run() {
    try {
      if (!(await consent())) {
        show({ stage: 'declined' });
        await sayLine(LINES.declined);
        return;
      }
      consentAt = new Date().toISOString();
      await policyCard();
      show({ stage: 'questions' });
      const { results, status } = await runCheck(io);
      show({ stage: 'summary', results, status });
      const saved = await save(results);
      check();
      await sayLine(saved ? LINES[status] : LINES.notSaved);
    } catch (error) {
      if (error.name !== 'Cancelled') throw error;
    }
  }

  return {
    run,
    answerConsent: (button) => {
      if (pending) return deliver({ button, text: '' });
      early = { button, text: '' };
      stopSpeaking();
    },
    ready: () => {
      const waiting = pending;
      pending = null;
      waiting?.resolve();
    },
    submitTyped: (text) => {
      if (!text.trim() || !pending) return;
      show({ transcript: text.trim() });
      deliver({ text: text.trim(), confidence: 0, typed: true });
    },
    tapMic: () => (mic ? mic.stop() : startMic()),
    useTyping: () => {
      stopMic();
      setMode('typing');
    },
    useVoice: () => {
      setMode('voice', { micProblem: false });
      startMic();
    },
    cancel: () => {
      cancelled = true;
      mic?.abort();
      stopSpeaking();
      pending?.reject(new Cancelled());
      pending = null;
    },
  };
}
