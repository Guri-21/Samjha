// Answers that the scorer once got wrong. The first group are claims that
// nothing is lost, which must never pass as understood.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreAnswer } from '../src/shared/scorer.js';

const check = (cases) => () => {
  const got = cases.map(([fact, answer]) => `${fact} "${answer}" ${scoreAnswer(fact, answer).verdict}`);
  assert.deepEqual(got, cases.map(([fact, answer, want]) => `${fact} "${answer}" ${want}`));
};

test('"not" and "never" turn a loss into no loss', check([
  ['stop', 'no money will be lost', 'wrong'],
  ['stop', 'I will not lose anything', 'wrong'],
  ['stop', 'nuksan bilkul nahi hoga', 'wrong'],
  ['stop', 'कोई पैसा नहीं कटेगा', 'wrong'],
  ['health', 'they cannot reject the claim', 'wrong'],
  ['health', 'claim kabhi reject nahi hoga', 'wrong'],
  ['health', 'claim never gets rejected', 'wrong'],
  ['notfd', 'no insurance, only deposit', 'wrong'],
  ['lockin', 'koi problem nahi, nikal sakte hain', 'wrong'],
  ['lockin', 'penalty bilkul nahi lagegi', 'wrong'],
  ['premium', 'I will not pay 50000 for 10 years', 'wrong'],
  ['premium', '50000 ya 10 saal, pata hai kya? 20000 5 saal', 'wrong'],
]));

test('"no" as an answer does not cancel the loss that follows it', check([
  ['lockin', 'No there is a penalty', 'understood'],
  ['lockin', 'nahi penalty lagegi', 'understood'],
  ['lockin', 'No I cannot otherwise I will have to pay penalty afterwards', 'understood'],
  ['notfd', 'No, insurance policy', 'understood'],
  ['stop', 'poora paisa wapas nahi milega, nuksan hoga', 'understood'],
]));

test('a single word shows too little', check([
  ['lockin', 'penalty', 'partly'],
  ['health', 'reject', 'partly'],
  ['stop', 'cut', 'partly'],
  ['notfd', 'policy', 'partly'],
]));

test('wording the scorer did not know', check([
  ['premium', 'पचास हज़ार रुपये सालाना, एक दशक तक', 'understood'],
  ['premium', 'har saal aadha lakh, das saal', 'understood'],
  ['health', 'company paisa dene se mana kar degi', 'understood'],
  ['notfd', "No it's not it's bema", 'understood'],
  ['health', 'Uh the insurance policy will Um nullify', 'understood'],
]));

// A tester said "cream" on purpose and it passed because of the word "rejected".
test('a refusal must say what is refused', check([
  ['health', 'family cream will be rejected', 'partly'],
  ['health', 'cream will be rejected', 'partly'],
  ['health', 'my family claim will be rejected', 'understood'],
  ['health', 'they will refuse to pay', 'understood'],
  ['health', 'kuch nahi milega', 'understood'],
]));

// A penalty is the lock-in rule. Stopping payments loses money already paid.
test('a penalty alone does not show that paid money is lost', check([
  ['stop', 'jurmana lagega', 'partly'],
  ['stop', 'penalty lagegi', 'partly'],
  ['stop', 'जुर्माना लगेगा', 'partly'],
  ['stop', 'I will have to pay a penalty', 'partly'],
  ['stop', 'penalty lagegi aur paisa kat jayega', 'understood'],
  ['stop', 'I will have to pay penalty and some part of it will be gone', 'understood'],
  ['stop', 'penalty nahi lagegi', 'wrong'],
]));
