import sys
from pathlib import Path

# Ensure project root is in sys.path
project_root = Path(__file__).resolve().parent.parent
if str(project_root) not in sys.path:
    sys.path.insert(0, str(project_root))

import uvicorn
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.config import settings
from database.connection import init_db
from ai_engine.rag import rag_engine
from backend.api.routes import router as api_router

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Initialize database tables & index existing documents
    print(f"[*] Initializing {settings.APP_NAME} v{settings.APP_VERSION}...")
    init_db()
    print("[*] Database tables verified.")
    
    indexed = rag_engine.index_all_documents()
    print(f"[*] RAG Engine initialized. Indexed {len(rag_engine.chunks)} chunks across {len(indexed)} documents.")
    
    yield
    print("[*] Shutting down AI Assistant...")

app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Full-stack AI Assistant API with LLMs, RAG, and Autonomous Agents.",
    lifespan=lifespan
)

# Enable CORS for frontend integration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)

@app.get("/")
def root():
    return {
        "name": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "status": "online",
        "docs_url": "/docs",
        "api_url": "/api"
    }

if __name__ == "__main__":
    uvicorn.run("backend.main:app", host=settings.HOST, port=settings.PORT, reload=settings.DEBUG)

