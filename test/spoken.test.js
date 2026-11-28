import { test } from 'node:test';
import assert from 'node:assert/strict';
import { forSpeech, voiceChoices } from '../src/shared/spoken.js';
import { FACTS, LINES } from '../src/shared/policy.js';

const lines = [...Object.values(LINES), ...FACTS.flatMap((f) => [f.fact, f.question, f.explain])];

test('the rupee sign is said as a word', () => {
  assert.equal(forSpeech('आप ₹50,000 भरेंगे', 'hi-IN'), 'आप 50,000 रुपये भरेंगे');
  assert.equal(forSpeech('You pay ₹50,000 a year', 'en-IN'), 'You pay 50,000 rupees a year');
  assert.equal(forSpeech('₹50000, ₹5,00,000.', 'en-IN'), '50000 rupees, 5,00,000 rupees.');
  const premium = FACTS.find((f) => f.id === 'premium').fact;
  assert.match(forSpeech(premium.hi, 'hi-IN'), /50,000 रुपये, 10 साल/);
});

test('a Hindi voice reading English gets the numbers in English words', () => {
  assert.equal(
    forSpeech('You pay ₹50,000 every year for 10 years.', 'en-IN', 'hi-IN'),
    'You pay fifty thousand rupees every year for ten years.',
  );
  for (const line of lines) assert.doesNotMatch(forSpeech(line.en, 'en-IN', 'hi-IN'), /\d/);
});

test('no spoken line is left with a symbol a voice may skip', () => {
  for (const line of lines) {
    assert.doesNotMatch(forSpeech(line.hi, 'hi-IN'), /₹|\(|\bFD\b/);
    assert.doesNotMatch(forSpeech(line.en, 'en-IN'), /₹/);
  }
});

test('the Google voice comes first for both languages, with others as backup', () => {
  const voice = (name, lang) => ({ name, lang });
  const lekha = voice('Lekha', 'hi-IN');
  const google = voice('Google हिन्दी', 'hi-IN');
  const rishi = voice('Rishi', 'en_IN');
  const us = voice('Samantha', 'en-US');
  const all = [lekha, us, rishi, google];
  assert.deepEqual(voiceChoices(all, 'hi-IN'), [google, lekha]);
  assert.deepEqual(voiceChoices(all, 'en-IN'), [google, rishi, us]);
  assert.deepEqual(voiceChoices([lekha, us, rishi], 'en-IN'), [rishi, us]);
});
