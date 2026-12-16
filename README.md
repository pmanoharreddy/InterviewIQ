# InterviewIQ

Practice an interview, review the reasoning behind your answers, and try a stronger version. InterviewIQ uses React and Vite on the client, Express and MongoDB on the server, and Gemini for mock interviews.

[Website](https://interviewiq-mu.vercel.app/) · [API](https://interviewiq-nzf2.onrender.com/) · [Repository](https://github.com/pmanoharreddy/InterviewIQ)

## Quick practice

Open `/practice` to try eight sample questions without an account or a running backend. Choose a question, draft an answer, then compare it with an example and a checklist. Switching questions keeps your work until you leave or reload the page. Guest answers stay in memory in the browser.

## Mock interviews

1. Sign in and choose a technical, algorithms, behavioral, or resume interview. Technical interviews support eight roles.
2. Pick an experience level, difficulty and 3, 5, or 10 main questions. The interviewer can ask one follow-up per question.
3. Submit each answer using the button or Ctrl/Command + Enter. Use **Pause & exit** to return to the journal. Resume in the same tab. If feedback fails, retry from the last step.
4. Open a report to review your score breakdown, strengths, suggested improvements and answer notes when available. Rewrite any answer alongside the original. Print or save a PDF to keep the revision. Revisions stay on the page and do not change the saved score.
5. Compare recent scores in the journal, repeat a setup, or search history by question, role, experience or difficulty. Each saved report has a private link under `/history/:id`.

## Where the data goes

- The active interview uses browser session storage in the current tab, including any extracted resume text. Finish, discard, or sign out to clear it. If storage is unavailable, stay on the page to keep working.
- Resume interviews accept a text-based PDF up to 5 MB and 20,000 extracted characters. The server parses the file in memory. Extracted text and interview responses are sent to Gemini for question generation and evaluation.
- MongoDB stores completed interviews with the settings, questions, answers, scores and feedback. The original PDF and standalone extracted resume text are excluded from the saved report. Questions and answers can still contain details from the resume.
- Authentication uses an HTTP-only cookie. Keep database credentials, signing secrets and the Gemini key in the server environment.

## Installation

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

From the repository root, run the client lint check, build the production client, and test the interview API with simulated AI and database responses.

```bash
npm --prefix client run lint
npm --prefix client run build
npm --prefix server test
```
