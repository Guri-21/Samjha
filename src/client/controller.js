// Connects the shared check to the browser's speech and to the server.

import { createController as createShared, createView } from '../shared/controller.js';
import { canListen, listen, speak, stopSpeaking } from './speech.js';

export const initialView = createView(canListen);

async function post(url, body) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`Request failed: ${response.status}`);
  return response.json();
}

export const createController = (options) =>
  createShared({ ...options, post, voice: { canListen, listen, speak, stopSpeaking } });
