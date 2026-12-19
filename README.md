# InterviewIQ

Practice an interview, review the reasoning behind your answers, and try a stronger version. InterviewIQ uses React and Vite on the client, Express and MongoDB on the server, and Gemini for mock interviews.

[Website](https://interviewiq-mu.vercel.app/) · [API](https://interviewiq-nzf2.onrender.com/) · [Repository](https://github.com/pmanoharreddy/InterviewIQ)

## Quick practice

Open `/practice` to try eight sample questions without an account or a running backend. Choose a question, draft an answer, then compare it with an example and a checklist. Written answers and checklists stay in memory while you switch questions or visit the coding editor. Refreshing or leaving both practice pages clears them.

## Coding practice

Open `/coding` without signing in. Choose one of six problems and write a synchronous `solve` function in Java, JavaScript or Python. Select **Run tests** or press Ctrl/Command + Enter in the editor. There are 31 cases across the six problems. Choose a case to compare the returned value with the expected value and read any console output.

Use **Custom input** to pass one JSON value to `solve`. For example, enter `[7, 4, 2, 4, 7]` and set the expected value to `4` for the first problem. The input is required. Type `null` to pass `null` (Python `None`). Leave the expected value blank to see the output without grading. Press Escape followed by Tab to move focus out of the editor.

Code runs in browser workers using WebAssembly. Running tests uses no Gemini requests. Practice drafts for each language and problem stay in this tab's session storage across refreshes.

- QuickJS runs JavaScript and Monty supports a subset of Python without arbitrary package installs. The first Python run loads about 28 MB of runtime files before compression. Each JavaScript or Python case has a fresh interpreter context, a one-second execution budget and a 16 MB interpreter memory limit.
- Java uses the [LiveCodes Java compiler](https://github.com/live-codes/java) and TeaVM. The first run downloads about 8 MB before compression. Use a browser with WebAssembly GC. TeaVM supports a subset of the Java standard library. Each run compiles the cases together in a fresh worker with a 15-second compile and execution timeout after loading. Avoid static mutable state because it persists between cases in one run.
- Keep the Java `Solution` class and its `solve` method. The editor infers parameter types from the examples. For instance, integer arrays become `int[]` and objects become `Map<String, Object>`. Use the suggested casts in the starter code to access named inputs. Return a value from `solve` and use `System.out.println` for debugging.

## Mock interviews

1. Sign in and choose a technical, algorithms, behavioral, or resume interview. Technical interviews support eight roles.
2. Pick an experience level, difficulty and 3, 5, or 10 main questions. The interviewer can ask one follow-up per question.
3. Submit each answer using the button or Ctrl/Command + Enter. Use **Pause & exit** to return to the journal. Resume from the journal, History or New interview. **Stop waiting** cancels the browser request and keeps your work available for a retry. A request already received by the server may still finish.
4. Open a report to review your score breakdown, strengths, suggested improvements and answer notes when available. Rewrite any answer alongside the original. Print or save a PDF to keep the revision. Revisions stay on the page and do not change the saved score.
5. Compare recent scores in the journal, repeat a setup, or search history by question, role, experience or difficulty. Each saved report has a private link under `/history/:id`.

The **Algorithms** interview labels questions as **Gemini** or **Built-in**. Each new Gemini coding problem includes two sample tests in the same generation request. Click **Run tests** to compare both expected outputs, or select **Custom input** to try your own case. Samples stay with the original question through a follow-up and refresh on the next main question. The server checks JSON format, size and input structure. Generated examples can contain mistakes and do not determine your interview score.

Select **JSON guide** for input formats. On built-in questions, **Use example** fills both empty test fields with an editable example for that question. Older drafts without samples still support custom input.

In the editor, Ctrl/Command + Enter runs the code. In the explanation field, it submits the answer. Submitting sends the selected solution and explanation for review. Custom test inputs and logs stay in the browser. Follow-ups let you reopen the original question and keep the previous code for reference. Only changed code is sent again. Each new main question starts with fresh code.

## Where the data goes

- The active interview uses the current tab's session storage by default. For technical, algorithms and behavioral interviews, you can select **Keep this draft after closing the tab** to store one unfinished interview per account in this browser's local storage. This includes answers, code and custom test inputs. Use this option on a private device. You can uncheck it to return to tab-only storage. Resume interviews always stay in the current tab.
- Completing, discarding or replacing an interview clears its draft. Signing out clears the account's saved browser draft and the active tab draft. Drafts don't sync across devices. If storage is unavailable, keep the page open.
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
