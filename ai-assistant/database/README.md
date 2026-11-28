# 💾 Database Module (`database/`)

Welcome to the **Database** module! If you are new to Python and backend development, this guide is designed specifically for you.

---

## 📌 1. What Does This Folder Do?

In any real-world application, data cannot just live inside temporary Python variables. If the server restarts or crashes, any variables stored in memory are lost forever.

The `database/` folder is the **permanent memory** of your AI Assistant. It is responsible for:
1. **Connecting** your Python program to a database file (by default, a file called `assistant.db` using **SQLite**).
2. **Defining Tables**: Specifying the structure of chat conversations, messages, and uploaded documents.
3. **Providing Sessions**: Giving FastAPI endpoints a safe way to save, retrieve, update, and delete records without database lockups.

```
       User sends a chat message
                 │
                 ▼
       FastAPI Endpoint (`backend/`)
                 │
                 ▼
      ┌─────────────────────┐
      │  database/          │
      │  ├── models.py      │  <-- Defines what data looks like
      │  ├── connection.py  │  <-- Manages database connections & transactions
      │  └── __init__.py    │  <-- Cleanly exports functions
      └─────────────────────┘
                 │
                 ▼
          Database File (`assistant.db`)
```

---

## 🧭 2. Recommended Reading Order (How to Study This Folder)

When learning Python, don't read files in random order. Follow this logical sequence:

| Step | File | Why start here? |
| :--- | :--- | :--- |
| **1st** | [`models.py`](./models.py) | **Start here!** Understand the *data structures* first. What does a "Chat Session" look like? What does a "Message" contain? |
| **2nd** | [`connection.py`](./connection.py) | **Next**: Learn how Python connects to SQLite / PostgreSQL, creates tables, and provides database sessions. |
| **3rd** | [`__init__.py`](./__init__.py) | **Lastly**: Understand how Python packages group imports together so other files can import them cleanly. |

---

## 🔍 3. In-Depth File Walkthrough

### 📄 `models.py` — Database Blueprints (ORM Models)

In traditional SQL, you write raw statements like:
```sql
CREATE TABLE chat_sessions (id VARCHAR(36) PRIMARY KEY, title VARCHAR(255));
```
In Python, we use a library called **SQLAlchemy**, which is an **ORM** (*Object Relational Mapper*). 

> 💡 **What is an ORM?**  
> An ORM lets you define database tables as standard Python classes! Instead of writing raw SQL strings, you interact with ordinary Python objects and properties.

#### The Three Models Defined:

1. **`ChatSession`**:
   - Represents a conversation thread (just like a chat on ChatGPT's sidebar).
   - **Fields**:
     - `id`: A unique 36-character string (`UUID`).
     - `title`: The title of the chat (e.g. "What is Machine Learning?").
     - `created_at` & `updated_at`: Timestamps automatically set to the current time.
   - **Relationship**:
     ```python
     messages = relationship("ChatMessage", back_populates="session", cascade="all, delete-orphan", order_by="ChatMessage.created_at")
     ```
     This links `ChatSession` to `ChatMessage`. If you delete a `ChatSession`, all associated messages are deleted automatically (`cascade="all, delete-orphan"`).

2. **`ChatMessage`**:
   - Represents an individual text message inside a conversation.
   - **Fields**:
     - `id`: Unique UUID.
     - `session_id`: Points to the `ChatSession` it belongs to (`ForeignKey("chat_sessions.id")`).
     - `role`: Who said it? Either `"user"`, `"assistant"`, or `"system"`.
     - `content`: The text content of the message.
     - `reasoning`: A JSON string recording the multi-step thought process if the autonomous agent was used.
     - `sources`: A JSON string recording document citations if RAG mode was used.
     - `created_at`: Time sent.

3. **`DocumentRecord`**:
   - Represents a file uploaded to the knowledge base (PDF, Markdown, Text).
   - **Fields**:
     - `id`, `filename`, `file_path`, `file_type`, `file_size_bytes`, `chunk_count`, `uploaded_at`, `status`.

#### 🐍 Python Beginner Concepts in `models.py`:
- `lambda: str(uuid.uuid4())`: An anonymous one-line function that generates a fresh random unique identifier whenever a new row is created.
- `datetime.utcnow`: Passing the function itself (without `()`) so SQLAlchemy calls it at the exact moment the row is inserted.

---

### 📄 `connection.py` — Engine & Session Management

This file sets up the plumbing to talk to the physical database.

#### Key Components:

1. **`engine` (`create_engine(...)`)**:
   - The engine is the core object that maintains a pool of database connections and executes SQL statements.
   - Checks if using SQLite:
     ```python
     is_sqlite = settings.DATABASE_URL.startswith("sqlite")
     connect_args = {"check_same_thread": False} if is_sqlite else {}
     ```
     *Note for beginners*: SQLite only allows one thread to communicate with the DB at a time by default. Setting `check_same_thread: False` allows FastAPI's multithreaded requests to share the connection safely.

2. **`SessionLocal`**:
   - A factory for creating database sessions:
     ```python
     SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
     ```
   - Think of a "Session" as a temporary scratchpad: you stage your changes (`db.add(...)`), and then commit them (`db.commit()`).

3. **`Base = declarative_base()`**:
   - The base class that all models in `models.py` inherit from (`class ChatSession(Base)`). It keeps a registry of all your tables.

4. **`get_db()` — Dependency Generator**:
   ```python
   def get_db():
       db = SessionLocal()
       try:
           yield db
       finally:
           db.close()
   ```
   > 💡 **What is `yield`?**  
   > `yield` turns this function into a **Python Generator**. When FastAPI handles a request, it runs `get_db()` up to the `yield`, hands the database session `db` to your route function, and once the route finishes, Python automatically resumes at `finally:` and closes the database connection. This prevents connection leaks!

5. **`init_db()`**:
   ```python
   def init_db():
       import database.models  # Registers models with Base
       Base.metadata.create_all(bind=engine)
   ```
   - Checks the database file, compares it to the classes inheriting from `Base`, and creates any missing tables.

---

### 📄 `__init__.py` — Package Interface

In Python, a folder containing `__init__.py` is treated as a **package**.

Without this file, to import `ChatSession`, you would have to write:
```python
from database.models import ChatSession
from database.connection import get_db
```
Because `__init__.py` imports and lists them in `__all__`:
```python
from .connection import Base, engine, SessionLocal, get_db, init_db
from .models import ChatSession, ChatMessage, DocumentRecord

__all__ = ["Base", "engine", "SessionLocal", "get_db", "init_db", "ChatSession", "ChatMessage", "DocumentRecord"]
```
You can import everything cleanly from just `database`:
```python
from database import ChatSession, get_db
```

---

## 🔗 4. How `database/` Interacts With the Project

1. **At Startup**:
   - In `backend/main.py`, the application starts and calls:
     ```python
     from database.connection import init_db
     init_db()
     ```
     This ensures tables exist before any requests arrive.

2. **During an API Call**:
   - In `backend/api/routes.py`, endpoint functions use `get_db`:
     ```python
     @router.post("/chat")
     def chat(req: ChatRequest, db: Session = Depends(get_db)):
         # Save user message to database
         user_msg = ChatMessage(session_id=session.id, role="user", content=req.message)
         db.add(user_msg)
         db.commit()
     ```

---

## 🧪 5. Try It Yourself in Python!

You can test this folder directly from your terminal to see how it works!

Open PowerShell or CMD in the project root (`d:\AI_pro\ai-assistant`) and launch the Python REPL:

```python
# 1. Start Python
python

# 2. Import database components
>>> from database import init_db, SessionLocal, ChatSession

# 3. Create tables
>>> init_db()

# 4. Open a database session
>>> db = SessionLocal()

# 5. Create a new chat session object
>>> new_session = ChatSession(title="Learning Python with AI")
>>> db.add(new_session)
>>> db.commit()
>>> db.refresh(new_session)

# 6. Inspect the generated session ID
>>> print(f"Created session ID: {new_session.id}")
>>> print(f"Title: {new_session.title}")

# 7. Close session
>>> db.close()
```

If you check your project folder, you will see `assistant.db` created!
