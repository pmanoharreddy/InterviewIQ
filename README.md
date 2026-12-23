# InterviewIQ

Practice an interview, review the reasoning behind your answers, and try a stronger version. InterviewIQ uses React and Vite on the client, Express and MongoDB on the server, and Gemini for mock interviews.

[Website](https://interviewiq-mu.vercel.app/) · [API](https://interviewiq-nzf2.onrender.com/) · [Repository](https://github.com/pmanoharreddy/InterviewIQ)

The [engineering interview guide](docs/INTERVIEW_GUIDE.md) walks through the architecture, adaptive question flow, browser code runners and assessment grading. It includes worked examples, practice questions and a three-minute demo.

## Quick practice

Open `/practice` to try eight sample questions without an account or a running backend. Choose a question, draft an answer, then compare it with an example and a checklist. Written answers and checklists stay in memory while you switch questions or visit the coding editor. Refreshing or leaving both practice pages clears them.

## Coding practice

Open `/coding` without signing in. Choose one of six problems and write a synchronous `solve` function in Java, JavaScript or Python. Select **Run tests** or press Ctrl/Command + Enter in the editor. There are 31 cases across the six problems. Choose a case to compare the returned value with the expected value and read any console output.

Use **Custom input** to pass one JSON value to `solve`. For example, enter `[7, 4, 2, 4, 7]` and set the expected value to `4` for the first problem. The input is required. Type `null` to pass `null` (Python `None`). Leave the expected value blank to see the output without grading. Press Escape followed by Tab to move focus out of the editor.

Code runs in browser workers using WebAssembly. Running tests uses no Gemini requests. Practice drafts for each language and problem stay in this tab's session storage across refreshes.

- QuickJS runs JavaScript and Monty supports a subset of Python without arbitrary package installs. The first Python run loads about 28 MB of runtime files before compression. Each JavaScript or Python case has a fresh interpreter context, a one-second execution budget and a 16 MB interpreter memory limit.
- Java uses the [LiveCodes Java compiler](https://github.com/live-codes/java) and TeaVM. The first run downloads about 8 MB before compression. Use a browser with WebAssembly GC. TeaVM supports a subset of the Java standard library. Each run compiles the cases together in a fresh worker with a 15-second compile and execution timeout after loading. Avoid static mutable state because it persists between cases in one run.
- Keep the Java `Solution` class and its `solve` method. The editor infers parameter types from the examples. For instance, integer arrays become `int[]` and objects become `Map<String, Object>`. Use the suggested casts in the starter code to access named inputs. Return a value from `solve` and use `System.out.println` for debugging.

## Timed assessments

Sign in and open **Assessments** (`/assessments`). Choose General or one of seven unofficial company presets. A 30, 60 or 90 minute round contains 2, 3 or 4 problems respectively. The fixed sets draw from ten original problems. Each problem has two sample tests and four hidden tests. Run samples and custom inputs as often as needed, switch problems and flag answers to revisit. **Review & submit** shows which answers are still blank.

The server sets a continuous deadline and accepts only one active assessment per account. Refreshing or leaving the page keeps the same deadline. When time expires, the last saved answers become final. An expired attempt is marked submitted on the next request, even if the browser was closed. Open **Assessments** again to finish grading or review recent reports.

To remove one attempt, open **Assessments**, choose **Delete** beside it and confirm **Delete assessment**. Use **Show older assessments** to find attempts beyond the first 20. Deletion permanently removes that attempt’s saved code and results. Deleting an active attempt stops its timer and lets you start a new one immediately.

While a save is pending, InterviewIQ keeps a temporary copy of your code and flags in this tab for the signed-in account. It retries after connection failures and restores pending changes when you reopen the assessment in the same tab. If another tab saved a different version, you can compare and copy the unsynced code. Only answers received by the server before the deadline count. If any edits missed the deadline, copy them from the report before leaving. The temporary copy is cleared after syncing, viewing the report or signing out.

Only the selected language per problem is graded. Each test earns equal credit. The score is the rounded percentage of all tests passed, with unanswered questions earning zero. The report includes separate sample and hidden counts, submitted code and a suggested approach.

This is self-assessed practice. After answers lock, browser workers receive hidden inputs and return outputs for comparison against the server's answer key. The browser can inspect these inputs or change reported outputs, so scores are unsuitable for proctored exams. Assessment grading uses no Gemini requests and runs no submitted code on the API server.

## Mock interviews

1. Sign in and choose a technical, algorithms, behavioral, or resume interview. Technical interviews support nine roles.
2. Pick an experience level, difficulty and 3, 5, or 10 main questions. The interviewer can ask one follow-up per question.
3. Submit each answer using the button or Ctrl/Command + Enter. Use **Pause & exit** to return to the journal. Resume from the journal, History or New interview. **Stop waiting** cancels the browser request and keeps your work available for a retry. If the server detects a disconnect it stops waiting for the question. Report generation can still finish in the background.
4. Open a report to review your score breakdown, strengths, suggested improvements and answer notes when available. Rewrite any answer alongside the original. Print or save a PDF to keep the revision. Revisions stay on the page and do not change the saved score.
5. Compare recent scores in the journal, repeat a setup, or search history by question, role, experience or difficulty. Each saved report has a private link under `/history/:id`.
6. To remove a single interview, open **History**, choose **Delete** beside the interview and confirm. This permanently removes its questions, answers and feedback and updates your practice statistics.

The **Algorithms** interview labels questions as **Gemini** or **Built-in**. Each new Gemini coding problem includes two sample tests in the same generation request. Click **Run tests** to compare both expected outputs, or select **Custom input** to try your own case. Samples stay with the original question through a follow-up and refresh on the next main question. The server checks JSON format, size and input structure. Generated examples can contain mistakes and do not determine your interview score.

Select **JSON guide** for input formats. On built-in questions, **Use example** fills both empty test fields with an editable example for that question. Older drafts without samples still support custom input.

In the editor, Ctrl/Command + Enter runs the code. In the explanation field, it submits the answer. Submitting sends the selected solution and explanation for review. Custom test inputs and logs stay in the browser. Follow-ups let you reopen the original question and keep the previous code for reference. Only changed code is sent again. Each new main question starts with fresh code.

### Company practice

In **New interview**, choose **Target company** to practice for TCS, Infosys, Accenture, Cognizant, Amazon, Microsoft or Google. **General practice** is the default. Select a target role for a technical round. For the other formats you can optionally add a role after choosing a company. The preview explains the exercise and links to the employer’s public material.

InterviewIQ generates original, unofficial questions. The selected profile guides the scenarios, follow-ups and a short coaching note in the report. Scores use the same rubric across companies. Adaptive learning continues to use recent scores for the format and technical role, so you can use earlier experience when preparing for a new employer. The company context fits into the existing Gemini requests.

Find completed rounds by searching the company name in **History**. **Practice again** keeps the company and role. If a live Algorithms interview is unavailable, retry or explicitly switch to a general built-in set. Built-in questions have no company label.

### Voice and text

Choose **Text** (the default) or **Voice** in **New interview**. You can change modes in the middle of a question and keep your answer. Voice mode reads new questions and follow-ups aloud when playback is available. Select **Read aloud** to replay a question or **Stop reading** to skip playback. Reopening a draft keeps the mode and starts quietly.

Select **Start speaking** to use your microphone. Speak in English, then select **Stop speaking** to edit the transcript. **Continue speaking** appends to the existing answer. Only **Submit answer** sends the reviewed text for evaluation. In Algorithms, dictation fills the explanation and leaves the code editor alone.

Voice input uses the browser’s [speech recognition service](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition) on HTTPS or localhost. Some browsers process speech online. InterviewIQ saves the transcript with your ordinary draft and sends the submitted text through the existing interview API. It does not store microphone audio. If speech recognition is unavailable or permission is denied, you can type in the same field. Switching to Text, hiding the tab or leaving the interview stops audio.

### Adaptive learning

Choose **Adaptive learning** in **New interview**, or select a format in the journal and click **Practice my weak areas** for a three-question setup. You can change the starting level and round length. With no saved scores, the first question starts at your chosen level and the next questions adapt to your answers.

The journal groups the latest 50 reports by interview format and technical role. Each group shows up to five recent interviews. The lowest average suggests a practice focus. The change column compares the two newest scores for each skill. Older reports contribute their existing scores. New reports can also include topic scores linked to a specific question. An untested topic has no score.

At the start of an adaptive round the server checks your five latest reports for that format and role. It sends only the selected skill from those reports to Gemini. When generating the next question, Gemini rates the last answer together with any follow-up. A strong answer moves the next question up one level, a developing answer moves it down one, and a steady answer keeps the level. Follow-ups stay on the same level. The report shows the difficulty of each question. These adjustments use the existing generation requests.

Built-in Algorithms questions use a fixed level when live generation is unavailable. Their completed reports can still inform future practice.

### API speed and recovery

The server tries Gemini 3.5 Flash-Lite first and can switch once to Gemini 3.1 Flash-Lite for an unavailable model, a timeout or an unusable response. It uses sequential attempts with local time limits of 6.5 and 10 seconds for questions and 12 and 18 seconds for reports. These limits cover model calls only. Two recent primary failures make that server prefer the backup for 45 seconds. Questions and reports track failures separately. Rate limits and credential errors return immediately.

For a new question, the client sends all previous questions, the last two answers in full and up to 300 characters of each earlier answer. The final report still uses the full transcript. The last follow-up goes straight to evaluation. If the report fails, use **Get feedback** to retry. Concurrent evaluations of the same interview for the same account share one job on a server instance. The database retains the first saved report for that account and interview ID.

The client retries a failed read once on a network error or a 502, 503 or 504 response without a retry time. It leaves interview submissions and account changes under your control.

## Where the data goes

- Timed assessments save code in each language, the selected language, review flags, timing and results in MongoDB under the signed-in account. Custom test inputs and console logs stay in the browser.
- The active interview uses the current tab's session storage by default. For technical, algorithms and behavioral interviews, you can select **Keep this draft after closing the tab** to store one unfinished interview per account in this browser's local storage. This includes answers, code and custom test inputs. Use this option on a private device. You can uncheck it to return to tab-only storage. Resume interviews always stay in the current tab.
- Completing, discarding or replacing an interview clears its draft. Signing out clears the account's saved browser draft and the active tab draft. Drafts don't sync across devices. If storage is unavailable, keep the page open.
- For a resume interview, choose a PDF up to 5 MB or paste text. PDF.js reads selectable text in the browser. Pages without text use local English text recognition (Tesseract.js), including scanned pages and letters printed as outlines. If a replacement PDF fails to load or you cancel it, your previous text stays in the editor. Check the result for recognition errors and remove private details. Starting the interview sends the reviewed text (up to 20,000 characters) to the API for Gemini question generation. The PDF stays in the browser. Older clients can still submit a text-based PDF for in-memory parsing.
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
