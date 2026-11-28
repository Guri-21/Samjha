// Built-in scorer: judges whether a spoken answer shows the customer
// understood one fact. It needs no network and no API key. It reads meaning
// from Hindi, Hinglish and English words, and ignores accent and grammar.

import { matcher, toDigits } from './text.js';
import { denies, NO_LOSS_CLAIM, NO_REJECT_CLAIM } from './negation.js';

// One spelling per word, so the lists below stay short.
const SPELLINGS = {
  nahin: 'nahi',
  nahee: 'nahi',
  nhi: 'nahi',
  nai: 'nahi',
  नही: 'नहीं',
  sal: 'saal',
  saalon: 'saal',
  सालों: 'साल',
};

export function prepare(transcript) {
  return toDigits(transcript)
    .replace(/(?<=^| )(?:(?:a|1) )?(?:decade|dashak|दशक)(?= |$)/g, '10 years')
    .replace(/(?<=^| )(?:aadha|adha|आधा|half a|half) (?:lakh|lac|लाख)(?= |$)/g, '50000')
    .split(' ')
    .map((w) => SPELLINGS[w] ?? w)
    .join(' ');
}

const m = (...list) => matcher(list);

const DONT_KNOW = m(
  'pata nahi', 'mujhe nahi pata', 'maloom nahi', 'nahi maloom', 'malum nahi',
  'yaad nahi', 'samajh nahi', 'samjh nahi', 'nahi samjha', 'nahi samjhi',
  'dont know', 'do not know', 'no idea', 'not sure', 'i forgot', 'idk',
  'पता नहीं', 'मुझे नहीं पता', 'मालूम नहीं', 'नहीं मालूम', 'याद नहीं', 'समझ नहीं',
);
const ONLY_DONT_KNOW = ['nahi pata', 'नहीं पता'];

const NEG = m(
  'nahi', 'no', 'not', 'never', 'cannot', 'cant', 'wont', 'isnt', 'dont',
  'doesnt', 'mat', 'bina', 'without', 'नहीं', 'ना', 'मत', 'बिना',
);
const STRONG_YES = m(
  'haan', 'han', 'hanji', 'haanji', 'yes', 'yeah', 'yep', 'bilkul', 'anytime',
  'any time', 'kabhi bhi', 'हां', 'बिल्कुल', 'कभी भी',
);
const SOFT_YES = m(
  'ha', 'sakte', 'sakta', 'sakti', 'sakenge', 'can', 'सकते', 'सकता', 'सकती',
);

const PENALTY = m(
  'penalt*', 'penality', 'jurmana', 'jurmaana', 'charge*', 'deduct*', 'katega',
  'katenge', 'kategi', 'katauti', 'kat jay*', 'nuksan*', 'nuksaan*', 'loss',
  'lose', 'a fine', 'fine lagega', 'fine lagegi', 'फाइन', 'पेनल्टी', 'पेनाल्टी', 'जुर्माना', 'चार्ज', 'कट*', 'काट*', 'नुकसान',
);
const LOCK = m(
  'lock*', 'band', 'bandh', '5 saal', '5 year*', '5 साल', '5 वर्ष',
  'लॉक', 'बंद', 'बंध',
);
const AFTER_FIVE = m(
  '5 saal ke baad', '5 saal baad', 'after 5 year*', 'only after',
  '5 साल के बाद', '5 साल बाद',
);

// Saying the money can be taken out, or that it cannot.
const CAN_WITHDRAW = m(
  'nikal sakte', 'nikal sakta', 'nikal sakti', 'nikaal sakte', 'nikal sakenge',
  'le sakte', 'le sakta', 'can take', 'can withdraw', 'निकाल सकते', 'निकाल सकता',
  'निकाल सकती', 'ले सकते',
);
const CANNOT_WITHDRAW = m(
  'nahi nikal*', 'nahi nikaal*', 'nikal nahi', 'nahi le sakte', 'nahi milega',
  'cannot', 'cant', 'can not', 'not allowed', 'not possible', 'नहीं निकाल*',
  'निकाल नहीं', 'नहीं मिलेगा',
);

// Claims that nothing happens at all.
const NOTHING_HAPPENS = m(
  'kuch nahi hoga', 'kuchh nahi hoga', 'nothing happens', 'nothing will happen',
  'nothing', 'no problem', 'koi problem nahi', 'koi dikkat nahi',
  'कुछ नहीं होगा', 'कोई दिक्कत नहीं',
);
// Narrower than NOTHING_HAPPENS: "nothing will be refunded" is not a contradiction.
const SURELY_NOTHING = m(
  'kuch nahi hoga', 'kuchh nahi hoga', 'nothing happens', 'nothing will happen',
  'कुछ नहीं होगा',
);
const NOTHING_BACK = m(
  'get nothing', 'nothing back', 'kuch nahi milega', 'कुछ नहीं मिलेगा',
);

const ok = (reason) => ({ verdict: 'understood', reason });
const partly = (reason) => ({ verdict: 'partly', reason });
const wrong = (reason) => ({ verdict: 'wrong', reason });
// A clear contradiction of the policy. The server never lets AI overrule it,
// so only unmistakable cases use this.
const clearlyWrong = (reason) => ({ ...wrong(reason), contradiction: true });

// ---- Fact 1: ₹50,000 every year for 10 years ------------------------------

const DURATION =
  /(\d+) (?:saal|साल|वर्ष|बरस|years?|yrs?|times|baar|बार|kist\S*|kisht\S*|किस्त\S*|installments?|premiums?)(?= |$)|(?<=^| )for (\d{1,2})(?= |$)/gu;
const MONTHLY = m(
  'har mahine', 'har maheene', 'mahine', 'mahina', 'monthly', 'per month',
  'every month', 'a month', 'daily', 'roz', 'हर महीने', 'महीने', 'महीना', 'रोज',
);
const NOT_PAY = m(
  'not pay', 'not paying', 'wont pay', 'dont pay', 'not have to pay', 'nahi dena',
  'nahi bharna', 'nahi dunga', 'nahi dungi', 'nahi doonga', 'nahi doongi',
  'nahi bharunga', 'nahi bharungi', 'नहीं देना', 'नहीं भरना', 'नहीं दूंगा',
  'नहीं दूंगी', 'नहीं भरूंगा', 'नहीं भरूंगी',
);
const LOCK_WORDS = m('lock*', 'band', 'बंद', 'लॉक');
const RUPEES = /(\d+) (?:rupaye|rupay|rupaiye|rupees?|rs|रुपये|रुपए|रुपया)(?= |$)/gu;

function premium(t) {
  const numbers = [...t.matchAll(/(?<![\d.])\d+(?![\d.])/g)].map((x) => Number(x[0]));
  const money = [...t.matchAll(RUPEES)].map((x) => Number(x[1]));
  const amounts = [...numbers.filter((n) => n >= 1000), ...money];
  // "1 saal" means "per year", not the length of the plan.
  const years = [...t.matchAll(DURATION)]
    .map((x) => Number(x[1] ?? x[2]))
    .filter((n) => n !== 1);

  const amountOk = amounts.includes(50000);
  const yearsOk = years.includes(10);

  // Any other figure contradicts the policy, even next to the right one.
  const otherAmount = amounts.some((n) => n !== 50000 && n !== 500000);
  const otherYears = years.some((n) => n !== 10 && !(n === 5 && LOCK_WORDS.test(t)));

  if (NOT_PAY.test(t)) return clearlyWrong('Said they will not pay.');
  if (MONTHLY.test(t)) return wrong('Said monthly, but the premium is yearly.');
  if (otherAmount) {
    const reason = 'Gave the wrong amount. It is ₹50,000 a year.';
    return amountOk ? wrong(reason) : clearlyWrong(reason);
  }
  if (otherYears || (years.length && !yearsOk))
    return wrong('Gave the wrong number of years. It is 10 years.');
  if (amountOk && yearsOk) return ok('Gave both ₹50,000 a year and 10 years.');
  if (amountOk) return partly('Knows ₹50,000, but did not say 10 years.');
  if (yearsOk) return partly('Knows 10 years, but did not say ₹50,000.');
  if (amounts.includes(500000)) return partly('Gave the total, not the yearly amount.');
  return null;
}

// ---- Fact 2: locked for 5 years, leaving early costs a penalty ------------

function lockin(t) {
  const neg = NEG.test(t);
  const penalty = PENALTY.test(t);
  const locked = LOCK.test(t);

  if (denies(t, NO_LOSS_CLAIM, [CANNOT_WITHDRAW]))
    return clearlyWrong('Thinks there is no penalty for leaving early.');
  // "koi problem nahi, nikal sakte hain": that "nahi" belongs to "problem".
  const said = NOTHING_HAPPENS.strip(t);
  if (CAN_WITHDRAW.test(said) && !CANNOT_WITHDRAW.test(said) && !AFTER_FIVE.test(said)) {
    return penalty
      ? partly('Knows there is a penalty, but not that the money is locked.')
      : clearlyWrong('Thinks the money can be taken out after 2 years.');
  }
  if (STRONG_YES.test(t) && !neg) {
    return penalty
      ? partly('Knows there is a penalty, but not that the money is locked.')
      : wrong('Thinks the money can be taken out after 2 years.');
  }
  if (neg && (penalty || locked)) return ok('Knows the money cannot be taken out freely.');
  if (penalty && SOFT_YES.test(t) && !neg)
    return partly('Knows there is a penalty, but not that the money is locked.');
  if (penalty) return ok('Knows that leaving early costs money.');
  if (AFTER_FIVE.test(t)) return ok('Knows the money is available only after 5 years.');
  if (neg) return partly('Said no, but did not mention the 5-year lock or the penalty.');
  if (SOFT_YES.test(t)) return wrong('Thinks the money can be taken out after 2 years.');
  if (locked) return ok('Knows the money is locked.');
  return null;
}

// ---- Fact 3: stopping before year 5 loses part of the money ---------------

const LOSS = m(
  'nuksan*', 'nuksaan*', 'loss', 'lose*', 'losing', 'lost', 'forfeit*', 'doob*',
  'dub jay*', 'dubega', 'katega', 'katenge', 'kategi', 'kat jay*', 'cut',
  'deduct*', 'kam milega', 'kam milenge', 'kam milegi', 'kam paisa', 'kam paise',
  'less', 'gone', 'नुकसान', 'डूब*', 'कट*', 'काट*', 'कम मिल*', 'कम पैसा', 'कम पैसे',
);
// A penalty alone: that is the lock-in rule, not losing what was already paid.
const FINE_ONLY = m(
  'penalt*', 'penality', 'jurmana', 'jurmaana', 'a fine', 'fine lagega',
  'fine lagegi', 'charge*', 'फाइन', 'पेनल्टी', 'पेनाल्टी', 'जुर्माना', 'चार्ज',
);
// "Not" attached to getting the money, not just anywhere in the sentence.
const SHORTFALL = m(
  'nahi milega', 'nahi milegi', 'nahi milenge', 'nahi aayega', 'wapas nahi',
  'pura nahi', 'poora nahi', 'not get', 'wont get', 'dont get', 'not receive',
  'not be refunded', 'not refunded', 'no refund', 'not all', 'नहीं मिलेगा',
  'नहीं मिलेगी', 'नहीं मिलेंगे', 'नहीं आएगा', 'वापस नहीं', 'पूरा नहीं',
);
const MONEY = m(
  'paisa', 'paise', 'money', 'refund', 'wapas', 'milega', 'milenge', 'पैसा',
  'पैसे', 'वापस', 'मिलेगा', 'मिलेंगे',
);
const REFUND = m(
  'poora paisa', 'pura paisa', 'poore paise', 'pure paise', 'saara paisa',
  'sara paisa', 'sare paise', 'sab paisa', 'sab paise', 'full refund',
  'full money', 'all my money', 'all the money', 'all money', 'money back',
  'refund', 'wapas mil*', 'पूरा पैसा', 'पूरे पैसे', 'सारा पैसा', 'सारे पैसे',
  'सब पैसा', 'सब पैसे', 'वापस मिल*',
);
const LAPSE = m(
  'lapse*', 'band ho*', 'policy band', 'cancel*', 'close*', 'khatam', 'problem*',
  'dikkat*', 'लैप्स', 'बंद हो*', 'पॉलिसी बंद', 'रद्द', 'खत्म', 'दिक्कत', 'परेशानी',
);

function stop(t) {
  if (NOTHING_BACK.test(t)) return ok('Knows money is lost if payments stop.');
  const nothingLost = 'Thinks nothing is lost if payments stop.';
  if (SURELY_NOTHING.test(t) || denies(t, NO_LOSS_CLAIM, [SHORTFALL]))
    return clearlyWrong(nothingLost);
  if (NOTHING_HAPPENS.test(t)) return wrong(nothingLost);
  if (LOSS.test(t)) return ok('Knows part of the money is lost.');
  if (SHORTFALL.test(t)) return ok('Knows the money will not all come back.');
  if (REFUND.test(t)) return wrong('Thinks all the money comes back.');
  if (FINE_ONLY.test(t)) {
    // Marked thin so that AI cannot pass it either.
    return { ...partly('Mentions a penalty, but not that paid money is lost.'), thin: true };
  }
  if (LAPSE.test(t)) return partly('Expects the policy to be affected, but not a money loss.');
  return null;
}

// ---- Fact 4: insurance, not a fixed deposit --------------------------------

const FD = m(
  'fd', 'f d', 'fixed deposit', 'fix deposit', 'deposit', 'एफडी', 'एफ डी',
  'फिक्स्ड डिपॉजिट', 'फिक्स डिपॉजिट', 'डिपॉजिट', 'सावधि जमा',
);
const FD_AFFIRM = m(
  'fd hai', 'fd hi hai', 'deposit hai', 'is a fixed deposit', 'is an fd',
  'एफडी है', 'fd है', 'डिपॉजिट है',
);
const INSURANCE = m(
  'insurance', 'insurence', 'inshorance', 'bima', 'beema', 'bema', 'bimaa',
  'bhima', 'policy', 'life cover', 'इंश्योरेंस', 'इंश्योरन्स', 'इन्शुरन्स', 'बीमा',
  'बिमा', 'बेमा', 'पॉलिसी',
);
const NOT_INSURANCE = m(
  'bima nahi', 'beema nahi', 'bema nahi', 'insurance nahi', 'policy nahi', 'not insurance',
  'not an insurance', 'not a policy', 'बीमा नहीं', 'इंश्योरेंस नहीं', 'पॉलिसी नहीं',
);

// "policy nahi" can mean several things, so it is left out here.
const SURELY_NOT_INSURANCE = m(
  'bima nahi', 'beema nahi', 'bema nahi', 'insurance nahi', 'not insurance',
  'not an insurance', 'बीमा नहीं', 'इंश्योरेंस नहीं',
);
const ONLY_FD = m(
  'only deposit', 'only a deposit', 'only fd', 'only fixed deposit',
  'only a fixed deposit', 'just a deposit', 'just a fixed deposit', 'just an fd',
  'sirf fd', 'sirf deposit', 'sirf fixed deposit', 'fd only', 'deposit only',
  'सिर्फ एफडी', 'सिर्फ डिपॉजिट', 'सिर्फ फिक्स डिपॉजिट', 'केवल एफडी',
);

function notfd(t) {
  const neg = NEG.test(t);
  const fd = FD.test(t);
  const insurance = INSURANCE.test(t);

  if (NOT_INSURANCE.test(t)) {
    const reason = 'Thinks this is not insurance.';
    return SURELY_NOT_INSURANCE.test(t) ? clearlyWrong(reason) : wrong(reason);
  }
  if (ONLY_FD.test(t)) return clearlyWrong('Believes this is only a deposit.');
  if (FD_AFFIRM.test(t) && !insurance)
    return clearlyWrong('Believes this is a fixed deposit.');
  if (neg && (insurance || fd)) return ok('Knows this is not a fixed deposit.');
  if (neg) return partly('Said no, but did not say what the product is.');
  if (insurance && !fd && !STRONG_YES.test(t)) return ok('Knows this is insurance.');
  if (insurance) return partly('Mentions insurance, but also agrees it is a deposit.');
  if (fd || STRONG_YES.test(t) || SOFT_YES.test(t))
    return wrong('Believes this is a fixed deposit.');
  return null;
}

// ---- Fact 5: hiding a health condition can get a claim rejected ------------

const CLAIM = m(
  'claim*', 'klaim', 'paisa', 'paise', 'money', 'policy', 'insurance', 'bima',
  'क्लेम', 'दावा', 'पैसा', 'पैसे', 'पॉलिसी', 'बीमा',
);
const REJECT = m(
  'reject*', 'rijekt', 'refus*', 'denied', 'deny', 'declin*', 'cancel*', 'kharij',
  'khariz', 'radd', 'void', 'band ho*', 'wont pay', 'will not pay', 'not be paid',
  'wont get', 'not get', 'nahi milega', 'nahi milegi', 'nahi milenge',
  'nahi dega', 'nahi degi', 'nahi denge', 'रिजेक्ट', 'खारिज', 'कैंसल', 'कैंसिल',
  'रद्द', 'बंद हो*', 'नहीं मिलेगा', 'नहीं मिलेगी', 'नहीं मिलेंगे', 'नहीं देंगे',
  'नहीं देगी', 'नहीं देगा', 'nullif*', 'null and void', 'invalid', 'mana kar*',
  'inkaar', 'मना कर*', 'इनकार',
);
const PAID = m(
  'milega', 'milegi', 'mil jayega', 'mil jaega', 'get', 'paid', 'approved',
  'pass ho*', 'मिलेगा', 'मिलेगी', 'मिल जाएगा',
);
const TROUBLE = m(
  'problem*', 'dikkat*', 'issue*', 'mushkil', 'pareshani', 'दिक्कत', 'परेशानी',
  'मुश्किल',
);

// What the customer says is refused. Without one of these, "X will be rejected"
// passes whatever X is.
const REFUSED_THING = m(
  'claim*', 'klaim', 'paisa', 'paise', 'money', 'pay', 'payment*', 'amount',
  'rupaye', 'rupees', 'policy', 'insurance', 'bima', 'beema', 'nothing', 'anything',
  'kuch', 'क्लेम', 'दावा', 'पैसा', 'पैसे', 'भुगतान', 'रकम', 'पॉलिसी', 'बीमा', 'कुछ',
);

function health(t) {
  if (denies(t, NO_REJECT_CLAIM, [SHORTFALL, REJECT]))
    return clearlyWrong('Thinks the claim cannot be rejected.');
  if (REJECT.test(t)) {
    if (REFUSED_THING.test(t)) return ok('Knows the claim can be rejected.');
    // Marked thin so that AI cannot pass it either.
    return { ...partly('Said something is refused, but not the claim or money.'), thin: true };
  }
  if (SURELY_NOTHING.test(t)) return clearlyWrong('Thinks hiding an illness has no effect.');
  if (NOTHING_HAPPENS.test(t)) return wrong('Thinks hiding an illness has no effect.');
  if (NEG.test(t) && CLAIM.test(t) && !PAID.test(t))
    return ok('Knows the claim may not be paid.');
  if (PAID.test(t)) return wrong('Thinks the claim will still be paid.');
  if (TROUBLE.test(t)) return partly('Expects trouble, but not that the claim can be rejected.');
  return null;
}

const RULES = { premium, lockin, stop, notfd, health };

// Words that show the answer is at least about the policy.
const ON_TOPIC = [
  NEG, STRONG_YES, SOFT_YES, PENALTY, LOCK, LOSS, MONEY, FD, INSURANCE, CLAIM,
  REJECT, TROUBLE, MONTHLY,
];

export function scoreAnswer(factId, transcript) {
  const rule = RULES[factId];
  if (!rule) throw new Error(`Unknown fact: ${factId}`);

  const t = prepare(transcript);
  if (!t) return { verdict: 'miss', reason: 'Nothing was heard.' };

  if (DONT_KNOW.test(t) || ONLY_DONT_KNOW.includes(t))
    return { ...clearlyWrong('Said they do not know.'), dontKnow: true };

  const words = t.split(' ').length;
  const onTopic = /\d/.test(t) || ON_TOPIC.some((list) => list.test(t));
  let result =
    rule(t) ??
    (onTopic
      ? wrong('The answer did not cover this point.')
      : { verdict: 'off_topic', reason: 'The answer was not about the policy.' });

  // One word like "penalty" could be a guess, so ask for more.
  if (result.verdict === 'understood' && words === 1)
    result = partly('Used only one word, without saying what happens.');

  // Too thin to prove understanding: one word, or a short partial answer such as
  // "no, I cannot". The server does not let AI pass these.
  const thin = words === 1 || (result.verdict === 'partly' && words <= 3);
  return thin ? { ...result, thin: true } : result;
}
