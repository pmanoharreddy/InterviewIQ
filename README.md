# InterviewIQ

Practice an interview, review the reasoning behind your answers, and try a stronger version. InterviewIQ uses React and Vite on the client, Express and MongoDB on the server, and Gemini for mock interviews.

[Website](https://interviewiq-mu.vercel.app/) · [API](https://interviewiq-nzf2.onrender.com/) · [Repository](https://github.com/pmanoharreddy/InterviewIQ)

## Quick practice

Open `/practice` to try eight sample questions without an account or a running backend. Choose a question, draft an answer, then compare it with an example and a checklist. Switching questions keeps your work until you leave or reload the page. Guest answers stay in memory in the browser.

## Coding practice

Open `/coding` without signing in. Choose one of six problems and write a synchronous `solve` function in JavaScript or Python. Select **Run tests** or press Ctrl/Command + Enter in the editor. There are 31 cases across the six problems. Choose a case to compare the returned value with the expected value and read any console output.

Use **Custom input** to pass one JSON value to `solve`. For example, enter `[7, 4, 2, 4, 7]` and set the expected value to `4` for the first problem. A blank input passes `null` (Python `None`). Leave the expected value blank to see the output without grading. Press Escape followed by Tab to move focus out of the editor.

Code runs in browser workers using WebAssembly. QuickJS runs JavaScript and Monty supports a subset of Python without arbitrary package installs. The first Python run loads about 28 MB of runtime files before compression. Each case has a fresh interpreter context, a one-second execution budget and a 16 MB interpreter memory limit. Running code uses no Gemini requests. Practice drafts for each language and problem stay in this tab's session storage across refreshes.

## Mock interviews

1. Sign in and choose a technical, algorithms, behavioral, or resume interview. Technical interviews support eight roles.
2. Pick an experience level, difficulty and 3, 5, or 10 main questions. The interviewer can ask one follow-up per question.
3. Submit each answer using the button or Ctrl/Command + Enter. Use **Pause & exit** to return to the journal. Resume in the same tab. If feedback fails, retry from the last step.
4. Open a report to review your score breakdown, strengths, suggested improvements and answer notes when available. Rewrite any answer alongside the original. Print or save a PDF to keep the revision. Revisions stay on the page and do not change the saved score.
5. Compare recent scores in the journal, repeat a setup, or search history by question, role, experience or difficulty. Each saved report has a private link under `/history/:id`.

The **Algorithms** interview includes the editor with custom input. In the editor, Ctrl/Command + Enter runs the code. In the explanation field, it submits the answer. Submitting sends the selected solution and explanation for review. Custom test inputs and logs stay in your tab. Follow-ups keep the previous code for reference and only include the solution again if you change it. Each new main question starts with fresh code.

## Where the data goes

- The active interview uses browser session storage in the current tab, including any extracted resume text. Finish, discard, or sign out to clear it. If storage is unavailable, stay on the page to keep working.
- Resume interviews accept a text-based PDF up to 5 MB and 20,000 extracted characters. The server parses the file in memory. Extracted text and interview responses are sent to Gemini for question generation and evaluation.
- MongoDB stores completed interviews with the settings, questions, answers, scores and feedback. The original PDF and standalone extracted resume text are excluded from the saved report. Questions and answers can still contain details from the resume.
- Authentication uses an HTTP-only cookie. Keep database credentials, signing secrets and the Gemini key in the server environment.

## Installation

Use Node.js 22.18 or newer for the client and its runtime tests.

Clone the repository

```bash
git clone https://github.com/pmanoharreddy/InterviewIQ.git
```

From the repository root, start the frontend

```bash
cd client
npm install
npm run dev
```

In a second terminal at the repository root, configure the server environment below and start the backend

```bash
cd server
npm install
npm start
```

---

## Environment Variables

Create a `.env` file inside the server folder.

```env
PORT=5000

MONGO_URL=your_mongodb_uri

JWT_SECRET=your_secret_key

GEMINI_API_KEY=your_gemini_api_key

CLIENT_URL=http://localhost:5173
```

---

The development client uses `http://localhost:5000` by default. For a separately hosted API, set `VITE_API_URL` in the client build environment to the backend origin and set `CLIENT_URL` on the server to the frontend origin. Use `NODE_ENV=production` for HTTPS deployments.

## Project checks

From the repository root, check the client, test both code runtimes, build the production client, and test the interview API with simulated AI and database responses.

```bash
npm --prefix client run lint
npm --prefix client test
npm --prefix client run build
npm --prefix server test
```
