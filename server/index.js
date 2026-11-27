import { createApp } from './app.js';
import { createLlmScorer, MODEL } from './llm.js';

const port = Number(process.env.PORT) || 3000;
const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
const llm = apiKey ? createLlmScorer({ apiKey }) : null;

createApp({ llm }).listen(port, (error) => {
  if (error) throw error;
  console.log(`Samjha is running at http://localhost:${port}`);
  console.log(
    llm
      ? `Answers are scored by ${MODEL}.`
      : 'No ANTHROPIC_API_KEY set: using the built-in scorer.',
  );
});
