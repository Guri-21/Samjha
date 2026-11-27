// The sample product. Everything here is fictional.
export const PRODUCT = {
  name: { en: 'Guaranteed Savings Plan', hi: 'गारंटीड सेविंग्स प्लान' },
  note: { en: 'Fictional sample policy', hi: 'काल्पनिक नमूना पॉलिसी' },
};

export const LANGS = { hi: 'hi-IN', en: 'en-IN' };

export const FACTS = [
  {
    id: 'premium',
    short: 'Premium and term',
    title: { en: 'How much you pay', hi: 'कितना भरना है' },
    fact: {
      en: 'You pay ₹50,000 every year for 10 years.',
      hi: 'आप हर साल ₹50,000, 10 साल तक भरेंगे।',
    },
    question: {
      en: 'Tell me in your own words: how much will you pay and for how long?',
      hi: 'अपने शब्दों में बताइए: आपको कितना पैसा देना है और कितने साल तक?',
    },
    explain: {
      en: 'You pay fifty thousand rupees every year. You keep paying for ten years.',
      hi: 'आपको हर साल पचास हज़ार रुपये देने हैं। यह पैसा दस साल तक देना है।',
    },
  },
  {
    id: 'lockin',
    short: '5-year lock-in',
    title: { en: 'Your money is locked', hi: 'पैसा बंद रहेगा' },
    fact: {
      en: 'Your money is locked for 5 years. Leaving early means a penalty.',
      hi: 'आपका पैसा 5 साल तक बंद रहेगा। पहले निकालने पर जुर्माना लगेगा।',
    },
    question: {
      en: 'Can you take your money out after 2 years?',
      hi: 'क्या आप 2 साल बाद अपना पैसा निकाल सकते हैं?',
    },
    explain: {
      en: 'Your money is locked for five years. If you take it out earlier, you pay a penalty.',
      hi: 'आपका पैसा पाँच साल तक बंद है। पहले निकालेंगे तो जुर्माना कटेगा।',
    },
  },
  {
    id: 'stop',
    short: 'Stopping payments',
    title: { en: 'If you stop paying', hi: 'भरना बंद किया तो' },
    fact: {
      en: 'If you stop paying before year 5, you lose part of what you paid.',
      hi: '5 साल से पहले भरना बंद किया, तो भरे हुए पैसे का कुछ हिस्सा डूब जाएगा।',
    },
    question: {
      en: 'What happens if you stop paying before year 5?',
      hi: 'अगर आप 5 साल से पहले पैसा भरना बंद कर दें तो क्या होगा?',
    },
    explain: {
      en: 'Do not stop paying in the first five years. If you stop, you lose part of your money.',
      hi: 'पहले पाँच साल पैसा भरना बंद मत कीजिए। बंद करेंगे तो आपका कुछ पैसा डूब जाएगा।',
    },
  },
  {
    id: 'notfd',
    short: 'Not a fixed deposit',
    title: { en: 'This is insurance', hi: 'यह बीमा है' },
    fact: {
      en: 'This is insurance, not a fixed deposit.',
      hi: 'यह बीमा है, फिक्स्ड डिपॉज़िट (FD) नहीं।',
    },
    question: {
      en: 'Is this a fixed deposit?',
      hi: 'क्या यह फिक्स्ड डिपॉज़िट, यानी FD है?',
    },
    explain: {
      en: 'This is not a fixed deposit. It is an insurance policy with its own rules.',
      hi: 'यह FD नहीं है। यह एक बीमा पॉलिसी है, जिसके अपने नियम हैं।',
    },
  },
  {
    id: 'health',
    short: 'Hiding illness',
    title: { en: 'Tell the truth about health', hi: 'बीमारी मत छुपाइए' },
    fact: {
      en: 'If you hide a health condition when buying, a claim can be rejected.',
      hi: 'पॉलिसी लेते समय कोई बीमारी छुपाई, तो क्लेम खारिज हो सकता है।',
    },
    question: {
      en: 'What happens if you hide a health condition when buying?',
      hi: 'अगर पॉलिसी लेते समय आप कोई बीमारी छुपाएँ तो क्या होगा?',
    },
    explain: {
      en: "Tell the truth about your health. If you hide an illness, your family's claim can be rejected.",
      hi: 'अपनी सेहत के बारे में सच बताइए। बीमारी छुपाई तो आपके परिवार का क्लेम खारिज हो सकता है।',
    },
  },
];

export const factById = (id) => FACTS.find((f) => f.id === id);

// Lines Samjha speaks or shows during the check.
export const LINES = {
  understood: { en: 'Correct, thank you.', hi: 'सही जवाब, धन्यवाद।' },
  partly: { en: 'Almost, let me explain again.', hi: 'लगभग सही। एक बार फिर समझिए।' },
  wrong: { en: 'That is not quite right.', hi: 'यह पूरी तरह सही नहीं है।' },
  dontKnow: { en: 'No problem. Let us go over it.', hi: 'कोई बात नहीं। इसे फिर से समझते हैं।' },
  askAgain: { en: 'Now tell me once more.', hi: 'अब एक बार फिर बताइए।' },
  followUp: {
    en: 'Our staff will explain this part to you.',
    hi: 'यह बात हमारे कर्मचारी आपको समझाएँगे।',
  },
  miss: {
    en: 'Sorry, I did not catch that. Please say it again.',
    hi: 'माफ़ कीजिए, सुनाई नहीं दिया। कृपया फिर से बोलिए।',
  },
  offTopic: { en: 'Let us answer this one first.', hi: 'पहले इस सवाल का जवाब देते हैं।' },
  typeOffer: { en: 'You can type your answer instead.', hi: 'आप अपना जवाब लिख भी सकते हैं।' },
  unscored: {
    en: 'I could not check this answer. Our staff will go over it with you.',
    hi: 'यह जवाब जाँचा नहीं जा सका। हमारे कर्मचारी आपसे बात करेंगे।',
  },
  consent: {
    en: 'Your answers are saved as text to check you understood your policy. If you agree, say "yes" or press Agree.',
    hi: 'आपने पॉलिसी समझी या नहीं, यह जाँचने के लिए आपके जवाब लिखकर सेव किए जाएँगे। सहमत हैं तो "हाँ" बोलिए या बटन दबाइए।',
  },
  declined: {
    en: 'That is fine. Nothing has been saved. Please speak to the bank staff.',
    hi: 'कोई बात नहीं। कुछ भी सेव नहीं हुआ। कृपया बैंक कर्मचारी से बात कीजिए।',
  },
  cardIntro: {
    en: 'Here are the five things to know about your policy.',
    hi: 'आपकी पॉलिसी की पाँच ज़रूरी बातें ये हैं।',
  },
  verified: {
    en: 'You understood all five points. Your policy check is verified.',
    hi: 'आपने पाँचों बातें समझ लीं। आपकी जाँच पूरी और सत्यापित है।',
  },
  notSaved: {
    en: 'I could not send this to the bank. Please show this screen to the staff.',
    hi: 'यह बैंक तक नहीं पहुँच पाया। कृपया यह स्क्रीन कर्मचारी को दिखाइए।',
  },
  flagged: {
    en: 'Some points need another explanation. The bank has been told, and someone will talk to you.',
    hi: 'कुछ बातें दोबारा समझानी होंगी। बैंक को बता दिया गया है, कोई आपसे बात करेगा।',
  },
};
