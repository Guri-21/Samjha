import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreAnswer } from '../src/shared/scorer.js';
import { toDigits } from '../src/shared/text.js';

const cases = {
  premium: {
    understood: [
      'I have to pay fifty thousand per year for a decade',
      'I will pay 50,000 rupees every year for 10 years',
      'fifty thousand every year for ten years',
      'pachaas hazaar har saal das saal tak',
      'मुझे हर साल पचास हज़ार रुपये दस साल तक देने हैं',
      'हर साल 50000 रुपए 10 साल',
      '50k yearly for 10 yrs',
      'har ek saal me ₹50,000 dena hai, 10 saal',
      'पचास हजार रुपये, दस किस्त',
      '50 000 rupees every year for 10 years', // how Chrome writes a spoken English amount
    ],
    partly: [
      'fifty thousand rupees every year',
      'das saal tak bharna hai',
      'total 5 lakh dena hai 10 saal me',
    ],
    wrong: [
      '5000 every year for 10 years',
      'pachaas hazaar paanch saal',
      'har mahine 50000 dus saal',
      'haan',
      '50 rupees for 10 years',
    ],
  },
  lockin: {
    understood: [
      'nahi, paisa paanch saal tak lock hai',
      'नहीं निकाल सकते, पांच साल तक पैसा बंद है',
      'No, there is a penalty if I leave early',
      'penalty lagegi',
      '5 साल के बाद ही निकाल सकते हैं',
      'it is locked for five years',
      'bina penalty ke nahi nikal sakte',
    ],
    partly: [
      'निकाल सकते हैं पर नुकसान होगा',
      'yes but I have to pay a fine', 'nahi', 'No', 'haan nikal sakte hain lekin penalty lagegi'],
    wrong: [
      'haan nikal sakte hain',
      'Yes I can take it anytime',
      'kabhi bhi nikal sakte hain',
      'koi penalty nahi hai',
      'निकाल सकते हैं',
    ],
  },
  stop: {
    understood: [
      'I will not get all my money back',
      'kuch paisa doob jayega',
      'मेरा नुकसान होगा',
      'I will lose part of my money',
      'poora paisa wapas nahi milega',
      'पूरा पैसा वापस नहीं मिलेगा',
      'kam paisa milega',
      'कुछ पैसे कट जाएंगे',
      'kuch nahi milega',
    ],
    partly: ['policy band ho jayegi', 'The policy will lapse'],
    wrong: [
      'kuch nahi, poora paisa milega',
      'kuch nahi hoga',
      'sab paisa wapas mil jayega',
      'I get a full refund',
      'koi nuksan nahi',
    ],
  },
  notfd: {
    understood: [
      'nahi ye bima hai',
      'No, it is an insurance policy',
      'यह FD नहीं है, बीमा है',
      'ye FD nahi hai',
      'insurance hai',
      'This is not a fixed deposit',
      'नहीं, ये इंश्योरेंस है',
    ],
    partly: ['nahi', 'haan ye insurance hai FD jaisa'],
    wrong: [
      'haan',
      'haan FD hai',
      'Yes it is a fixed deposit',
      'हाँ, एफडी है',
      'insurance nahi hai, FD hai',
    ],
  },
  health: {
    understood: [
      'claim reject ho jayega',
      'क्लेम खारिज हो सकता है',
      'The claim can be rejected',
      'paisa nahi milega',
      'परिवार को पैसा नहीं मिलेगा',
      'they will refuse to pay',
    ],
    partly: ['problem ho sakti hai', 'बाद में दिक्कत होगी'],
    wrong: [
      'nahi nahi, claim milega', 'kuch nahi hoga', 'claim milega', 'claim reject nahi hoga'],
  },
};

for (const [factId, verdicts] of Object.entries(cases)) {
  for (const [verdict, answers] of Object.entries(verdicts)) {
    test(`${factId}: ${verdict}`, () => {
      for (const answer of answers) {
        assert.equal(scoreAnswer(factId, answer).verdict, verdict, `"${answer}"`);
      }
    });
  }
}

test('"I do not know" is wrong for every fact, even though it contains "no"', () => {
  for (const factId of Object.keys(cases)) {
    for (const answer of ['pata nahi', 'पता नहीं', "I don't know", 'nahi pata']) {
      const result = scoreAnswer(factId, answer);
      assert.equal(result.verdict, 'wrong', `${factId} "${answer}"`);
      assert.equal(result.dontKnow, true);
    }
  }
});

test('unrelated talk is off topic, not wrong', () => {
  for (const factId of Object.keys(cases)) {
    for (const answer of ['mera naam Sunita hai', 'आज बहुत गर्मी है', 'please wait']) {
      assert.equal(scoreAnswer(factId, answer).verdict, 'off_topic', `${factId} "${answer}"`);
    }
  }
});

test('an empty answer is a miss and is never scored', () => {
  assert.equal(scoreAnswer('premium', '   ').verdict, 'miss');
});

test('spoken numbers become digits', () => {
  assert.equal(toDigits('pachaas hazaar'), '50000');
  assert.equal(toDigits('पचास हज़ार'), '50000');
  assert.equal(toDigits('fifty thousand'), '50000');
  assert.equal(toDigits('५०,०००'), '50000');
  assert.equal(toDigits('50 000'), '50000');
  assert.equal(toDigits('5 00 000'), '500000');
  assert.equal(toDigits('5 000 for 10 years'), '5000 for 10 years');
  assert.equal(toDigits('do saal'), '2 saal');
  assert.equal(toDigits('I do not know'), 'i do not know');
});

test('an unknown fact is an error', () => {
  assert.throws(() => scoreAnswer('nope', 'haan'));
});
