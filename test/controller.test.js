// The whole check, from consent to a saved result, with speech and the screen
// replaced by stand-ins. The website and the phone app share this code.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createController, createView } from '../src/shared/controller.js';
import { FACTS } from '../src/shared/policy.js';
import { judge } from '../server/scoring.js';

const GOOD = {
  premium: 'Fifty thousand every year for ten years',
  lockin: 'No, it is locked for five years',
  stop: 'I will lose part of my money',
  notfd: 'No, it is an insurance policy',
  health: 'The claim can be rejected',
};

// Plays the customer: agrees, reads the card, then types an answer each time
// one is wanted.
function customer({ answers = GOOD, post, score } = {}) {
  let view = createView(false);
  const sent = [];
  const controller = createController({
    getLang: () => 'en',
    voice: { canListen: false, speak: async () => {}, stopSpeaking: () => {} },
    score: score ?? ((factId, text) => judge(factId, text)),
    post:
      post ??
      (async (path, body) => {
        sent.push({ path, body });
        return { id: 'LIVE-001' };
      }),
    update: (change) => {
      const before = view;
      view = change(view);
      if (view.stage === 'consent' && view.waiting && !before.waiting)
        setImmediate(() => controller.answerConsent('yes'));
      if (view.stage === 'card' && before.stage !== 'card')
        setImmediate(() => controller.ready());
      if (view.stage === 'questions' && view.waiting && !before.waiting)
        setImmediate(() => controller.submitTyped(answers[view.factId]));
    },
  });
  return { controller, sent, view: () => view };
}

test('five good answers are verified and saved once', async () => {
  const { controller, sent, view } = customer();
  await controller.run();
  assert.equal(view().stage, 'summary');
  assert.equal(view().status, 'verified');
  assert.equal(view().receipt.id, 'LIVE-001');
  assert.deepEqual(sent.map((s) => s.path), ['/api/sessions']);
  assert.deepEqual(sent[0].body.results.map((r) => r.factId), FACTS.map((f) => f.id));
  assert.ok(sent[0].body.consentAt);
});

test('one wrong answer is explained, asked again and flagged', async () => {
  const { controller, view } = customer({ answers: { ...GOOD, notfd: 'Yes, it is a fixed deposit' } });
  await controller.run();
  assert.equal(view().status, 'flagged');
  const fact = view().results.find((r) => r.factId === 'notfd');
  assert.equal(fact.attempts.length, 2);
  assert.equal(fact.final, 'wrong');
});

test('a result that could not be sent can be sent again', async () => {
  let online = false;
  const bodies = [];
  const { controller, view } = customer({
    post: async (path, body) => {
      bodies.push(body);
      if (!online) throw new Error('offline');
      return { id: 'LIVE-002' };
    },
  });
  await controller.run();
  assert.equal(view().saved, 'failed');
  const { finishedAt } = view().receipt;

  online = true;
  await controller.sendAgain();
  assert.equal(view().saved, 'saved');
  assert.equal(view().receipt.id, 'LIVE-002');
  assert.equal(view().receipt.finishedAt, finishedAt);
  assert.deepEqual(bodies[0], bodies[1]);
});

test('without its own scorer the app asks the server', async () => {
  const paths = [];
  let view = createView(false);
  const controller = createController({
    getLang: () => 'en',
    voice: { canListen: false, speak: async () => {}, stopSpeaking: () => {} },
    post: async (path, body) => {
      paths.push(path);
      return path === '/api/score' ? judge(body.factId, body.transcript) : { id: 'LIVE-003' };
    },
    update: (change) => {
      const before = view;
      view = change(view);
      if (!view.waiting || before.waiting) {
        if (view.stage === 'card' && before.stage !== 'card') setImmediate(() => controller.ready());
        return;
      }
      setImmediate(() =>
        view.stage === 'consent'
          ? controller.answerConsent('yes')
          : controller.submitTyped(GOOD[view.factId]),
      );
    },
  });
  await controller.run();
  assert.equal(paths.filter((p) => p === '/api/score').length, 5);
  assert.equal(view.status, 'verified');
});
