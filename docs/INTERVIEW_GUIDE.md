# InterviewIQ interview guide

A placement study guide for revision [985308a](https://github.com/pmanoharreddy/InterviewIQ/tree/985308a0e99492005320ff156512012792128c5f). The questions are rehearsal prompts. Project behavior and proposed extensions are distinguished throughout.

**If you have ten minutes**, practise the first answer, draw the architecture, explain the two-tab example in section 15, then answer section 23 without notes.

**For a full rehearsal**, run the demo in section 22, open the linked files, and test how one failure changes the flow. The local test counts are a snapshot of this revision.

[Live site](https://interviewiq-mu.vercel.app/) / [Setup](../README.md#installation) / [API host](https://interviewiq-nzf2.onrender.com/)

## Contents

1. [Explain InterviewIQ in one minute](#topic-01)
2. [Draw the system from memory](#topic-02)
3. [What React owns](#topic-03)
4. [Trace a question end to end](#topic-04)
5. [Explain the learning algorithm](#topic-05)
6. [How Gemini fits into the app](#topic-06)
7. [When the API is slow or down](#topic-07)
8. [Make retries return one report](#topic-08)
9. [Voice and resume interviews](#topic-09)
10. [Who can read or change a report?](#topic-10)
11. [MongoDB, search and analytics](#topic-11)
12. [Where did my draft go?](#topic-12)
13. [How the browser runs code](#topic-13)
14. [From countdown to score](#topic-14)
15. [A lost save and two open tabs](#topic-15)
16. [Explain the code you demonstrate](#topic-16)
17. [Know the routes you use](#topic-17)
18. [Run and debug the project](#topic-18)
19. [What the tests actually prove](#topic-19)
20. [What changes at higher traffic?](#topic-20)
21. [Discuss real engineering decisions](#topic-21)
22. [A three-minute project demo](#topic-22)
23. [Ten questions before you walk in](#topic-23)

<a id="topic-01"></a>

## 01. Explain InterviewIQ in one minute

Start with what a candidate can do, then pick one design decision you can defend.

**What did you build?**

InterviewIQ is a placement practice app. Candidates can answer mock interview questions by voice or text, run code in three languages and review their performance. The next interview can focus on a skill they struggled with.

### A longer answer for a technical round

> Suppose I can write a solution but struggle to explain edge cases. InterviewIQ can use my recent reports to choose a focus, then adjust the next question based on my answer. I can try the solution in the browser and explain my reasoning out loud.

> I used React for the session and editor, Express for the API and MongoDB for reports and assessments. Gemini generates questions and feedback. For timed coding rounds I used fixed tests, with the server controlling deadlines and comparing outputs. The hardest part to explain is what happens when a save succeeds but its response gets lost.

**Why would someone use this instead of a chatbot?**

The app keeps a structured interview with limits on follow-ups, a coding workspace, a recoverable draft and saved reports that guide practice. A candidate can return to the specific answer that needs work. The coding assessments also work without model grading.

**What part would you show first?**

I would run a problem, explain why execution stays in the browser, then draw how a timed attempt locks and is graded. That shows frontend work, API design and database correctness in one example.

### Numbers worth remembering

| Area | What the numbers mean |
| --- | --- |
| Mock interview | 4 formats. Choose 3, 5 or 10 main questions. At most 1 follow-up per main question. |
| Public practice | 8 written prompts. The separate coding page has 6 problems with 31 cases. |
| Assessments | 10 problems in the entire bank. Each has 2 sample and 4 hidden cases, for 60 total. |

> **Remember**
>
> Rehearse this in your own words. Use first-person statements only for decisions and work you can explain. The counts describe features, not user growth or hiring outcomes.

**Read the code**

- [README.md](../README.md)
- [client/src/pages/Interview.jsx](../client/src/pages/Interview.jsx)
- [server/services/assessmentBank.js](../server/services/assessmentBank.js)


<a id="topic-02"></a>

## 02. Draw the system from memory

A React frontend, one Express application and a MongoDB database. Gemini is an external dependency.

~~~mermaid
flowchart LR
    A["React on Vercel"] --> B["Axios over HTTPS"] --> C["Express on Render"] --> D["MongoDB Atlas"]
~~~

~~~mermaid
flowchart LR
    A["Interview controller"] --> B["Gemini service"] --> C["Model response"] --> D["Server validation"]
~~~

~~~mermaid
flowchart LR
    A["CodeMirror editor"] --> B["Web Worker"] --> C["Wasm runtime"] --> D["Local result"]
~~~

### What each arrow carries

| Boundary | Data and ownership |
| --- | --- |
| Browser to API | Settings, reviewed answers and authenticated requests. The browser holds the active interview. Assessment edits also go to the API. |
| API to MongoDB | The server owns account records, completed interviews and timed attempts. Mongoose describes the document shapes and indexes. |
| API to Gemini | The server builds prompts from selected context and requests a question or scorecard. The API key stays in the server environment. |
| Browser to worker | The editor sends code and inputs to a separate execution context. Running a custom test needs neither Gemini nor an API execution endpoint. |

**Why use one backend instead of microservices?**

Authentication, questions, reports and assessments share a small set of models. One Express app makes deployment and local debugging simpler. I can still isolate features in routes and services, and split out a job worker later if evaluation becomes a bottleneck.

**Which features survive a backend outage?**

Once the relevant assets are available, the public written practice and coding workspace can run locally. Login, saved history and server grading require the backend. Built-in Algorithms questions help an already authenticated session when generation fails.

**Is the system stateless?**

Only partly. The client sends interview context with each step, and JWT verification needs no session lookup. MongoDB stores durable data. Pending evaluation promises and model health also live in each Node process.

> **Remember**
>
> Draw three paths. Express is the only component here that talks directly to MongoDB. The model never writes the database, and the editor never executes submitted code on Render.

**Read the code**

- [client/src/App.jsx](../client/src/App.jsx)
- [client/src/config.js](../client/src/config.js)
- [server/server.js](../server/server.js)
- [server/services/geminiService.js](../server/services/geminiService.js)
- [client/src/coding/run.js](../client/src/coding/run.js)


<a id="topic-03"></a>

## 03. What React owns

Use the page names and state transitions to explain the frontend without reading JSX aloud.

**Why does the homepage appear while the server wakes up?**

PublicRoute renders the landing page immediately and checks the profile in an effect. A valid session redirects to the dashboard. A failed check leaves public content available. ProtectedRoute waits for identity before exposing account pages.

**How does state survive navigation?**

React Router nests pages under a shared layout. Workspace provides the user, draft, storage status and latest report through Outlet context. Its user ID key resets that tree on account changes. Public written practice has a separate parent layout.

### Where to look during a code walkthrough

| React feature | Concrete use |
| --- | --- |
| useState | Holds the current answer, save status or error. Updating it changes the rendered controls. |
| useRef | Holds the current AbortController. A second submit sees the same request reference before a render completes. |
| useEffect | Checks the profile or fetches search results. Cleanup aborts stale reads and removes listeners and interceptors. |
| lazy and Suspense | Delay loading coding and assessments until their routes need them. Large language runtimes load separately. |
| URL search params | Keep the history filter and page visible in the URL. A refresh can restore the same view. |

**Why did Search and Reset once show duplicate forms?**

The current page gives the filter form and results different key prefixes, filters- and results-. React uses keys to identify sibling subtrees. Distinct keys avoid collisions, while a changed query remounts the uncontrolled form with fresh default values. I would confirm the old cause from a reproduction before claiming it.

**Why did you avoid a global state library?**

The main shared state belongs to a small route tree. Hooks plus Outlet context keep ownership local. If multiple unrelated views needed coordinated background refetching, I would consider a query cache with explicit invalidation.

> **Remember**
>
> Demo check. Search twice, reset, use Back and confirm that only one form remains and the list matches the URL.

**Read the code**

- [client/src/App.jsx](../client/src/App.jsx)
- [client/src/components/PublicRoute.jsx](../client/src/components/PublicRoute.jsx)
- [client/src/components/ProtectedRoute.jsx](../client/src/components/ProtectedRoute.jsx)
- [client/src/pages/InterviewHistory.jsx](../client/src/pages/InterviewHistory.jsx)


<a id="topic-04"></a>

## 04. Trace a question end to end

Follow a three-question Algorithms session. The API uses DSA for Algorithms and HR for Behavioral.

~~~mermaid
flowchart LR
    A["Choose settings"] --> B["POST /start"] --> C["Local draft"] --> D["POST /answer"]
~~~

### An illustrative start request

~~~http
POST /api/interview/start
{
  "interviewType": "DSA", "experience": "Fresher",
  "difficulty": "Easy", "totalQuestions": 3, "adaptive": true
}
~~~

**Does starting an interview create a database record?**

The controller validates the settings, optionally looks up recent scores and asks Gemini for the first question. It returns a new interviewId, question, length and applicable samples or focus. The client saves a draft. MongoDB gets the interview report during evaluation.

| Action | What the client does next |
| --- | --- |
| FOLLOW_UP | Record the answer. Keep the main number, current level, coding samples and previous code. Ask for clarification once. |
| NEXT_QUESTION | Record the answer, increment the number, take the new difficulty if provided and refresh samples. Keep the language choice. |
| END_INTERVIEW | Mark evaluationPending, preserve the complete conversation and call /evaluate. On success, clear the draft and open the saved report. |

**How many times can the model ask a question?**

For three main questions, the candidate answers between three and six turns. A final follow-up goes directly to evaluation. In a normal live round with no retries, three main questions and no follow-ups use one start, three answer calls and one evaluation.

**What if grading fails after the last answer?**

The draft already contains that final turn and evaluationPending is true. Get feedback sends the transcript again with the same interview ID. The candidate does not have to answer the last question twice.

> **Remember**
>
> Separate the two transcripts. For the next question, retain all prior questions, the last two prior answers and up to 300 characters from each older answer. Final evaluation uses all answers in full.

**Read the code**

- [client/src/pages/Interview.jsx](../client/src/pages/Interview.jsx)
- [client/src/pages/InterviewSession.jsx](../client/src/pages/InterviewSession.jsx)
- [client/src/interviews.js](../client/src/interviews.js)
- [server/controllers/interviewController.js](../server/controllers/interviewController.js)


<a id="topic-05"></a>

## 05. Explain the learning algorithm

There are two decisions. History chooses what to practise. The last answer influences how hard the next question is.

**Is this a machine learning model you trained?**

No. I use Gemini for ratings and question generation. Application code groups saved scores, selects a practice focus and maps a small set of ratings to difficulty levels. I can unit-test these rules without calling Gemini.

### Work through one example

| Skill | Newest | Previous | Older | Average | Change |
| --- | --- | --- | --- | --- | --- |
| Hash maps | 60 | 40 | Untested | 50 | +20 |
| Edge cases | 45 | 55 | 50 | 50 | -10 |
| Communication | 76 | 70 | 64 | 70 | +6 |

- Assume all other measured skills score above 50. Both of the first two rows average 50. Edge cases wins the tie because it has three observations. An untested skill contributes no value.

- Change means newest minus the previous observed value. A rising trend and a low average can coexist. The focus uses the rounded average, then the number of observations.

**What information goes into the focus?**

At start, query up to five newest reports for the user and format. For Technical, also match the role. Combine valid topic scores and four shared dimensions. Only the chosen focus goes into the question prompt from those reports. A new user can start without a focus.

| Rating at Medium | Next main question | Why |
| --- | --- | --- |
| developing | Easy | Move down one level. |
| steady | Medium | Keep the same level. |
| strong | Hard | Move up one level. |

**What happens at the limits?**

Clamp the result to Easy, Medium or Hard. A follow-up keeps the current difficulty. When moving on, Gemini assesses the main answer and any clarification together. The last topic needs no next level.

> **Remember**
>
> Limitation. A single low observation can drive the focus. I would test a minimum evidence threshold against the current rule before changing it.

**Read the code**

- [server/services/adaptiveLearning.js](../server/services/adaptiveLearning.js)
- [server/controllers/interviewController.js](../server/controllers/interviewController.js)
- [server/test/adaptiveLearning.test.js](../server/test/adaptiveLearning.test.js)


<a id="topic-06"></a>

## 06. How Gemini fits into the app

Explain the difference between writing a prompt, constraining its shape and checking its meaning.

**How do you get different types of questions?**

The service selects instructions by format, role, experience and difficulty. Technical uses role guidance, Behavioral asks for concrete examples, Resume uses reviewed text and Algorithms asks for one JSON input and a defined return value.

**What makes a company-specific interview different?**

The server accepts a known preset and inserts its fixed scenario and coaching guidance. For example, TCS can emphasize reconciliation and Infosys can emphasize migration. The same scoring rules apply. Timed rounds instead select a predefined list of problem IDs.

### A generated coding example

~~~text
Problem: Return the sum of the integers in the input array.
"samples": [
  {"inputJson": "[2,3]", "expectedJson": "5"},
  {"inputJson": "[]",    "expectedJson": "0"}
]
~~~

- The strings let one schema carry many JSON types. The API parses them into actual input and expected values. This fragment illustrates the format, not a captured response.

- Each fresh Gemini coding task needs two distinct, non-null inputs of compatible top-level type. Object inputs need the same top-level keys. Size, nesting and number checks bound what reaches the editor.

**Can generated examples still be wrong?**

Yes. A valid JSON object can contain a wrong expected answer. I would check a small case by hand and add a counterexample. Sample results are for practice. They do not directly determine the mock interview score.

**How does the app keep the model on track?**

The system instruction treats quoted answers and resume content as evidence. The service limits valid actions for each turn and rejects an early end, repeated follow-up or invalid next step. Only validated fields enter the report. These checks cannot prove every generated claim.

> **Remember**
>
> The seven presets are TCS, Infosys, Accenture, Cognizant, Amazon, Microsoft and Google. They are unofficial practice themes. General practice adds no company prompt.

**Read the code**

- [server/services/geminiService.js](../server/services/geminiService.js)
- [server/services/companyPractice.js](../server/services/companyPractice.js)
- [server/services/codingSamples.js](../server/services/codingSamples.js)
- [server/test/companyPractice.test.js](../server/test/companyPractice.test.js)


<a id="topic-07"></a>

## 07. When the API is slow or down

A slow first visit, slow generation and slow code execution have different causes. Explain which part is waiting.

**How do you keep the user from waiting indefinitely?**

There are two sequential model attempts with local deadlines. Questions use a shorter budget than full reports. Stop waiting cancels the browser request. The server can also stop question work if it detects a disconnect.

| Operation | First budget | Second budget | Combined budget |
| --- | --- | --- | --- |
| Question or next turn | 6.5 s | 10 s | 16.5 s |
| Full evaluation | 12 s | 18 s | 30 s |

- The budgets cover model attempts. Database work, waking the server, network travel and rendering add time. These are configuration values, not measured response times. The shared Axios timeout is 60 seconds.

**When does the backup model take over?**

The code prefers gemini-3.5-flash-lite and can try gemini-3.1-flash-lite once after a timeout, unavailable model or unusable output. Two nearby primary failures within 45 seconds can put the backup first for 45 seconds. Questions and evaluations track health separately in each process.

**Why not retry every failed request?**

Quota and credential errors should stop the model loop. A 429 may include a Retry-After delay. The Axios interceptor retries only eligible GET requests once for a network failure or 502, 503 or 504. A write needs its own rules to avoid double submission.

### What happens if Algorithms cannot start?

| Situation | Expected behavior |
| --- | --- |
| General DSA, no existing draft, temporary outage | A built-in set can start automatically. A malformed success can take the same path. |
| Company selected, existing draft or 429 | Keep the message and offer the eligible fallback explicitly. A 400 or 401 needs correction. |
| Built-in set selected | Shuffle a local pool, keep the level fixed and skip company context, adaptation and follow-ups. Evaluation still uses the API. |

> **Remember**
>
> Say exactly which source was used. The Algorithms screen labels Gemini and Built-in. A familiar problem such as Two Sum does not identify its source.

**Read the code**

- [server/services/modelPolicy.js](../server/services/modelPolicy.js)
- [server/services/geminiService.js](../server/services/geminiService.js)
- [client/src/config.js](../client/src/config.js)
- [client/src/pages/Interview.jsx](../client/src/pages/Interview.jsx)


<a id="topic-08"></a>

## 08. Make retries return one report

A model can return different feedback each time. Repeating a request should lead back to the same saved result.

**How does a mock interview get scored?**

Gemini reads the full transcript against a format-specific rubric. It returns an overall score plus technical knowledge, problem solving, communication and confidence. Each is an integer from 0 to 100. The overall score is supplied by Gemini, not computed as the mean.

- For Behavioral interviews the technical field represents relevance. Confidence refers to how the written reasoning comes across. There is no facial or vocal confidence detector.

- The API checks the five scores, three strengths, three improvements and feedback text. It drops misaligned answer notes and invalid topic annotations. A topic must belong to that format and cite a main question that was asked.

### The response gets lost after the write

~~~mermaid
flowchart LR
    A["First request"] --> B["Generate report"] --> C["MongoDB insert"] --> D["Reply lost"]
~~~

~~~mermaid
flowchart LR
    A["Retry same ID"] --> B["Lookup by user + ID"] --> C["Saved report"] --> D["No new scoring"]
~~~

**What if both requests arrive together?**

Within one process, pendingReports uses the account and interview ID as a key. Concurrent callers share the same promise. The finally block removes it on success or failure so later attempts can retry.

**What if requests reach two backend instances?**

The in-memory map cannot coordinate instances. Both may spend a generation call. A MongoDB upsert with $setOnInsert preserves the first saved document. A duplicate-key race triggers a lookup scoped to the same owner. One stored result does not guarantee one provider call.

**Can I change an old score by rewriting an answer?**

The report page keeps revisions in local component state. The user can compare or print a revision. A new practice session is needed for a fresh score. Retrying the original ID returns the original saved result while that record exists.

> **Remember**
>
> Why keep the interview ID stable? Without one, the compatibility path generates a new ID. Two independent requests then have no shared identity for deduplication.

**Read the code**

- [server/controllers/interviewController.js](../server/controllers/interviewController.js)
- [server/services/geminiService.js](../server/services/geminiService.js)
- [client/src/pages/InterviewResult.jsx](../client/src/pages/InterviewResult.jsx)
- [server/test/apiReliability.test.js](../server/test/apiReliability.test.js)


<a id="topic-09"></a>

## 09. Voice and resume interviews

Both paths produce editable text. Knowing what leaves the browser is more useful than memorizing library names.

### Voice

~~~mermaid
flowchart LR
    A["Read aloud"] --> B["User starts mic"] --> C["Review transcript"] --> D["Submit text"]
~~~

**Did you build a speech model?**

I used browser speech synthesis for playback and SpeechRecognition or its prefixed equivalent for English dictation. Playback and input are detected separately. The user can edit the transcript or fall back to typing. On an Algorithms question, speech fills the explanation field.

**How do you avoid mixing speech across questions?**

Stop playback before listening, distinguish interim and final text, and ignore late callbacks from an obsolete recognition instance. Changing modes, hiding the tab or leaving the session cancels speech activity. The app sends the reviewed text. The browser’s speech service may itself use a network.

### Resume

~~~mermaid
flowchart LR
    A["PDF or pasted text"] --> B["PDF.js per page"] --> C["OCR if needed"] --> D["Review and send"]
~~~

**Why can a readable PDF still fail text extraction?**

A scan or outlined font can look like text to a human but contain no selectable letters. The app reads each page in order and checks for letters. If needed, it renders that page and uses Tesseract.js for local English optical character recognition. A mixed document only needs OCR on affected pages.

**Where is the resume stored?**

The current web client keeps the PDF local. The user can edit extracted text before sending it for question generation. Resume drafts stay in the tab. Saved interview reports exclude a separate resume field, although the questions and answers can still reveal details.

| Limit or situation | Handling |
| --- | --- |
| PDF size and reviewed text | Up to 5 MB and 20,000 characters. Paste text as an alternative. Review spelling and remove contact details. |
| Older multipart clients | Multer accepts one file in memory and pdf-parse extracts selectable text. The server can reject unreadable or conflicting inputs. |

> **Remember**
>
> Real limitation. A page with some selectable letters and a scanned body can skip OCR. Show the editable preview and explain how a manual re-read option could improve this.

**Read the code**

- [client/src/voice.js](../client/src/voice.js)
- [client/src/useInterviewVoice.js](../client/src/useInterviewVoice.js)
- [client/src/resumeText.js](../client/src/resumeText.js)
- [client/src/resumePdf.js](../client/src/resumePdf.js)
- [server/routes/interviewRoutes.js](../server/routes/interviewRoutes.js)


<a id="topic-10"></a>

## 10. Who can read or change a report?

Authentication identifies an account. Authorization decides whether that account owns a particular record.

~~~mermaid
flowchart LR
    A["Sign in"] --> B["Verify password"] --> C["Set token cookie"] --> D["Check each request"]
~~~

**Walk me through registration and login.**

Signup checks the fields, hashes the password with bcryptjs at cost 10 and creates a MongoDB user. Login looks up the normalized email and compares the password against the stored hash. Both paths issue a signed JWT containing the user ID and email, with a seven-day expiry.

**Why use an HTTP-only cookie?**

The app does not need JavaScript to read the token. The browser attaches it to eligible requests. Axios uses withCredentials and the API allows credentials from CLIENT_URL. Production sets Secure and SameSite=None for the split origins. Development uses Lax.

**What actually protects the API?**

authMiddleware verifies the cookie signature and expiry and sets req.user. ProtectedRoute handles navigation only. Each report lookup and deletion filters by record ID and req.user.id. A missing or non-owned record produces the same unavailable response.

### Explain this query on a whiteboard

~~~text
const filter = { _id: req.params.id, user: req.user.id };
const result = await Interview.deleteOne(filter);
~~~

- The path supplies the requested record. The verified session supplies the owner. The actual controller also checks the ID format and deletedCount. The same owner rule applies to assessments.

**What would you improve before wider deployment?**

Logout clears the browser cookie. It does not centrally revoke an already issued token. I would add explicit protection against cross-site writes, rate limits for login and generation, and a session revocation plan. I would also test cookie behavior in the target browsers.

> **Remember**
>
> Do not confuse roles. A signed token carries claims. A password hash is for comparison. CORS configures cross-origin browser access. None replaces the owner filter in the database query.

**Read the code**

- [server/controllers/authController.js](../server/controllers/authController.js)
- [server/middleware/authMiddleware.js](../server/middleware/authMiddleware.js)
- [server/routes/authRoutes.js](../server/routes/authRoutes.js)
- [server/models/User.js](../server/models/User.js)
- [server/server.js](../server/server.js)


<a id="topic-11"></a>

## 11. MongoDB, search and analytics

The account has two histories. A completed mock interview and a timed attempt have different lifecycles.

| Document | Key fields | Access pattern |
| --- | --- | --- |
| User | fullName, email, password hash | Unique normalized email. Sign up and sign in. |
| Interview | user, settings, conversation, scores, answerNotes, topicScores | One bounded report per saved interview. Read by owner and ID or newest first. |
| Assessment | user, state, deadline, problems, answers, revision, marks, score | Create an active attempt, update one document conditionally, then lock and grade. |

**Why embed the conversation?**

The interface limits a session to ten main questions and at most one follow-up each. A report normally needs the entire transcript, so one document is convenient. The paginated list projects only summary fields. An unbounded chat product would need a different design.

**How does the practice journal avoid several API calls?**

One aggregation matches the account, sorts newest first, then uses $facet. One branch computes count, average, maximum and latest score. Another returns five recent reports. The third projects up to fifty for learning profiles, capped at five per group.

**Why can the dashboard focus differ from interview setup?**

The dashboard samples the latest fifty reports across formats before grouping. Start queries up to five reports for the selected format and technical role directly. A rarely practised role may appear only in the targeted query.

**How does search work and where could it slow down?**

History uses page numbers, ten results per page, escaped case-insensitive search and an optional format filter. A user, createdAt, _id index supports stable ordering. Matching question text and skipping deep pages can still be expensive. Assessments use a startedAt and ID cursor with twenty rows per page.

> **Remember**
>
> SQL would work too. A relational design could split users, attempts, questions and answers. MongoDB fits these bounded read-together documents, while cross-user reporting would benefit from a separate analytics design.

**Read the code**

- [server/models/Interview.js](../server/models/Interview.js)
- [server/models/Assessment.js](../server/models/Assessment.js)
- [server/controllers/interviewController.js](../server/controllers/interviewController.js)
- [server/routes/assessmentRoutes.js](../server/routes/assessmentRoutes.js)


<a id="topic-12"></a>

## 12. Where did my draft go?

A missing draft and a missing saved report call for different investigations. Start by naming the storage location.

| Work in progress | Location | What survives |
| --- | --- | --- |
| Quick written practice | React state in PracticeLayout | Switching between the two public practice pages. Refresh clears it. |
| Public code practice | Tab session storage by problem and language | Reload in the same tab. |
| Mock interview | Session storage by default | Same-tab reload and Pause & exit, if storage is available. |
| Keep on device | Opt-in local storage per account | Closing the tab. One eligible draft in this browser. Resume interviews are excluded. |
| Timed assessment | MongoDB plus temporary tab backup | Last accepted revision across devices. Pending browser edits need recovery in that tab. |
| Completed report | MongoDB | Sign in as the owner and open History, unless deleted. |

**How does draft restoration work?**

readDraft checks the tab copy before a device copy. It verifies the owner, first question and session shape. When keeping a draft on the device, the app avoids replacing a different saved interview. If writing fails, it can fall back to the tab or memory.

**Why exclude resumes from persistent storage?**

A resume can contain private details. The app keeps that draft in the active tab and excludes it from the keep-on-device option. This reduces accidental retention on a shared browser, but users still need to review the text they submit.

**What happens when I sign out in another tab?**

The app uses BroadcastChannel when available to announce account changes. Workspace clears account drafts and temporary assessment backups on sign-out. Storage events can refresh a shared device draft. A tab-private draft takes priority.

> **Remember**
>
> Troubleshoot in order. Check the account, browser profile and tab. Then check whether keeping was enabled, whether the draft was replaced or completed, and whether storage failed. History only contains completed interviews.

**Read the code**

- [client/src/draftStorage.js](../client/src/draftStorage.js)
- [client/src/session.js](../client/src/session.js)
- [client/src/components/ProtectedRoute.jsx](../client/src/components/ProtectedRoute.jsx)
- [client/src/coding/assessmentBackup.js](../client/src/coding/assessmentBackup.js)


<a id="topic-13"></a>

## 13. How the browser runs code

CodeMirror edits the source. A Web Worker moves computation off the UI thread. A runtime executes the selected language.

~~~mermaid
flowchart LR
    A["CodeMirror"] --> B["runCases"] --> C["Worker + runtime"] --> D["Compare results"]
~~~

| Language | Execution model | Limits to explain |
| --- | --- | --- |
| JavaScript | QuickJS compiled to WebAssembly. A new interpreter context per case. | About one second per case and a 16 MB interpreter limit. Synchronous solve only. |
| Python | Monty via WebAssembly in a worker pool. A separate session per case. | A Python subset with a one-second feed budget and 16 MB memory limit. No arbitrary packages. |
| Java | LiveCodes compiler and TeaVM. A fresh worker per run compiles a batch. | Requires WebAssembly GC. A 15-second compile and run timer starts after loading. Static state can persist across cases. |

**Why choose WebAssembly and workers?**

WebAssembly lets the browser run compiled language runtimes. A worker keeps the page usable during computation. Local execution avoids a server compute request per test, at the cost of initial downloads, browser compatibility limits and lower trust in reported results.

**How does solve receive its arguments?**

The editor passes one JSON value. For Two Sum, pass an object such as {"numbers":[2,7,11,15],"target":9}. Return [0,1]. Blank input is rejected in this version. Explicit null is a value. Printing the result is different from returning it.

**How does the editor compare values?**

The client serializes a JSON-compatible return value and compares nested data recursively. Object key order can vary. Array order matters. Without an expected value, custom input displays output without a pass or fail. Logs remain local.

**Does the model see every code run?**

No. Running tests is local. In a live Algorithms interview, submitting packages changed code and an explanation as text. The starter or unchanged follow-up code is omitted. A timed attempt separately saves per-language source and grades the selected language.

> **Remember**
>
> Design limit. Worker separation and runtime budgets protect responsiveness. They cannot prove that a remote user honestly executed a test.

**Read the code**

- [client/src/coding/CodeWorkspace.jsx](../client/src/coding/CodeWorkspace.jsx)
- [client/src/coding/run.js](../client/src/coding/run.js)
- [client/src/coding/solution.js](../client/src/coding/solution.js)
- [client/src/coding/java.js](../client/src/coding/java.js)
- [client/src/coding/python.js](../client/src/coding/python.js)


<a id="topic-14"></a>

## 14. From countdown to score

A timed assessment has three server states. Tell the interviewer which transitions are allowed and who controls each one.

~~~mermaid
flowchart LR
    A["active"] --> B["Submit or expire"] --> C["locked"] --> D["Grade outputs"] --> E["graded"]
~~~

| State | What the server permits and returns |
| --- | --- |
| active | Edit answers and flags. Return visible cases and hidden counts. A partial unique index on user allows one active attempt per account. |
| locked | The source is frozen. Supply hidden inputs to the browser runner. The reference answers for hidden tests stay on the server. |
| graded | Store marks and a rounded score. Return the report and hints. A repeated grade request reads the existing result. |

**How do you prevent a refresh from resetting time?**

The server calculates an absolute deadline at creation. The browser displays remaining time from serverNow and elapsed time. Writes require an active attempt with a future deadline. An expired record is locked on access, so no scheduled task is needed.

**How do you calculate the score?**

A 30-minute round has two tasks, 60 minutes has three and 90 has four. Each task has six equal tests. If the first passes five and the second passes three, the two-task score is round(100 x 8 / 12) = 67. Unanswered problems still count in the denominator.

**Who runs the hidden cases?**

After locking, the browser runs sample and hidden inputs and sends outputs. The server checks their shape, compares them with its answer key using deep strict equality and counts matches. It does not accept a client-supplied percentage.

**Is this suitable for a real hiring exam?**

No. A client controls its own environment and reported outputs. This is self-practice. For a high-stakes version I would send immutable submissions to restricted server-side execution workers with resource limits and keep all hidden cases there.

> **Remember**
>
> If a runtime cannot load, keep the attempt locked and let the user finish grading later. A solution failure and a platform failure deserve different handling.

**Read the code**

- [server/models/Assessment.js](../server/models/Assessment.js)
- [server/routes/assessmentRoutes.js](../server/routes/assessmentRoutes.js)
- [server/services/assessment.js](../server/services/assessment.js)
- [client/src/pages/Assessments.jsx](../client/src/pages/Assessments.jsx)


<a id="topic-15"></a>

## 15. A lost save and two open tabs

This is a strong deep-dive topic because you can show the exact condition that prevents lost updates.

**What is optimistic concurrency control?**

Each attempt has a revision number. A writer includes the revision it read. MongoDB checks that condition and increments the number in the same document update. No long-lived lock is held while someone types.

### Simplified save operation

~~~javascript
filter = { _id, user, state: "active", deadline: { $gt: now }, revision }
update = { $set: { answers }, $inc: { revision: 1 } }
Assessment.findOneAndUpdate(filter, update, { returnDocument: "after" })
~~~

| Step | Tab A | Tab B | Database |
| --- | --- | --- | --- |
| 1 | Reads revision 4 | Reads revision 4 | Version 4 |
| 2 | Saves answer X | Still editing | Version 5, X |
| 3 | Response is lost | Sends Y with 4 | No match. Different data gives 409. |
| 4 | Retries the same PATCH with X and 4 | Keeps Y for comparison | Matching content acknowledges 5. No overwrite. |

**Why can’t two saves just run in parallel?**

Responses can arrive out of order. draftQueue allows one in-flight save, tracks pending and latest snapshots, and acknowledges the older pending one before sending newer edits. A local backup records enough state to compare with the server after reload.

**When does autosave retry?**

An edit schedules a save after about 600 ms. Temporary failures back off from one second up to fifteen seconds, respecting a longer server retry hint. The online event can trigger another save. A conflict needs reconciliation, not a blind replay.

**What if the internet returns after time expires?**

Only the version accepted before the deadline counts. The timeout path fetches the locked state instead of submitting late edits. Unsynced code may be available to copy, but it cannot change the score.

> **Remember**
>
> The exception for identical data is for a retried PATCH while active. A stale conflicting write, an expired attempt and a deleted attempt are three different outcomes.

**Read the code**

- [client/src/coding/assessment.js](../client/src/coding/assessment.js)
- [client/src/coding/assessmentBackup.js](../client/src/coding/assessmentBackup.js)
- [client/src/pages/AssessmentSession.jsx](../client/src/pages/AssessmentSession.jsx)
- [server/routes/assessmentRoutes.js](../server/routes/assessmentRoutes.js)


<a id="topic-16"></a>

## 16. Explain the code you demonstrate

Use a real practice question to connect data structures, code execution and testing in a single answer.

### First repeated number

~~~javascript
function solve(numbers) {
  const seen = new Set();
  for (const n of numbers) {
    if (seen.has(n)) return n;
    seen.add(n);
  }
  return null;
}
~~~

**Why does [7,4,2,4,7] return 4 rather than 7?**

Before each iteration, the set contains exactly the values already visited. The first successful membership check identifies the earliest second occurrence. Four repeats at index 3, before seven repeats at index 4. The scan takes expected O(n) time and O(n) extra space.

**What cases would you test?**

An empty list and a list of unique numbers should return null. [0,0] returns 0, which catches code that treats zero as missing. Negative numbers and several potential repeats check equality and order.

### Timed bank. Be ready to explain any two patterns

| Problem ID | Approach and invariant | Time / space |
| --- | --- | --- |
| ledger | Track the minimum prefix sum, starting at zero. Offset its lowest point. | O(n) / O(1) |
| records | Scan right to left with a set, then reverse the kept IDs. | O(n) / O(n) |
| rooms | Sort events. Process ends before starts on a tie. Track peak overlap. | O(n log n) / O(n) |
| outage | Shrink the window until it contains at most one success. | O(n) / O(1) |
| dispatch | Try each two-day split using running sums. Minimize the larger side. | O(n) / O(1) |
| edits | Use a stack. A delete removes one letter if possible. | O(n) / O(n) |
| query | Track last positions. Move the left boundary only forward. | O(n) / O(1)* |
| batches | Count equal prefix sums with a frequency map seeded with zero. | O(n) / O(n) |
| queue | Pop unresolved indices when a strictly higher count arrives. | O(n) / O(n) |
| route | Use a rolling row of minimum costs from above or left. | O(r x c) / O(c) |

> **Remember**
>
> These are candidate solutions. Map and set times assume average constant-time lookup. The starred space bound assumes the stated fixed lowercase alphabet. The grid has r rows and c columns.

**Read the code**

- [client/src/coding/problems.js](../client/src/coding/problems.js)
- [server/services/assessmentBank.js](../server/services/assessmentBank.js)
- [server/test/assessment.test.js](../server/test/assessment.test.js)


<a id="topic-17"></a>

## 17. Know the routes you use

All paths include the /api prefix below. The browser’s shared Axios instance already adds it.

### Authentication and interview routes

| Method and path | Purpose and important fields |
| --- | --- |
| POST /api/auth/signup | fullName, email, password. Creates an account and sends the token cookie. |
| POST /api/auth/login | email, password. Returns a public user object and cookie. |
| GET /api/auth/profile | Returns verified token claims. Used for account checks. |
| POST /api/auth/logout | Clears the cookie. Local draft cleanup happens in the client. |
| POST /api/interview/start | Settings and optional resumeText. Returns the first question, interviewId and optional samples or focus. |
| POST /api/interview/answer | currentQuestion, answer, questionNumber, followUp, settings and conversation. Returns an action and optional nextQuestion. |
| POST /api/interview/evaluate | Full conversation, stable interviewId and settings. Returns the stored or newly generated result. |
| GET /api/interview/history | Use page=1, format=DSA and optional q. The legacy path without page returns full records. |
| GET /api/interview/history/:id | Read an owned report. DELETE at the same path permanently removes that report. |
| GET /api/interview/dashboard | Summary analytics, five recent entries and learning profiles. |

### Timed assessment routes

| Method and path | Action |
| --- | --- |
| POST /api/assessments | Send company and minutes. Create with 201 or return the existing active attempt with 200. |
| GET /api/assessments | Read summaries. Pass the previous next token as before for older records. |
| GET /api/assessments/:id | Read the current state. DELETE removes that owned attempt, including active attempts. |
| PATCH /api/assessments/:id | Send answers and revision. A normal save returns the new revision. |
| POST /api/assessments/:id/submit | Save final answers and lock before the deadline. |
| POST /api/assessments/:id/grade | Send outputs for the locked attempt. Receive marks and score. |

> **Remember**
>
> GET / checks the API process. GET /api/interview/test checks routing. Neither proves that a live Gemini call will work. The interview and assessment features above require the signed-in owner.

**Read the code**

- [server/server.js](../server/server.js)
- [server/routes/authRoutes.js](../server/routes/authRoutes.js)
- [server/routes/interviewRoutes.js](../server/routes/interviewRoutes.js)
- [server/routes/assessmentRoutes.js](../server/routes/assessmentRoutes.js)


<a id="topic-18"></a>

## 18. Run and debug the project

Use two terminals from the repository root. The app has separate packages in client and server.

### Local setup

~~~bash
# Terminal 1. Configure server/.env before starting the API.
npm --prefix server ci
npm --prefix server start
# Terminal 2
npm --prefix client ci
npm --prefix client run dev
~~~

- The README recommends Node.js 22.18 or newer. Set PORT=5000, CLIENT_URL=http://localhost:5173 and private values for MONGO_URL, JWT_SECRET and GEMINI_API_KEY in server/.env. Use a development database. Keep secrets out of client code and Git.

**How do Vercel, Render and Atlas connect?**

Vercel serves the client build. Its VITE_API_URL points to the Render origin without /api. Render runs the Express app with NODE_ENV=production, CLIENT_URL set to the exact frontend origin and the database connection string for Atlas. The API connects before it listens.

**Why does a refreshed /history link still work?**

Vercel rewrites client paths to index.html. React Router then selects the page. The browser checks the profile before fetching the report from the separate API origin. An unavailable report can still return an API 404.

### Start with the failed request in the Network panel

| Observation | Check first |
| --- | --- |
| 400 or 413 | Input shape, required role, text or file limits. Interview and assessment JSON bodies have a 1 MB limit. |
| 401 after login | Profile call, credentials, cookie acceptance, production flags and exact origin. |
| 404 or 409 | Missing record or owner mismatch. For 409, inspect state and revision before retrying. |
| 429 | Provider quota and retry hint. Explain the optional local practice path. |
| 500 or 503 | Server logs, DB connectivity, generation timeouts and response validation. A 500 alone cannot identify a provider failure. |

> **Remember**
>
> Deployment check. Compare the deployed commit with the expected commit on both services. Verify the API root, then login, start and save a short test round and reopen it from History. A successful build alone is insufficient.

**Read the code**

- [README.md](../README.md)
- [client/vercel.json](../client/vercel.json)
- [client/src/config.js](../client/src/config.js)
- [server/config/db.js](../server/config/db.js)
- [server/server.js](../server/server.js)


<a id="topic-19"></a>

## 19. What the tests actually prove

At revision 985308a, a local run of node --test passed 49 client tests and 52 server tests. These counts describe checks, not percentage coverage.

~~~bash
npm --prefix client test
npm --prefix server test
npm --prefix client run lint
npm --prefix client run build
~~~

### How to discuss the evidence

| Test area | Representative check | Why it matters |
| --- | --- | --- |
| Adaptive learning | Select a weak topic using valid scores only. Keep levels in bounds. | An untested skill must not become an automatic weakness. |
| Model reliability | Simulate timeout, disconnect and simultaneous evaluation retries. | Limit calls and avoid saving a partial or duplicate report. |
| Assessment bank | Independent reference solutions check the expected results for all 60 cases. | Catches fixture errors that a self-comparison would miss. |
| Autosave | Delay a response, type again and recover a pending snapshot after reload. | Preserves later edits without replaying them out of order. |
| Input modes | Simulate mixed PDFs, canceled reads, denied microphones and late speech results. | The user should be able to recover by typing. |

**What remains unverified by these tests?**

Mocked model and database behavior cannot establish real provider availability, production index creation or voice support across devices. Passing tests do not show user improvement. Lint and build are separate checks from the two test counts.

**How would you test two tabs with real persistence?**

In a test database, open one attempt twice. Save X in A, then save Y from B using the old revision. Expect a conflict, confirm X remains and check that B can recover Y. Repeat an identical lost-response PATCH to confirm it acknowledges the current revision.

**Which integration test would you add first?**

Use a test account to start a session, close the connection after the report is written and retry with the same ID. Check that one owned report appears. A second account should be unable to read or delete it.

> **Remember**
>
> For a demo, say “101 automated checks passed locally on this revision.” Avoid describing them as 101 user journeys or a production load test.

**Read the code**

- [server/test/apiReliability.test.js](../server/test/apiReliability.test.js)
- [server/test/assessment.test.js](../server/test/assessment.test.js)
- [client/test/assessmentBackup.test.js](../client/test/assessmentBackup.test.js)
- [client/test/voice.test.mjs](../client/test/voice.test.mjs)
- [client/test/resumeText.test.mjs](../client/test/resumeText.test.mjs)


<a id="topic-20"></a>

## 20. What changes at higher traffic?

Start with a specific bottleneck, choose a measurement and propose a change. These are design options for future work.

**What happens if 1,000 users arrive together?**

I cannot infer capacity from the code. I would separate login, generation, evaluation, history and assessment writes. Then I would measure throughput, p50 and p95 latency, errors, model quotas, database time and queue depth for each operation.

### Estimate demand before promising a number

> Suppose 100 users each submit one answer per minute. That averages 100 / 60, or 1.67 requests per second. If each request spends six seconds waiting on a provider, about ten requests may be in flight on average. Bursts and retries can raise the peak. These are illustrative inputs.

**Where would you start scaling?**

Protect expensive model routes with account limits, bounded concurrency and quota-aware handling. Keep interactive questions short. If reports are slow, use a durable queue keyed by account and interview ID, return a job ID and let the client check status.

**How would you handle more than one API instance?**

Keep ownership and final report uniqueness in the database. Replace process-local coordination with a shared job record or queue when duplicate model cost justifies it. Give jobs retry limits and recovery for abandoned work. Do not promise exactly-once external calls.

**What would you optimize in MongoDB?**

Measure queries with explain before adding indexes. For large histories, consider cursor pagination and a search index for question text. Measure the cost of the dashboard aggregation and consider maintaining per-account summaries as volume grows.

**How would you measure whether adaptive practice helps?**

Use comparable unseen tasks at a fixed level, with and without adaptive selection. Compare changes in a target skill against a baseline and track completion. A higher score on easier generated questions alone is weak evidence.

> **Remember**
>
> Three different metrics. Latency measures waiting, test pass rate measures behavior on selected inputs, and learning needs a fair comparison over time. Keep these claims separate.

**Read the code**

- [server/services/modelPolicy.js](../server/services/modelPolicy.js)
- [server/controllers/interviewController.js](../server/controllers/interviewController.js)
- [server/models/Interview.js](../server/models/Interview.js)
- [server/models/Assessment.js](../server/models/Assessment.js)


<a id="topic-21"></a>

## 21. Discuss real engineering decisions

Choose a story you can reproduce. Say what you observed, what you changed and what evidence supports the result.

### Story 1. A PDF that looks readable

- Situation. A resume appeared normal but extraction returned too little text to start a session. An HTTP 400 identified rejected input without proving why the PDF was unreadable.

- Action. Check extracted letters page by page. Run local recognition on pages without letters and let the candidate correct the result or paste text.

- Result to demonstrate. A mixed document preserves selectable text and runs recognition only where needed. The resumeText tests also cover cancellation. Avoid claiming every scan now works.

### Story 2. A save that might already have succeeded

- Situation. Reconnecting after editing an assessment creates uncertainty. The server may have saved the previous snapshot while the response disappeared.

- Action. Preserve the pending snapshot separately from later typing. Retry it with its original revision. Acknowledge identical content, reject a different stale update and keep a copy available for review.

- Result to demonstrate. Walk through the revision 4 to 5 example. Show the queue and conditional update. Do not claim a percentage reduction in lost work without measurements.

**What was your contribution and how did you use AI?**

Describe only the features you implemented or checked. For example, “I used AI assistance while developing InterviewIQ. I can explain the decisions behind it. Let me show how the client handles an uncertain save and how the server verifies it.” Then open the relevant code and walk through it.

**What would you change if you started again?**

I would define the interview and assessment states early, specify the request and error contracts, and write failure-case tests alongside each state transition. That would make it easier to handle slow networks, repeated clicks and later feature additions.

**What should you say if you do not know an answer?**

State what the code guarantees and what you would measure. For example, “I know the first model attempt has a 6.5-second budget. I have not measured production p95. I would time the route and provider separately before attributing the delay.”

> **Remember**
>
> Commit trail. 4e987f3 covers assessment recovery and resume PDF work. 0cf0ae7 covers generation resilience. 96dd4f7 introduces timed assessments. Use the diff to check your recollection.

**Read the code**

- [client/src/resumeText.js](../client/src/resumeText.js)
- [client/src/coding/assessment.js](../client/src/coding/assessment.js)
- [server/routes/assessmentRoutes.js](../server/routes/assessmentRoutes.js)
- [server/test/apiReliability.test.js](../server/test/apiReliability.test.js)


<a id="topic-22"></a>

## 22. A three-minute project demo

Use a prepared demo account and fictional data. Keep a saved report available in case a live model call stalls.

| When | What to show | What to say |
| --- | --- | --- |
| 0:00 to 0:25 | Open /coding. Show First repeated number. | “This public practice path runs locally. One function takes one JSON input and returns a value.” |
| 0:25 to 0:55 | Run [7,4,2,4,7], then []. | “Four repeats first. The empty case returns null. Test runs use a worker and no Gemini request.” |
| 0:55 to 1:30 | Open New interview. Pick Algorithms, Easy, three questions and Adaptive. | “The server selects a focus from recent reports. The visible label tells us whether this is Gemini or built-in practice.” |
| 1:30 to 2:00 | Open a completed demo report and its question notes. | “Interview feedback uses the whole transcript. Topic evidence can guide the next session.” |
| 2:00 to 2:35 | Open a prepared timed attempt or report. | “The server owns the deadline and revision. The browser executes code and the server compares the outputs.” |
| 2:35 to 3:00 | Show the update condition in assessmentRoutes.js. | “An outdated tab cannot silently replace newer answers. Here is the exact check.” |

**What do you do if the API is unavailable during the demo?**

Use a preloaded coding problem, explain the local runner and show the saved documentation or a prepared sanitized screenshot. State that live feedback requires connectivity. Do not describe a built-in question as live generation.

**Which file would you open if the interviewer asks for your best implementation?**

Open server/routes/assessmentRoutes.js at write. Explain owner, active state, deadline and revision. Then show draftQueue in client/src/coding/assessment.js to demonstrate how the client handles uncertain saves.

### Before you share a screen

- Close personal accounts and environment files. Warm up the language runtime you plan to demonstrate. Never delete a real attempt to show how deletion works.

- Run through once with the microphone disabled. Make sure the text path and a local coding example are enough for the demo.

**Read the code**

- [client/src/pages/Coding.jsx](../client/src/pages/Coding.jsx)
- [client/src/pages/Interview.jsx](../client/src/pages/Interview.jsx)
- [client/src/pages/Assessments.jsx](../client/src/pages/Assessments.jsx)
- [server/routes/assessmentRoutes.js](../server/routes/assessmentRoutes.js)


<a id="topic-23"></a>

## 23. Ten questions before you walk in

Cover the answers. Speak for 20 seconds on each question and give one concrete example from the code.

**Why use React with Express?**

React manages changing session and editor state. Express verifies identity, validates requests and coordinates MongoDB and Gemini. A browser never needs the Gemini API key.

**Where is the interview saved before evaluation?**

The active mock interview is a browser draft. The ID is created before the interview record exists. Timed attempts have a separate server record from the start.

**How is a weak topic selected?**

Average measured scores from up to five matching reports. Ignore missing scores. Pick the lowest rounded average, then prefer more evidence on ties.

**What prevents endless follow-ups?**

The server restricts valid model actions by main question number and follow-up status. A follow-up cannot trigger a second follow-up. The last one goes straight to evaluation.

**Can all languages run arbitrary libraries?**

No. QuickJS, Monty and TeaVM have different limits. The supported interface is a synchronous solve function that consumes one JSON value and returns a compatible value.

**What is the difference between a mock score and a timed score?**

Gemini assesses the transcript with a rubric. Timed assessment scores use the rounded percentage of tests passed against the answer key.

**What happens if two tabs edit the same assessment?**

An atomic update requires the expected revision. A conflicting stale save receives 409. An identical retried PATCH can acknowledge the saved version.

**What data leaves the browser?**

Reviewed interview text and submitted code reach the API. Gemini sees interview context. Assessment drafts and reports reach the database. Browser speech services may process audio externally.

**What makes the project more than a model API call?**

The app owns session transitions, coding runtimes, structured validation, score history, recovery, deadlines and deterministic assessment comparison. Show one of those paths in code.

**What is the biggest trust limitation?**

The server compares assessment outputs but the browser produces them. That is a deliberate practice trade-off. A proctored system would require a different execution architecture.

> **Remember**
>
> Ready check. Draw the architecture in 60 seconds, solve one problem aloud, explain a lost save without notes and identify one claim you would need data to prove.

**Read the code**

- [README.md](../README.md)
- [server/services/adaptiveLearning.js](../server/services/adaptiveLearning.js)
- [server/services/assessment.js](../server/services/assessment.js)
- [server/controllers/interviewController.js](../server/controllers/interviewController.js)
