# 🤖 Full-Stack AI Assistant

A complete, production-grade AI Assistant architecture integrating **Large Language Models (LLMs)**, **Retrieval-Augmented Generation (RAG)**, and **Autonomous ReAct Agents** with a **FastAPI backend**, **SQLAlchemy database**, and a modern **Streamlit frontend**.

---

## 📁 Project Architecture

```
ai-assistant/
│
├── backend/
│   ├── main.py          # FastAPI application & server lifecycle
│   ├── config.py        # Centralized Pydantic configuration & paths
│   └── api/
│       ├── __init__.py
│       └── routes.py    # REST endpoints (Chat, Sessions, Documents, Agent)
│
├── ai_engine/
│   ├── __init__.py
│   ├── llm.py           # Unified client for Gemini, OpenAI & smart offline fallback
│   ├── embeddings.py    # Text embedding engine (TF-IDF, Gemini, OpenAI)
│   ├── rag.py           # Document chunking, vector indexing & semantic search
│   └── agents.py        # Autonomous ReAct agent with tool execution loops
│
├── database/
│   ├── __init__.py
│   ├── connection.py    # SQLAlchemy engine, session maker & DB initialization
│   └── models.py        # Models: ChatSession, ChatMessage, DocumentRecord
│
├── frontend/
│   └── app.py           # Interactive Streamlit UI with multi-mode chat & file uploads
│
├── documents/           # Directory for uploaded and indexed reference documents
│   └── sample_ai_handbook.md
│
├── .env.example         # Environment template for API keys & settings
├── requirements.txt     # Python dependencies
└── README.md            # Comprehensive documentation
```

---

## ✨ Features

- **🎯 Three Operating Modes**:
  1. **Direct Chat**: Multi-turn conversational chat with session memory and context history.
  2. **Document RAG**: Query internal documents (PDF, TXT, MD) with semantic chunking and source citations.
  3. **Autonomous Agent**: ReAct (Reasoning + Acting) loop equipped with tools:
     - `search_documents`: Retrieves information from knowledge base.
     - `calculator`: Safely evaluates math expressions.
     - `get_current_time`: Inspects current date, time, and timezone.
     - `knowledge_status`: Checks indexed document count and storage status.
- **🔌 Multi-Provider LLM Engine**: Seamlessly switch between **Google Gemini**, **OpenAI**, or a **smart local offline fallback** when running without API keys.
- **⚡ Zero-Lock-In RAG Pipeline**: Built-in TF-IDF vectorizer + cosine similarity that works offline without heavy weights or paid API keys, with optional Gemini/OpenAI embedding upgrades.
- **💾 Full Persistence**: Chat history, sessions, reasoning steps, and document metadata are stored in SQLite via SQLAlchemy.
- **🎨 Sleek Streamlit UI**: Custom styles, reasoning trace expanders, citation inspection, session management, and drag-and-drop document upload.

---

## 🚀 Getting Started

### 1. Prerequisites
Ensure you have Python 3.10+ installed:
```bash
python --version
```

### 2. Installation
Navigate into the `ai-assistant` folder and install dependencies:
```bash
cd ai-assistant
pip install -r requirements.txt
```

### 3. Environment Configuration (Optional)
Copy `.env.example` to `.env` and set your API keys if you wish to use live cloud LLMs:
```bash
cp .env.example .env
```
*(If no keys are provided, the system automatically runs with a built-in intelligent fallback mode so you can test RAG, agents, and UI without any errors!)*

---

## 🏃 Running the Application

### Step 1: Start the FastAPI Backend
From the `ai-assistant` directory, launch the backend:
```bash
python backend/main.py
```
*Alternatively using uvicorn:*
```bash
uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
```
- **Backend API URL**: `http://localhost:8000`
- **Interactive Swagger Docs**: `http://localhost:8000/docs`

### Step 2: Start the Next.js Frontend
In a new terminal window:
```bash
cd frontend
pnpm install
pnpm dev
```
Open your browser to [http://localhost:3000](http://localhost:3000) to start interacting!

---

## 📡 API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health status, active LLM backend, indexed chunks |
| `POST` | `/api/chat` | Send a message in `direct`, `rag`, or `agent` mode |
| `GET` | `/api/sessions` | List all historical chat sessions |
| `POST` | `/api/sessions` | Create a new chat session |
| `GET` | `/api/sessions/{id}` | Retrieve messages and reasoning steps for a session |
| `DELETE` | `/api/sessions/{id}` | Delete a chat session and its messages |
| `POST` | `/api/documents/upload` | Upload and immediately index a document (PDF, TXT, MD) |
| `GET` | `/api/documents` | List all indexed files and chunk statistics |
| `POST` | `/api/documents/reindex` | Force re-indexing of all documents in the `documents/` directory |
| `POST` | `/api/agent/run` | Execute autonomous agent on a specific goal |

---

## 🧪 Testing the RAG and Agent System

1. **Test RAG**:
   - Select **Document RAG** mode in the frontend.
   - Ask: *"What are the main components of the AI Assistant backend?"*
   - Notice the retrieved chunk citations from `documents/sample_ai_handbook.md`.

2. **Test Autonomous Agent**:
   - Select **Autonomous Agent** mode.
   - Ask: *"What is 250 multiplied by 18, and what documents are currently indexed?"*
   - Expand the **Agent Reasoning & Tool Execution Trace** accordion to view the step-by-step tool calls and observations!

