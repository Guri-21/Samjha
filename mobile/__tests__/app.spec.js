// Plays a customer through the real screens. Speech and the network are the
// only stand-ins.

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import App from '../src/App';

jest.mock('react-native-safe-area-context', () =>
  jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('expo-speech', () => ({
  speak: jest.fn((text, options) => setTimeout(options.onDone, 0)),
  stop: jest.fn(),
}));

const GOOD = [
  'Fifty thousand every year for ten years',
  'No, it is locked for five years',
  'I will lose part of my money',
  'No, it is an insurance policy',
  'The claim can be rejected',
];

const reply = (body) => ({ ok: true, json: async () => body });
let sent;
let saveWorks;

beforeEach(() => {
  sent = [];
  saveWorks = true;
  global.fetch = jest.fn(async (url, { body }) => {
    if (url.endsWith('/api/sessions')) {
      if (!saveWorks) throw new Error('offline');
      sent.push(JSON.parse(body));
      return reply({ id: 'LIVE-001' });
    }
    throw new Error('offline'); // no health check and no server scoring
  });
});

const press = async (name) => {
  const button = await screen.findByRole('button', { name });
  await waitFor(() => expect(button).toBeEnabled());
  await act(async () => fireEvent.press(button));
};

async function answer(question, text) {
  await screen.findByText(question);
  const box = await screen.findByLabelText('Type your answer here');
  await act(async () => fireEvent.changeText(box, text));
  await press('Send');
}

async function begin() {
  await render(<App />);
  await press('Start');
  await press('Agree');
  await press("I'm ready, ask me");
}

const QUESTIONS = [/how much will you pay/, /after 2 years/, /stop paying before/, /a fixed deposit\?/, /hide a health/];

test('five good answers, judged on the phone, are verified and sent', async () => {
  await begin();
  for (const [i, question] of QUESTIONS.entries()) await answer(question, GOOD[i]);
  await screen.findByText('✓ Verified');
  await screen.findByText('Result sent. · LIVE-001');
  expect(sent).toHaveLength(1);
  expect(sent[0].results.map((r) => r.final)).toEqual(Array(5).fill('understood'));
  expect(sent[0].results[0].attempts[0]).toMatchObject({ typed: true, source: 'built-in' });
}, 30000);

test('a wrong answer is explained and the sale is flagged', async () => {
  await begin();
  for (const [i, question] of QUESTIONS.entries()) {
    if (i !== 3) await answer(question, GOOD[i]);
    else {
      await answer(question, 'Yes, it is a fixed deposit');
      await answer(question, 'Yes, it is a fixed deposit');
    }
  }
  await screen.findByText('! Flagged for follow-up');
  expect(sent[0].results[3]).toMatchObject({ factId: 'notfd', final: 'wrong' });
  expect(sent[0].results[3].attempts).toHaveLength(2);
}, 30000);

test('a result that did not send can be sent again', async () => {
  saveWorks = false;
  await begin();
  for (const [i, question] of QUESTIONS.entries()) await answer(question, GOOD[i]);
  await screen.findByText('Could not be sent.');
  saveWorks = true;
  await press('Send again');
  await screen.findByText('Result sent. · LIVE-001');
  expect(screen.queryByRole('button', { name: 'Send again' })).toBeNull();
}, 30000);

test('saying no saves nothing', async () => {
  await render(<App />);
  await press('Start');
  await press('No');
  await screen.findByText('All right');
  expect(sent).toHaveLength(0);
});

test('the language can be changed to Hindi', async () => {
  await render(<App />);
  await press('हिंदी');
  await screen.findByRole('button', { name: 'शुरू करें' });
});
