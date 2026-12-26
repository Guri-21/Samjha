// The website's words, plus the few that only the phone app needs.
import { UI as WEB } from '../../src/client/strings.js';

const PHONE = {
  hi: {
    keyboardMic: 'आप कीबोर्ड के माइक से भी बोलकर लिख सकते हैं।',
    sendAgain: 'दोबारा भेजें',
    waking: 'सर्वर शुरू हो रहा है। तब तक जाँच इसी फ़ोन पर होगी।',
    online: 'सर्वर से जुड़ा है',
    offline: 'सर्वर नहीं मिला। जाँच इसी फ़ोन पर होगी।',
  },
  en: {
    keyboardMic: "You can also speak using your keyboard's microphone key.",
    sendAgain: 'Send again',
    waking: 'Starting the server. Until then, answers are checked on this phone.',
    online: 'Connected to the server',
    offline: 'Server not reached. Answers are checked on this phone.',
  },
};

export const UI = {
  hi: { ...WEB.hi, ...PHONE.hi },
  en: { ...WEB.en, ...PHONE.en },
};
