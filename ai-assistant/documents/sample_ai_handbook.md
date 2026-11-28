# Enterprise AI Assistant Handbook & Architecture Guide

## Overview
The Enterprise AI Assistant is a modular, production-ready platform designed to combine Large Language Models (LLMs), Retrieval-Augmented Generation (RAG), and Autonomous Multi-Step Reasoning Agents.

## Architecture Components

### 1. Backend Service (`backend/`)
- **FastAPI Core**: High-performance asynchronous API server handling chat completions, session lifecycle, document ingestion, and agent orchestration.
- **Config & Settings (`config.py`)**: Centralized Pydantic configuration supporting environment variable overrides, paths, model provider credentials, and token settings.
- **REST API Routes (`api/routes.py`)**: Endpoints for conversational chat (`/api/chat`), session retrieval (`/api/sessions`), document uploading (`/api/documents/upload`), and agent task execution (`/api/agent/run`).

### 2. AI Engine (`ai_engine/`)
- **Unified LLM Interface (`llm.py`)**: Seamless abstraction across Google Gemini (e.g. Gemini 1.5 Flash/Pro), OpenAI (GPT-4o), and local offline fallback modes.
- **Vector Embeddings (`embeddings.py`)**: Built-in zero-dependency TF-IDF text vectorizer with cosine similarity, alongside pluggable API providers for dense semantic vectors.
- **RAG Pipeline (`rag.py`)**: Automated chunking, index persistence, metadata tracking, and similarity search for grounding answers with verified source citations.
- **Autonomous Agents (`agents.py`)**: ReAct (Reasoning + Acting) decision cycle equipped with tool use:
  - `search_documents`: Deep search into internal corporate documents.
  - `calculator`: Precise arithmetic and algebraic evaluation.
  - `get_current_time`: System datetime inspection.
  - `knowledge_status`: Real-time index health checks.

### 3. Database Layer (`database/`)
- **SQLAlchemy ORM**: Flexible schema management supporting SQLite out-of-the-box and PostgreSQL for production scale.
- **Models**:
  - `ChatSession`: Tracks conversation threads, titles, and timestamps.
  - `ChatMessage`: Stores user inputs, assistant replies, reasoning traces, and citation metadata.
  - `DocumentRecord`: Tracks ingested files, formats, sizes, and indexed chunk counts.

### 4. Interactive Frontend (`frontend/app.py`)
- **Streamlit Web Application**:
  - Mode switching between Direct Chat, Document RAG, and Autonomous Agent.
  - Multi-session chat management with conversation history.
  - File uploader for real-time document indexing.
  - Visual reasoning trace and source citation expanders.

## Security and Best Practices
- Never commit private API keys to source control; always use `.env` files.
- Chunk size is calibrated to 800 characters with 150-character overlap for optimal context retention without dilution.
- Safe evaluation sandbox is enforced for all tool-assisted calculations.

