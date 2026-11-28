import { createApp } from './app.js';
import { createLlmScorer, DEFAULT_MODEL } from './llm.js';

const port = Number(process.env.PORT) || 3000;
const apiKey = process.env.GEMINI_API_KEY?.trim();
const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
const llm = apiKey ? createLlmScorer({ apiKey, model }) : null;

createApp({ llm }).listen(port, (error) => {
  if (error) throw error;
  console.log(`Samjha is running at http://localhost:${port}`);
  console.log(
    llm
      ? `Answers are scored by ${model}, checked by the built-in rules.`
      : 'No GEMINI_API_KEY set: using the built-in scorer.',
  );
});
