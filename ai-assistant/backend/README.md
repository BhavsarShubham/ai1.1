# 🌐 Backend Module (`backend/`)

Welcome to the **Backend** module! This folder contains the **Web API server** that powers your entire AI Assistant.

---

## 📌 1. What Does This Folder Do?

The `backend/` folder acts as the **central traffic controller** of the application. 

The frontend (Next.js or browser) does not directly talk to the database or run AI algorithms. Instead, the frontend sends **HTTP requests** (like `POST /api/chat`) to the backend. The backend:
1. **Validates** incoming requests (e.g., checking if required fields exist and have correct types).
2. **Coordinates** between the `database/` (to save/load chat history) and `ai_engine/` (to run LLMs, search documents, or invoke agents).
3. **Responds** with structured JSON back to the user.

```
       User in Frontend (Next.js / Browser)
                       │
       HTTP Request    ▼ (e.g., POST /api/chat)
    ┌──────────────────────────────────────────────┐
    │  backend/                                    │
    │  ├── config.py       <-- Loads settings      │
    │  ├── main.py         <-- Starts server, CORS │
    │  └── api/                                    │
    │      └── routes.py   <-- Endpoints logic     │
    └──────────────┬──────────────────┬────────────┘
                   │                  │
                   ▼                  ▼
             `database/`         `ai_engine/`
            (Save history)      (Generate AI reply)
```

---

## 🧭 2. Recommended Reading Order (How to Study This Folder)

Follow this sequence to understand how the web server is structured:

| Step | File | Purpose & Why Read in This Order |
| :--- | :--- | :--- |
| **1st** | [`config.py`](./config.py) | **Foundation**: Understand all the configuration options, API keys, paths, and settings loaded from `.env`. |
| **2nd** | [`main.py`](./main.py) | **Entry Point**: See how the FastAPI app starts, sets up CORS permissions, runs database migrations, and exposes the root route. |
| **3rd** | [`api/routes.py`](./api/routes.py) | **Core Logic**: Discover all API endpoints (`/chat`, `/sessions`, `/documents`, `/agent/run`) and see how requests are handled. |
| **4th** | [`api/__init__.py`](./api/__init__.py) | **Packaging**: See how the router is packaged for easy import by `main.py`. |

---

## 🔍 3. In-Depth File Walkthrough

### 📄 `config.py` — Centralized Settings & Paths

In Python, hardcoding API keys, ports, or file paths inside your code is bad practice. `config.py` uses **Pydantic** to read settings from the `.env` file cleanly and with automatic type safety.

#### Key Concepts Explained:

1. **`Path` from `pathlib`**:
   ```python
   BASE_DIR = Path(__file__).resolve().parent.parent
   ```
   - In modern Python, we use `pathlib.Path` instead of manual string concatenation (like `"C:\\folder" + "\\subfolder"`).
   - `__file__` is the path of `config.py`.
   - `.parent.parent` navigates up two folders to locate the root `ai-assistant/` directory on any operating system (Windows, Linux, macOS).

2. **`Settings` class (`BaseSettings`)**:
   ```python
   class Settings(BaseSettings):
       model_config = SettingsConfigDict(env_file=BASE_DIR / ".env", extra="ignore")
       
       HOST: str
       PORT: int
       DEBUG: bool
       DATABASE_URL: str
       DEFAULT_LLM_PROVIDER: str
       ...
   ```
   - **Automatic Type Conversion**: If `.env` has `PORT=8000`, Pydantic automatically converts it from a string into a Python integer `8000`.
   - **Default Values**: E.g., `CHUNK_SIZE: int = 800`. If not specified in `.env`, it defaults to 800.
   - **Singleton Object**: `settings = Settings()` creates one global configuration instance used throughout the whole project (`from backend.config import settings`).

3. **Auto-directory creation**:
   ```python
   settings.DOCUMENTS_DIR.mkdir(parents=True, exist_ok=True)
   ```
   - Creates `documents/` and `storage/` folders automatically if they don't already exist.

---

### 📄 `main.py` — FastAPI Application Lifecycle

This is the file executed when you launch the server (`python backend/main.py`).

#### Key Concepts Explained:

1. **FastAPI Lifespan Context Manager**:
   ```python
   @asynccontextmanager
   async def lifespan(app: FastAPI):
       # Runs on startup:
       init_db()                   # Initialize database tables
       rag_engine.index_all_documents()  # Pre-index existing documents
       yield                       # Application runs while yielded
       # Runs on shutdown:
       print("[*] Shutting down...")
   ```
   > 💡 **What is Lifespan?**  
   > Instead of setting up resources haphazardly, FastAPI's `lifespan` lets you execute startup tasks (like verifying the database and indexing files) before accepting traffic, and cleanup tasks when exiting.

2. **CORS (Cross-Origin Resource Sharing)**:
   ```python
   app.add_middleware(
       CORSMiddleware,
       allow_origins=["*"],
       allow_credentials=True,
       allow_methods=["*"],
       allow_headers=["*"],
   )
   ```
   - When your frontend runs on `http://localhost:3000` and attempts to contact `http://localhost:8000`, the browser blocks it by default for security.
   - `CORSMiddleware` tells the browser: "Allow the web page on port 3000 to call this backend API."

3. **`if __name__ == "__main__":`**:
   ```python
   if __name__ == "__main__":
       uvicorn.run("backend.main:app", host=settings.HOST, port=settings.PORT, reload=settings.DEBUG)
   ```
   - In Python, this standard check ensures that Uvicorn starts the server **only** when `main.py` is executed directly via terminal (`python backend/main.py`), and **not** when it is imported by another file.

---

### 📄 `api/routes.py` — REST Endpoints

This is where the actual API routes live. It contains request/response schemas and endpoints.

#### 1. Request & Response Schemas (Pydantic Models):
When a client sends JSON, FastAPI validates it against these schemas:
- `ChatRequest`:
  ```python
  class ChatRequest(BaseModel):
      session_id: Optional[str] = None
      message: str
      mode: str = "direct"  # "direct", "rag", "agent"
      temperature: float = 0.7
  ```
  If the frontend sends an invalid type (e.g. `temperature: "hot"` instead of a float), FastAPI automatically returns a clean `422 Unprocessable Entity` error!

#### 2. The `/api/chat` Route — Three Modes in Action:
This is the core chat endpoint:
```python
@router.post("/chat", response_model=ChatResponse)
def chat(req: ChatRequest, db: Session = Depends(get_db)):
```
Notice how it handles the three operating modes:

```python
if req.mode == "rag":
    # 1. RAG Mode: Search indexed documents, attach context, and ask LLM
    rag_prompt, sources = rag_engine.build_rag_prompt(req.message, top_k=4)
    llm = get_llm_client(...)
    reply_text = llm.generate(prompt=rag_prompt)

elif req.mode == "agent":
    # 2. Agent Mode: Multi-step ReAct reasoning with tools (calculator, doc search)
    agent = ReActAgent()
    result = agent.run(req.message)
    reply_text = result["final_answer"]
    steps = result.get("steps", [])

else:
    # 3. Direct Mode: Multi-turn conversational chat with history
    recent_messages = [...]
    llm = get_llm_client(...)
    reply_text = llm.generate(prompt=req.message, history=recent_messages)
```

#### 3. Other Endpoints:
- `GET /api/health`: Returns system health, active LLM backend, and count of indexed chunks.
- `GET /api/sessions`: Lists all past conversation sessions.
- `GET /api/sessions/{session_id}`: Retrieves all messages, reasoning steps, and citations for a session.
- `DELETE /api/sessions/{session_id}`: Deletes a conversation.
- `POST /api/documents/upload`: Uploads a file, saves it to `documents/`, and immediately triggers `rag_engine.index_document()`.
- `GET /api/documents`: Returns list of files and chunk statistics.
- `POST /api/agent/run`: Runs autonomous agent directly on a goal.

---

## 🐍 4. Python Beginner Concepts Used in `backend/`

1. **Type Hints (`str`, `int`, `Optional[str]`, `List[Dict[str, Any]]`)**:
   - They tell you and your editor what kind of data is expected. E.g., `Optional[str]` means the variable can either be a string or `None`.
2. **Dependency Injection (`Depends(get_db)`)**:
   - Instead of manually opening and closing database sessions inside every route, you write `db: Session = Depends(get_db)`. FastAPI manages opening the session and closing it when the route returns!
3. **Decorators (`@app.get(...)`, `@router.post(...)`)**:
   - In Python, `@decorator` attaches extra functionality to a function. Here, it tells FastAPI: "When an HTTP POST arrives at `/api/chat`, run this function."

---

## 🧪 5. How to Run & Test the Backend

From the project root (`d:\AI_pro\ai-assistant`):

```bash
# 1. Start the server
python backend/main.py
```

Once running, open your web browser to:
- **Swagger Interactive API Documentation**: [http://localhost:8000/docs](http://localhost:8000/docs)

FastAPI automatically generates an interactive website where you can test every endpoint with a simple click!
