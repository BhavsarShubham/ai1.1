# 🧠 AI Engine Module (`ai_engine/`)

Welcome to the **AI Engine** module! This is the most exciting part of the codebase: the **intelligence layer** of your AI Assistant.

---

## 📌 1. What Does This Folder Do?

The `ai_engine/` folder is responsible for everything related to Artificial Intelligence, Machine Learning, and Natural Language Processing. It includes:
1. **LLM Integration (`llm.py`)**: Talking to language models (Google Gemini, OpenAI, local Ollama/Llama, or a smart offline fallback).
2. **Embeddings & Vector Math (`embeddings.py`)**: Converting human language into numerical vectors to calculate mathematical similarity between questions and documents.
3. **Retrieval-Augmented Generation (`rag.py`)**: Slicing documents into chunks, searching for the most relevant text, and injecting it into LLM prompts so the model can cite private documents without hallucinating.
4. **Autonomous ReAct Agents (`agents.py`)**: Giving the AI tools (calculator, document search, clock) and an iterative reasoning loop so it can solve multi-step problems autonomously.

```
                         USER QUERY
                             │
            ┌────────────────┴────────────────┐
            ▼                                 ▼
       [RAG Mode]                       [Agent Mode]
            │                                 │
     `embeddings.py`                    `agents.py`
  (Vector Math & TF-IDF)            (ReAct Reasoning Loop)
            │                                 │
       `rag.py`                         Calls Tools:
  (Chunk Search & Context)           - Search documents
            │                        - Calculator
            │                        - Current time
            └────────────────┬────────────────┘
                             ▼
                         `llm.py`
       (Gemini / OpenAI / Ollama / Local Fallback)
                             │
                             ▼
                       FINAL ANSWER
```

---

## 🧭 2. Recommended Reading Order (How to Study This Folder)

Because AI concepts build on top of each other, read the files in this exact order:

| Step | File | Why Read in This Order? |
| :--- | :--- | :--- |
| **1st** | [`llm.py`](./llm.py) | **Start here**: Learn how Python talks to Large Language Models (LLMs) and how API keys and fallbacks work. |
| **2nd** | [`embeddings.py`](./embeddings.py) | **Next**: Learn what an embedding vector is, how cosine similarity works, and how TF-IDF converts words to numbers. |
| **3rd** | [`rag.py`](./rag.py) | **Combine 1 & 2**: Learn how documents are parsed, chunked, indexed, and retrieved to answer questions based on your files. |
| **4th** | [`agents.py`](./agents.py) | **Advanced**: Learn how an autonomous agent reasons using the ReAct (Reasoning + Acting) cycle and executes tools. |
| **5th** | [`__init__.py`](./__init__.py) | **Packaging**: See how these components are exported cleanly for the rest of the app. |

---

## 🔍 3. In-Depth File Walkthrough

---

### 📄 `llm.py` — Unified LLM Client

This file manages communication with AI models. Instead of writing separate code for Gemini, OpenAI, and Ollama in different places, `llm.py` provides **one single interface**: `LLMClient`.

#### How Backend Detection Works (`_init_backend`):
When you create an `LLMClient`, it automatically checks what you have configured:
1. **Ollama / Llama** (Local): Checks if `http://localhost:11434` is running on your machine.
2. **Google Gemini**: Checks if `GOOGLE_API_KEY` is present in your environment.
3. **OpenAI**: Checks if `OPENAI_API_KEY` is present.
4. **Smart Local Fallback**: If no keys or local servers are found, it initializes an offline mock engine. **This ensures the app never crashes, even without API keys!**

#### Core Methods:
- **`generate(prompt, system_prompt, history, temperature, max_tokens)`**:
  - The universal method to produce text.
  - Formats conversation history according to each provider's expected format (e.g., Gemini uses `{"role": "model", "parts": [...]}`, while OpenAI uses `{"role": "assistant", "content": "..."}`).

#### 🐍 Python Beginner Concepts in `llm.py`:
- **Graceful Error Handling (`try...except`)**: If a cloud API fails due to rate limits or network issues, it catches the error and falls back gracefully rather than crashing the server.
- **Factory Function (`get_llm_client(...)`)**: A helper function that instantiates the class so you can write `llm = get_llm_client()`.

---

### 📄 `embeddings.py` — Vector Math & TF-IDF

Computers cannot understand raw words directly; they understand numbers. An **embedding** is a list of floating-point numbers (a vector) representing the semantic meaning of a piece of text.

```
"cat"    -> [0.12, 0.85, -0.44, ...]
"kitten" -> [0.14, 0.82, -0.41, ...]  <-- Very close mathematically!
"rocket" -> [-0.91, 0.05, 0.77, ...]  <-- Far away mathematically!
```

#### Key Components:

1. **`cosine_similarity(v1, v2)`**:
   - Calculates the angle between two vectors using NumPy:
     $$\text{similarity} = \frac{A \cdot B}{\|A\| \|B\|}$$
   - Returns a score from `0.0` (completely unrelated) to `1.0` (identical).

2. **`TFIDFEmbeddingProvider` (Built from scratch!)**:
   - **TF (Term Frequency)**: How often a word appears in a chunk.
   - **IDF (Inverse Document Frequency)**: Gives higher importance to rare words (like "photosynthesis") and lowers the weight of common words (like "the", "is").
   - **Why this is awesome for beginners**: It runs **100% offline** with zero external API dependencies or heavy model downloads!

3. **Cloud Providers**:
   - `GeminiEmbeddingProvider`: Calls Google's `text-embedding-004`.
   - `OpenAIEmbeddingProvider`: Calls OpenAI's `text-embedding-3-small`.

---

### 📄 `rag.py` — Retrieval-Augmented Generation (RAG)

Standard LLMs only know what was in their training data. **RAG** allows the model to answer questions about **your private documents** (PDFs, Markdown notes, text files).

#### The RAG Workflow:

```
1. Document Upload (PDF / TXT / MD)
               │
               ▼
2. Parse Text (`parse_file`)
               │
               ▼
3. Split into Overlapping Chunks (`chunk_text`)
               │
               ▼
4. Generate Vector Embeddings (`_recompute_embeddings`)
               │
               ▼
5. Save Index to `storage/rag_index.json` (`save_index`)
               │
               ▼
6. When User Asks Question:
   - Embed user question
   - Find top 4 matching chunks (`search`)
   - Stitch chunks into prompt (`build_rag_prompt`)
   - Send augmented prompt to LLM!
```

#### Important Concepts in `rag.py`:
- **`DocumentChunk`**: A data class holding `chunk_id`, `document_name`, `text`, and its `embedding`.
- **Text Chunking with Overlap**:
  ```python
  def chunk_text(self, text, chunk_size=800, chunk_overlap=150):
  ```
  Why overlap? If a sentence gets cut in half at chunk boundary, meaning is lost. Overlapping (e.g. 150 characters) ensures that context spans across chunk boundaries.
- **Prompt Augmentation (`build_rag_prompt`)**:
  Creates a prompt template that instructs the AI:
  *"Use the following reference documents to answer the question... If the answer is not in the documents, state that clearly."*

---

### 📄 `agents.py` — Autonomous ReAct Agent

An **Agent** is an LLM given the ability to **reason** and **use tools**.

Instead of guessing an answer directly, it follows the **ReAct** (Reasoning + Acting) pattern:
1. **Thought**: What do I need to do?
2. **Action**: Choose a tool (`search_documents`, `calculator`, `get_current_time`, `knowledge_status`).
3. **Action Input**: The input arguments for that tool.
4. **Observation**: The result returned by running the Python tool.
5. *(Repeats steps 1–4 until ready)*
6. **Final Answer**: Delivers the completed answer to the user.

#### The Built-in Tools:
- **`calculator`**: Safely evaluates math expressions (e.g. `125 * 4.5`).
- **`search_documents`**: Queries the RAG knowledge base.
- **`get_current_time`**: Checks the live clock and date.
- **`knowledge_status`**: Reports how many files and chunks are loaded.

#### 🐍 Safe Math Evaluation:
Notice how `tool_calculator` prevents dangerous code execution:
```python
clean_expr = re.sub(r"[^0-9\+\-\*\/\%\.\(\)\,\s\w]", "", expression)
res = eval(clean_expr, {"__builtins__": {}}, allowed_names)
```
Disabling `__builtins__` prevents users from executing arbitrary Python code (like `import os; os.system(...)`).

---

## 🐍 4. Python Beginner Concepts Used in `ai_engine/`

1. **Object-Oriented Programming (OOP)**:
   - `class BaseEmbeddingProvider`: Defines a standard template.
   - `class TFIDFEmbeddingProvider(BaseEmbeddingProvider)`: Inherits from the base class and provides the specific implementation.
2. **List Comprehensions**:
   ```python
   texts = [c.text for c in self.chunks]
   ```
   A concise, readable Python shorthand for creating a list from an existing list.
3. **Regular Expressions (`re` module)**:
   - `re.findall(r"\b[a-zA-Z0-9_]{2,}\b", text.lower())`: Extracts individual words for tokenization.
   - `re.search(r"Action:\s*([a-zA-Z0-9_]+)", response)`: Extracts the tool name chosen by the LLM.
4. **First-Class Functions (`Callable[[str], str]`)**:
   - In Python, functions can be passed as arguments just like numbers or strings! The `Tool` class takes a function (`func`) and calls it when `tool.run(input)` is invoked.

---

## 🧪 5. Try It Yourself in Python!

You can test every component of `ai_engine` directly in your terminal:

```python
python

# 1. Test the LLM Client
>>> from ai_engine.llm import get_llm_client
>>> llm = get_llm_client()
>>> print(f"Active backend: {llm.active_backend}")
>>> print(llm.generate("Hello! Who are you?"))

# 2. Test Vector Similarity
>>> from ai_engine.embeddings import cosine_similarity
>>> print(cosine_similarity([1.0, 0.0], [1.0, 0.0]))  # 1.0 (Identical)
>>> print(cosine_similarity([1.0, 0.0], [0.0, 1.0]))  # 0.0 (Perpendicular/Unrelated)

# 3. Test the ReAct Agent
>>> from ai_engine.agents import ReActAgent
>>> agent = ReActAgent()
>>> result = agent.run("What is 1500 multiplied by 4?")
>>> print("Final Answer:", result["final_answer"])
>>> print("Steps Taken:", result["steps"])
```
