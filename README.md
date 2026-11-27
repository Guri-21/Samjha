# Samjha · समझा

**A voice check that a customer understands what they just bought.**

Today a sale is "proved" with a tick box or a "yes" on a welcome call. Samjha asks
the customer to explain five key facts back in their own words, by voice, in
Hindi, Hinglish or English. It explains again what they missed, marks the sale
**Verified** or **Flagged**, and shows the compliance team which point, agent,
branch and language confuses people.

Theme: Everyday access for all. The sample product and all customer data are
invented.

## Run it

```bash
docker compose up
```

Then open **http://localhost:3000** in **Google Chrome**.
The dashboard is at **http://localhost:3000/dashboard**.

No API key or account is needed. The first start takes a few minutes to build.
After changing the code, use `docker compose up --build`.

Without Docker (Node 22.12 or newer):

```bash
npm install && npm run build && npm start
```

## Try it

1. Press **शुरू करें** (or switch to **English** first) and allow the microphone.
2. Say **"haan"** or press **Agree**.
3. Read or hear the policy card, then press **I'm ready**.
4. Answer the five questions. Try one wrong answer to see it explained again.
5. Open the dashboard: your session appears at the top of the bank alerts if it
   was flagged, and in the totals either way.

| Question | A good answer | A wrong answer |
|---|---|---|
| How much, for how long? | "pachaas hazaar har saal, das saal tak" | "paanch hazaar, das saal" |
| Money out after 2 years? | "nahi, paanch saal tak lock hai" | "haan, kabhi bhi" |
| Stop paying before year 5? | "kuch paisa doob jayega" | "kuch nahi hoga" |
| Is this a fixed deposit? | "nahi, yeh bima hai" | "haan, FD hai" |
| Hide a health condition? | "claim reject ho jayega" | "claim mil jayega" |

No microphone? Press **Type your answer instead**.

## When things go wrong

| Situation | What Samjha does |
|---|---|
| Silence, or the browser is unsure what it heard | Does not score it. Asks again twice, then offers typing |
| Talk that is not about the question | "Let us answer this one first", and repeats it |
| "Pata nahi" / "I don't know" | Counts it as wrong and explains gently |
| Wrong or partial answer | Explains in two sentences and asks once more |
| Still not right | Marks the point for a person to follow up; the sale is Flagged |
| Microphone blocked or browser has no speech support | Switches to typed answers |
| Scoring fails twice | Marks the point unscored for human review; the sale is Flagged |
| Result cannot be sent | Asks the customer to show the screen to staff |

## How scoring works

- **No key (default):** a built-in scorer (`src/shared/scorer.js`) reads Hindi,
  Hinglish and English in both scripts, including spoken numbers such as
  "पचास हज़ार". It handles claims such as "claim reject nahi hoga" (it will
  not be rejected) and treats one-word answers as only partly understood. It
  matches words and phrases, so unusual wording can still be judged wrongly.
  On 51 test answers written by the developers (not collected from customers)
  and not used to tune it, it gave the expected verdict on 48, and passed none
  of the 33 wrong or partial ones as understood.
- **With a key:** set `ANTHROPIC_API_KEY` and the server asks a Claude model for
  a verdict and a one-line reason instead.

```bash
ANTHROPIC_API_KEY=your-key docker compose up
```

Do not set a key on a public deployment: this prototype has no login or rate
limit, so visitors could use up your credit.

## How it is built

```
src/shared/    policy facts, scorer, conversation flow (no browser code, tested)
src/client/    React screens, speech recognition and speech output, dashboard
server/        Express API, optional AI scorer, sample data, audit report
test/          node --test
```

React, Tailwind and Recharts on the front; one small Express server behind them.
Speech uses the browser's own recognition and synthesis.

```bash
npm test
```

For live reloading, run `npm start` and `npm run dev` in two terminals.

## Privacy and limits

- Samjha stores **no audio**, only transcripts. Chrome's speech recognition
  processes the audio on Google's servers.
- With an AI key set, answer transcripts are sent to Anthropic for scoring.
- Live sessions are kept in memory and clear when the app restarts.
- There is no login. A real deployment needs sign-in for the dashboard, signed
  customer links, a database, and scoring done and stored on the server so a
  browser cannot report its own result.
- The built-in scorer must be measured against human reviewers on real answers
  before anyone relies on it.
