// Spots claims that something will NOT happen, such as "nuksan bilkul nahi
// hoga" or "they cannot reject the claim". Looking for the word "loss" or
// "reject" alone would score these as the opposite of what was said.

import { normalise } from './text.js';

const list = (words) => words.split(' ').map(normalise).join('|');

// Words allowed between the "not" and the thing it denies.
const HINDI_BETWEEN = list(
  'bilkul kabhi bhi to toh hi koi kuch ho kiya kar बिल्कुल कभी भी तो ही कोई कुछ हो किया कर',
);
const ENGLISH_BETWEEN = list(
  'be get gets getting got been being ever going to any a an the have even actually really',
);
const ENGLISH_NOT = list('not never cannot cant wont dont doesnt isnt wouldnt couldnt');
const HINDI_NOT = list('nahi नहीं');

function build({ hindiBefore, hindiAfter, english, nouns, extra = [] }) {
  const between = (words) => `(?:(?:${words}) )*`;
  const patterns = [
    // "nuksan nahi", "reject nahi hoga"
    `(?:${hindiBefore}) ${between(HINDI_BETWEEN)}(?:${HINDI_NOT})`,
    // "nahi katega"
    `(?:${HINDI_NOT}) ${between(HINDI_BETWEEN)}(?:${hindiAfter})`,
    // "will not lose", "never gets rejected"
    `(?:${ENGLISH_NOT}) ${between(ENGLISH_BETWEEN)}(?:${english})`,
    // "no penalty", "without any charge", "bina nuksan"
    `(?:no|without|not any|not a|never any|bina|बिना) (?:(?:any|a|kisi|किसी) )?(?:${nouns})`,
    ...extra,
  ];
  return new RegExp(`(?<=^| )(?:${patterns.join('|')})(?= |$)`, 'gu');
}

const LOSS_NOUNS =
  'penalt\\S*|penality|loss|losses|charge\\S*|deduction|fine|jurmana|jurmaana|nuksan\\S*|nuksaan\\S*|' +
  list('पेनल्टी पेनाल्टी जुर्माना नुकसान चार्ज');
const LOSS_VERBS_HINDI = ['kat', 'doob', 'dub', 'कट', 'काट', 'डूब']
  .map((stem) => `${normalise(stem)}\\S*`)
  .join('|');

/** Claims that no money is lost and no penalty applies. */
export const NO_LOSS_CLAIM = build({
  hindiBefore: `${LOSS_NOUNS}|${LOSS_VERBS_HINDI}`,
  hindiAfter: LOSS_VERBS_HINDI,
  english: 'lose|losing|lost|deduct|deducted|cut',
  nouns: LOSS_NOUNS,
  extra: [
    '(?:no money|no amount|nothing) (?:\\S+ ){0,3}?(?:lost|deducted|cut)',
    `(?:${ENGLISH_NOT}) (?:have to )?(?:pay|face) (?:(?:any|a) )?(?:${LOSS_NOUNS})`,
    'lose nothing',
  ],
});

const REJECT_HINDI = `reject\\S*|rijekt|cancel\\S*|kharij|khariz|radd|mana|${list('रिजेक्ट खारिज कैंसल कैंसिल रद्द मना')}`;

/** Claims that a claim cannot or will not be refused. */
export const NO_REJECT_CLAIM = build({
  hindiBefore: REJECT_HINDI,
  hindiAfter: REJECT_HINDI,
  english: 'reject\\S*|refus\\S*|deny|denied|declin\\S*|cancel\\S*|nullif\\S*|void',
  nouns: 'rejection',
});

/**
 * True if the answer denies the consequence, and nothing else in it says the
 * consequence after all ("bina penalty ke nahi nikal sakte").
 */
export function denies(text, claim, saysItAnyway) {
  const rest = text.replace(claim, ' ').replace(/\s+/g, ' ').trim();
  return rest !== text && !saysItAnyway.some((words) => words.test(rest));
}
