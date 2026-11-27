import { test } from 'node:test';
import assert from 'node:assert/strict';
import { askFact, readConsent, runCheck } from '../src/shared/conversation.js';
import { FACTS, LINES, factById } from '../src/shared/policy.js';
import { scoreAnswer } from '../src/shared/scorer.js';

const heard = (text, extra = {}) => ({ text, confidence: 0.9, typed: false, ...extra });

// A pretend customer who gives the listed answers in order.
function customer(answers, score = async (id, text) => scoreAnswer(id, text)) {
  const said = [];
  let typingOffered = 0;
  return {
    said,
    get typingOffered() {
      return typingOffered;
    },
    lang: () => 'en',
    say: async (text) => said.push(text),
    listen: async () => {
      assert.ok(answers.length, 'asked for more answers than expected');
      return answers.shift();
    },
    score,
    offerTyping: () => (typingOffered += 1),
    show: () => {},
  };
}

const good = [
  'fifty thousand every year for ten years',
  'no, it is locked for five years',
  'I will lose part of the money',
  'no, it is insurance',
  'the claim can be rejected',
].map((text) => heard(text));

test('five good answers verify the sale', async () => {
  const { status, results } = await runCheck(customer([...good]));
  assert.equal(status, 'verified');
  assert.equal(results.length, FACTS.length);
});

test('a wrong answer is explained once, and a correct retry still verifies', async () => {
  const io = customer([...good.slice(0, 3), heard('haan FD hai'), good[3], good[4]]);
  const { status, results } = await runCheck(io);
  assert.equal(status, 'verified');
  assert.equal(results[3].attempts.length, 2);
  assert.ok(io.said.includes(factById('notfd').explain.en));
});

test('two wrong answers flag the sale and ask for a person', async () => {
  const io = customer([
    ...good.slice(0, 3),
    heard('haan FD hai'),
    heard('yes it is a fixed deposit'),
    good[4],
  ]);
  const { status, results } = await runCheck(io);
  assert.equal(status, 'flagged');
  assert.equal(results[3].final, 'wrong');
  assert.ok(io.said.includes(LINES.followUp.en));
});

test('silence and low confidence are re-asked, then typing is offered', async () => {
  const io = customer([
    heard(''),
    heard('mumble', { confidence: 0.2 }),
    heard(''),
    heard('no, it is insurance', { typed: true }),
  ]);
  const result = await askFact(factById('notfd'), io);
  assert.equal(result.final, 'understood');
  assert.equal(result.attempts.length, 1, 'unclear answers are never scored');
  assert.equal(io.said.filter((s) => s === LINES.miss.en).length, 2);
  assert.equal(io.typingOffered, 1);
});

test('a confidence of 0 means "not reported" and is scored', async () => {
  const io = customer([heard('no, it is insurance', { confidence: 0 })]);
  assert.equal((await askFact(factById('notfd'), io)).final, 'understood');
});

test('off-topic talk repeats the question without using up an attempt', async () => {
  const io = customer([heard('my name is Sunita'), heard('no, it is insurance')]);
  const result = await askFact(factById('notfd'), io);
  assert.equal(result.attempts.length, 1);
  assert.ok(io.said.includes(LINES.offTopic.en));
});

test('endless off-topic talk ends in follow-up instead of looping', async () => {
  const io = customer(Array.from({ length: 4 }, () => heard('my name is Sunita')));
  assert.equal((await askFact(factById('notfd'), io)).final, 'wrong');
});

test('"pata nahi" gets the gentle line and an explanation', async () => {
  const io = customer([heard('pata nahi'), heard('no, it is insurance')]);
  await askFact(factById('notfd'), io);
  assert.ok(io.said.includes(LINES.dontKnow.en));
});

test('if scoring fails twice the fact is unscored and the sale is flagged', async () => {
  let calls = 0;
  const failing = async (id, text) => {
    if (id === 'stop') {
      calls += 1;
      throw new Error('offline');
    }
    return scoreAnswer(id, text);
  };
  const { status, results } = await runCheck(customer([...good], failing));
  assert.equal(calls, 2);
  assert.equal(results[2].final, 'unscored');
  assert.equal(status, 'flagged');
});

test('consent', () => {
  assert.equal(readConsent('haan'), 'yes');
  assert.equal(readConsent('हाँ जी'), 'yes');
  assert.equal(readConsent('I agree'), 'yes');
  assert.equal(readConsent('nahi'), 'no');
  assert.equal(readConsent('I do not agree'), 'no');
  assert.equal(readConsent('what is this'), null);
});
