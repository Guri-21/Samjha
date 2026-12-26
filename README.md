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

## Environment variables and API keys

Everything here is optional. The only API key Samjha can use is a Google Gemini
key, and the app runs fully without it.

| Variable | Default | What it does |
|---|---|---|
| `GEMINI_API_KEY` | empty | Switches on the AI second opinion. Create a key at https://aistudio.google.com/apikey. Left empty, the built-in scorer is used. |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | The Gemini model to call. |
| `PORT` | `3000` | The server's port when run without Docker. |

To set them, copy `.env.example` to `.env`. Both `docker compose` and
`npm start` read that file. Never commit `.env`.

## Try it

1. The app opens in English; choose **हिंदी** in the language menu for Hindi.
   Press **Start** (**शुरू करें**) and allow the microphone.
2. Say **"haan"** or press **Agree**.
3. Read or hear the policy card, then press **I'm ready**.
4. Answer the five questions. Try one wrong answer to see it explained again.
5. Open the dashboard: your session appears at the top of the follow-up alerts if it
   was flagged, and in the totals either way.

| Question | A good answer | A wrong answer |
|---|---|---|
| How much, for how long? | "pachaas hazaar har saal, das saal tak" | "paanch hazaar, das saal" |
| Money out after 2 years? | "nahi, paanch saal tak lock hai" | "haan, kabhi bhi" |
| Stop paying before year 5? | "kuch paisa doob jayega" | "kuch nahi hoga" |
| Is this a fixed deposit? | "nahi, yeh bima hai" | "haan, FD hai" |
| Hide a health condition? | "claim reject ho jayega" | "claim mil jayega" |

No microphone? Press **Type your answer instead**.

## For the compliance officer

- **Filters** by agent, branch and language change the numbers, the alerts and
  the downloaded report. The chosen view stays in the page address.
- **See answers**, on the latest flagged sales and live checks, shows what the
  customer said at each attempt, the verdict, the reason, and whether the rules,
  the AI or the built-in scorer decided it. The audit report holds every answer.
- **Consent time** is shown for each check and exported as `consent_given_at`.
  If the browser sends none, or an implausible one, it is left blank.
- The customer can **print a receipt** of the result. It is not a policy
  document or legal proof.

## When things go wrong

| Situation | What Samjha does |
|---|---|
| Silence, or the browser is unsure what it heard | Does not score it. Asks again twice, then offers typing |
| Talk that is not about the question | "Let us answer this one first", and repeats it |
| "Pata nahi" / "I don't know" | Counts it as wrong and explains gently |
| Wrong or partial answer | Explains in two sentences and asks once more |
| Still not right | Marks the point for a person to follow up; the sale is Flagged |
| Microphone blocked or browser has no speech support | Switches to typed answers |
| AI scoring is slow, fails or runs out of free quota | The built-in scorer takes over |
| The server cannot be reached twice | Marks the point unscored for human review; the sale is Flagged |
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
- **With a Gemini key (optional):** the built-in rules still look at every
  answer first. Then:
  1. A clear contradiction, such as "no money will be lost", is marked wrong.
     The AI is not asked and cannot overrule it.
  2. Otherwise Gemini judges the meaning and gives a one-line reason.
  3. A single word or a bare "no" is never passed as understood.
  4. If the AI fails or takes too long, the built-in verdict is used.

Using the same 51 developer-written answers, the latest evaluation run combining
the updated rules with Gemini (`gemini-3.5-flash-lite`) produced the expected verdict
for 48 answers, while none of the 33 incorrect or partially correct answers were
incorrectly classified as understood.

However, Gemini experienced availability issues during this run: 8 of the 33 AI 
calls timed out or were rejected, so the built-in verdict was used instead.

An earlier run, in which all AI calls received responses, scored 
49 out of 51, before two rules were tightened.

These answers also contributed to an earlier rule update. Therefore,
these results should be considered an internal developer evaluation, not a measure of accuracy 
with real customers.

To switch it on, copy `.env.example` to `.env`, add your key, and start again:

```bash
cp .env.example .env
```

```bash
docker compose up
```

Do not set a key on a public deployment without a usage limit: this prototype
has no login or rate limit, so visitors could use up your quota

## How it is built

```
src/shared/    policy facts, scorer, conversation flow (no browser code, tested)
src/client/    React screens, speech recognition and speech output, dashboard
server/        Express API, scoring with optional AI, sample data, audit report
mobile/        the customer check as a React Native app (Expo)
test/          node --test
```

React, Tailwind and Recharts on the front; one small Express server behind them.
Speech uses the browser's own recognition and synthesis. The phone app shares
`src/shared` with the website; see [mobile/README.md](mobile/README.md) to run it.

```bash
npm test
```

For live reloading, run `npm start` and `npm run dev` in two terminals.

## Privacy and limits

- Samjha stores **no audio**, only transcripts. Chrome's speech recognition
  processes the audio on Google's servers.
- Spoken lines use Chrome's online Google Hindi voice for both languages when it
  is available, and otherwise a voice on the device. Only the app's own fixed
  lines are spoken.
- With an AI key set, answer transcripts are sent to Google for scoring. On
  Gemini's free tier Google may use them to improve its products, so use only
  made-up answers. Real customers would need a paid plan that does not.
- Live sessions are kept in memory and clear when the app restarts.
- There is no login. A real deployment needs sign-in for the dashboard, signed
  customer links, a database, and scoring done and stored on the server so a
  browser cannot report its own result.
- The built-in scorer must be measured against human reviewers on real answers
  before anyone relies on it.
