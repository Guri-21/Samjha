// The listening code, with a stand-in for the phone's speech recogniser.

const mockListeners = new Set();
const mockRecognizer = {
  isRecognitionAvailable: () => true,
  requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
  start: jest.fn(),
  stop: jest.fn(),
  abort: jest.fn(),
  addListener: (name, run) => {
    const entry = { name, run };
    mockListeners.add(entry);
    return { remove: () => mockListeners.delete(entry) };
  },
};
jest.mock('expo', () => ({ requireOptionalNativeModule: () => ({}) }));
jest.mock('expo-speech-recognition', () => ({ ExpoSpeechRecognitionModule: mockRecognizer }));
jest.mock('expo-speech', () => ({ speak: jest.fn(), stop: jest.fn() }));

const Speech = require('expo-speech');
const { canListen, listen, speak, stopSpeaking } = require('../src/voice');

const emit = (name, event = {}) =>
  [...mockListeners].filter((l) => l.name === name).forEach((l) => l.run(event));
const heard = (transcript, isFinal = false, confidence = 0) =>
  emit('result', { isFinal, results: [{ transcript, confidence }] });
const settle = async () => {
  for (let i = 0; i < 5; i += 1) await Promise.resolve();
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockListeners.clear();
});
afterEach(() => jest.useRealTimers());

test('an answer with a pause in it is kept whole', async () => {
  const onText = jest.fn();
  const session = listen('en-IN', { onText });
  await settle();
  expect(mockRecognizer.start).toHaveBeenCalledWith(expect.objectContaining({ lang: 'en-IN' }));
  emit('start');
  heard('fifty thousand');
  heard('fifty thousand every year', true, 0.9);
  heard('for ten years', true, 0.7);
  emit('end');
  const answer = await session.promise;
  expect(answer.text).toBe('fifty thousand every year for ten years');
  expect(answer.confidence).toBeCloseTo(0.8);
  expect(onText).toHaveBeenLastCalledWith('fifty thousand every year for ten years');
  expect(mockListeners.size).toBe(0);
});

test('it stops two seconds after the customer stops talking', async () => {
  const session = listen('hi-IN');
  await settle();
  emit('start');
  heard('नहीं');
  jest.advanceTimersByTime(1900);
  expect(mockRecognizer.stop).not.toHaveBeenCalled();
  jest.advanceTimersByTime(200);
  expect(mockRecognizer.stop).toHaveBeenCalledTimes(1);
  jest.advanceTimersByTime(1500); // the phone never says it ended
  expect((await session.promise).text).toBe('नहीं');
});

test('a refused microphone is reported so typing can take over', async () => {
  mockRecognizer.requestPermissionsAsync.mockResolvedValueOnce({ granted: false });
  await expect(listen('en-IN').promise).rejects.toThrow('not-allowed');
  expect(mockRecognizer.start).not.toHaveBeenCalled();
});

test('signals left over from a cancelled recording are ignored', async () => {
  const first = listen('en-IN');
  await settle();
  emit('start');
  first.abort();
  expect(await first.promise).toBeNull();

  const second = listen('en-IN');
  await settle();
  emit('error', { error: 'aborted' });
  emit('end');
  emit('start');
  heard('no', true, 0.9);
  emit('end');
  expect((await second.promise).text).toBe('no');
});

test('cancelling while permission is being asked never starts the microphone', async () => {
  const session = listen('en-IN');
  session.abort();
  expect(await session.promise).toBeNull();
  expect(mockRecognizer.start).not.toHaveBeenCalled();
  expect(mockRecognizer.abort).not.toHaveBeenCalled();
});

test('a spoken line ends when the phone says so, is stopped, or takes too long', async () => {
  expect(canListen).toBe(true);
  const done = speak('Pay ₹50,000', 'en-IN');
  expect(Speech.speak.mock.calls[0][0]).toBe('Pay 50,000 rupees');
  Speech.speak.mock.calls[0][1].onDone();
  await done;

  const stopped = speak('One', 'en-IN');
  stopSpeaking();
  await stopped;

  const silent = speak('Two', 'en-IN');
  jest.advanceTimersByTime(4000);
  await silent;
});
