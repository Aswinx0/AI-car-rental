# AI Powered Car Rental Fullstack

A full-stack car rental platform with location-based discovery, real-time booking with double-booking prevention, and an **AI agent** that answers company questions from your documents, recommends cars from live data, and books a car for the customer after they approve it.

## ✨ Features

- 🔍 **Location-based car discovery** with search by pickup location and dates
- 📅 **Real-time booking** with server-side double-booking prevention
- 🔐 **JWT authentication** with protected routes and an owner role
- 🖼️ **ImageKit CDN** for car images (~40% faster asset loading)
- 📊 **Owner dashboard** to manage the fleet and confirm or cancel bookings
- 🤖 **AI booking agent** (LangGraph + RAG):
  - answers company questions (policies, cancellation, about us) from an indexed PDF
  - searches cars live in MongoDB by location, price, seats and dates
  - books a car **only after the user approves** a Confirm / Cancel card

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite, Context API, Tailwind CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas, Mongoose |
| Auth | JWT (JSON Web Tokens) |
| AI orchestration | LangChain, LangGraph (custom `StateGraph`) |
| LLM | Groq-hosted model (default `openai/gpt-oss-120b`, set with `GROQ_MODEL`) |
| Embeddings | Cohere `embed-english-v3.0` |
| Vector store | FAISS (`faiss-node`) |
| Media | ImageKit CDN |
| Deployment | Vercel (frontend), Render (backend) |

## 🧠 How the AI agent works

The chatbot is a LangGraph state graph, not a fixed chain. The LLM chooses what to do, and **code decides when a booking may be written**.

```mermaid
flowchart TD
  U["User message"] --> R["Express route + JWT check"]
  R --> A["agent node (LLM decides)"]
  A -->|"tool call"| T["tools node"]
  T --> A
  A -->|"booking request"| C["confirm node (interrupt)"]
  C -->|"user approves"| B["bookingService writes booking"]
  B --> A
  A -->|"plain answer"| E["Response to the chat widget"]
```

**Tools**

| Tool | What it does | Data source |
|---|---|---|
| `search_cars` | Filters cars by location, max price, seats and dates | MongoDB (live) |
| `search_company_docs` | Retrieves the most relevant chunks of the company PDF | FAISS + Cohere embeddings |
| `request_booking` | Asks for a booking; the graph pauses for approval | `bookingService` |

**Why car data is not in the vector store:** price, seats and availability are exact, changing values, so they are queried directly from MongoDB. The vector store holds only static documents.

**Booking safety**

- The LLM can only *request* a booking. The `confirm` node pauses the graph with `interrupt()`, and the booking is written only after the user clicks Confirm.
- The user id comes from the verified JWT, never from the model or the request body.
- The price is calculated by server code, and availability is re-checked before the write.
- Conversation memory is kept per user (`thread_id` = user id).

### RAG pipeline

**Offline (`node ingest.js`):** PDF → `PDFLoader` → `RecursiveCharacterTextSplitter` (800 characters, 100 overlap) → Cohere embeddings → FAISS index saved to `server/vectorstore-docs/`.

**At question time:** question → Cohere embedding → FAISS similarity search → matching chunk text → LLM writes the answer from those chunks.

## 📁 Project Structure

```
.
├── client/                      # React app (Vite)
│   └── src/
│       ├── components/          # Navbar, CarCard, Chatbot, ...
│       ├── context/AppContext.jsx   # auth state and axios setup
│       └── pages/
└── server/                      # Express API
    ├── controllers/
    ├── middleware/              # auth (JWT), multer
    ├── models/                  # User, Car, Booking
    ├── routes/                  # user, owner, bookings, chatbot
    ├── services/bookingService.js   # quote and book logic shared by the API and the agent
    ├── agent.js                 # tool definitions
    ├── graph.js                 # LangGraph state graph
    ├── ingest.js                # builds the FAISS index from docs/
    ├── docs/                    # company PDF
    ├── vectorstore-docs/        # generated FAISS index
    └── server.js
```

## 🚀 Getting Started

### Prerequisites

- Node.js 20 or later
- A MongoDB Atlas cluster
- API keys for Cohere, Groq and ImageKit

### 1. Clone and install

```bash
git clone https://github.com/Aswinx0/AI-car-rental.git
cd AI-car-rental

cd server && npm install
cd ../client && npm install
```

### 2. Environment variables

Create `server/.env`:

```env
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=a_long_random_string
COHERE_API_KEY=your_cohere_key
GROQ_API_KEY=your_groq_key
GROQ_MODEL=openai/gpt-oss-120b
IMAGEKIT_PUBLIC_KEY=your_imagekit_public_key
IMAGEKIT_PRIVATE_KEY=your_imagekit_private_key
IMAGEKIT_URL_ENDPOINT=https://ik.imagekit.io/your_id
```

Create `client/.env`:

```env
VITE_BASE_URL=http://localhost:3000
VITE_CURRENCY=₹
```

Generate a strong JWT secret with:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

> **Never commit `.env` files.** Both are listed in `.gitignore`. If a key is ever exposed, rotate it immediately.

### 3. Build the document index

Put your company PDF at `server/docs/company.pdf`, then:

```bash
cd server
node ingest.js
```

Rerun this whenever the PDF changes, and restart the server afterwards.

### 4. Run the app

```bash
# terminal 1: backend (http://localhost:3000)
cd server
npm run server

# terminal 2: frontend (http://localhost:5173)
cd client
npm run dev
```

## 🔌 API Overview

| Prefix | Purpose |
|---|---|
| `POST /api/user/register`, `POST /api/user/login` | Create an account and sign in |
| `GET /api/user/data` | Current user (requires JWT) |
| `GET /api/user/cars` | List available cars |
| `/api/owner/*` | Owner actions: add and manage cars, dashboard data |
| `/api/bookings/*` | Check availability, create a booking, list bookings, change booking status |
| `POST /api/chatbot/ask` | Send a message to the agent (requires JWT) |
| `POST /api/chatbot/confirm` | Approve or cancel a booking the agent proposed (requires JWT) |

Protected routes expect the header `Authorization: Bearer <token>`.

## ☁️ Deployment

- **Backend (Render):** root directory `server`, build command `npm install`, start command `node server.js`. Add every variable from `server/.env` in the service's Environment tab, and commit `server/vectorstore-docs/` so the index is available.
- **Frontend (Vercel):** set `VITE_BASE_URL` to the Render service URL.
- **Database (MongoDB Atlas):** allow the backend's IP in Network Access.

Render's free tier sleeps after inactivity, so the first request can take a while-.

## 🗺️ Roadmap

- [ ] Reranking (Cohere Rerank) on top of FAISS retrieval
- [ ] LangSmith tracing and an evaluation set for retrieval and tool choice
- [ ] Atlas Vector Search with metadata filters and MMR for many documents
- [ ] Persistent LangGraph checkpointer (conversation state currently lives in memory)
- [ ] Atomic booking writes to remove the check-then-write race
- [ ] HttpOnly cookies and refresh tokens instead of localStorage
- [ ] Rate limiting on the chatbot endpoint

## 👤 Author

Built by [Aswin](https://github.com/Aswinx0).

- live preview- https://ai-car-rental-nine.vercel.app/
