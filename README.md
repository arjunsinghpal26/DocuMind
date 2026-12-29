# DocuMind

Ask questions about your PDFs and see the exact lines each answer came from. Built with React, LangChain, Ollama and Supabase pgvector.

![A search result with its source highlighted in the PDF](docs/screenshot.png)

| Dashboard | Documents |
|---|---|
| ![Dashboard](docs/dashboard.png) | ![Documents](docs/documents.png) |

## Pages

| Page | What it does |
|---|---|
| Dashboard | Ask from anywhere, totals, recent work, live processing activity |
| Documents | Upload, search, filter and sort PDFs. Choose which ones answers use |
| AI Chat | Streaming answers, citations, retrieved passages, and a panel that shows each RAG step |
| History | Search past conversations by words, period or document |
| Settings | Ollama or Gemini, connection test, search model details |

## Tech stack

| Part | Technology |
|---|---|
| Frontend | React, JavaScript, Tailwind CSS, Vite |
| RAG | LangChain.js: text splitter, prompts, chains, custom vector store and retriever, structured output |
| Models | Ollama (local) or Gemini (cloud) |
| Embeddings | `all-MiniLM-L6-v2`, in a Web Worker |
| Vector database | Supabase Postgres with pgvector |
| PDF | PDF.js |
| Tests | Vitest, with a real Postgres running inside Node |

There is no custom backend. The browser talks to Supabase directly, and row level security keeps each visitor's passages private from other visitors.

## Set it up

You need Node.js 22 or newer.

### 1. Database

1. Create a project at https://supabase.com
2. Open the SQL Editor, paste all of `supabase/schema.sql` and press Run.
3. In Authentication, open Sign In / Providers and turn on **anonymous sign-ins**. Visitors then get a private account with no sign-up form.
4. Copy `.env.example` to `.env`. Fill in the project URL and the **publishable** key. Never use the secret key.

### 2. Ollama

1. Install it from https://ollama.com
2. Run `ollama pull llama3.2:3b`

### 3. App

```bash
npm install
npm run dev
```

Open Settings, choose Ollama, press **Test connection**, pick a model, then save. The first PDF downloads a 23 MB search model, once.

## How it works

```
PDF -> text -> LangChain splitter -> embeddings -> Supabase pgvector
                                                        |
Question -> rewrite chain -> embedding -> hybrid search -+-> relevance check -> answer chain -> citations
```

| Step | File |
|---|---|
| Read the PDF, remove repeated footers | `src/lib/pdfText.js` |
| Split with `RecursiveCharacterTextSplitter` | `src/lib/chunk.js` |
| LangChain `Embeddings` class | `src/lib/embeddings.js` |
| LangChain `VectorStore` and `BaseRetriever` | `src/lib/vectorStore.js` |
| Table, security rules, hybrid search in SQL | `supabase/schema.sql` |
| `ChatPromptTemplate` prompts | `src/lib/prompts.js` |
| `ChatOllama` and `ChatGoogleGenerativeAI` | `src/lib/models.js` |
| The full pipeline | `src/lib/rag.js` |
| Pages and shared parts of the interface | `src/pages/`, `src/components/` |
| Colours and design tokens | `src/index.css` |

Why a custom vector store? LangChain's ready-made Supabase store is in `@langchain/community`, which is now marked as deprecated on npm. Writing our own also lets one SQL function do hybrid search.

## Retrieval results

`npm run eval` tests 24 questions on the sample handbook.

| Measure | Result |
|---|---|
| Answer text in the first passage | 17 / 19 |
| Answer text in the top 6 passages | 18 / 19 |
| Off-topic questions stopped before the AI | 4 / 5 |

The one miss is "Can I use ChatGPT at work?": the handbook says "AI tools", and the search model does not connect the two. A stronger embedding model or a reranker is the next thing to try.

This is a small test: one 6-page PDF, and the settings were tuned on the same questions. It measures search, not the wording of the answers. Add your own PDFs and questions for a stronger claim.

## Deploy on Vercel

1. Push this folder to a new GitHub repository. `.env` is ignored, so it is not uploaded.
2. On https://vercel.com choose Add New, Project, and import the repository.
3. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` as environment variables.
4. Press Deploy.

Visitors paste their own Gemini key, or use Ollama on their own computer. For Ollama on the live site, they must set `OLLAMA_ORIGINS=https://your-site.vercel.app`, restart Ollama, and allow local network access if the browser asks.

Do not turn on CAPTCHA in Supabase yet: the app does not support it, so visitors could not sign in. Before you share the link widely, add that support, because bots can create anonymous accounts.

## Limits

- Scanned PDFs need OCR first.
- Search works best with English.
- PDF files and conversations stay in one browser. Clearing its data also loses access to the saved passages.
- The text of each PDF is stored in your Supabase project, where you, as its owner, can read it.

## Next: FastAPI backend

| Phase | Build in Python | Change in React |
|---|---|---|
| 1. Hide the AI key | `POST /chat`, streams text, with rate limiting | `src/lib/rag.js` |
| 2. Process PDFs on the server | `POST /documents` with Python LangChain, same Supabase table | `useDocuments.js` |
| 3. Better ranking | Rerank the top 20 with a cross-encoder | None |

## Tests

`npm test` runs `schema.sql` on a real Postgres and checks search, privacy rules, splitting and citations.
