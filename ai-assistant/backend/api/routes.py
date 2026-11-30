import json
import mimetypes
import shutil
from pathlib import Path
from typing import List, Optional, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.config import settings
from database.connection import get_db
from database.models import ChatSession, ChatMessage, DocumentRecord
from ai_engine.llm import get_llm_client
from ai_engine.rag import rag_engine, IMAGE_EXTENSIONS, DOC_EXTENSIONS
from ai_engine.agents import ReActAgent

router = APIRouter(prefix="/api", tags=["Assistant API"])

# --- Request / Response Models ---

class ChatRequest(BaseModel):
    session_id: Optional[str] = None
    message: str
    mode: str = "direct"  # "direct", "rag", "agent"
    temperature: float = 0.7
    provider: Optional[str] = None
    model: Optional[str] = None
    attached_documents: Optional[List[str]] = None

class ChatResponse(BaseModel):
    session_id: str
    reply: str
    mode: str
    sources: Optional[List[Dict[str, Any]]] = None
    steps: Optional[List[Dict[str, Any]]] = None

class SessionCreateRequest(BaseModel):
    title: Optional[str] = "New Conversation"

class AgentRunRequest(BaseModel):
    objective: str
    max_iterations: int = 5

# --- Health Endpoint ---

@router.get("/health")
def health_check():
    llm = get_llm_client()
    return {
        "status": "healthy",
        "app_name": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "llm_backend": llm.active_backend,
        "embedding_provider": settings.EMBEDDING_PROVIDER,
        "indexed_chunks": len(rag_engine.chunks),
        "documents_indexed": list(set(c.document_name for c in rag_engine.chunks))
    }

# --- Sessions Endpoints ---

@router.get("/sessions")
def list_sessions(db: Session = Depends(get_db)):
    sessions = db.query(ChatSession).order_by(ChatSession.updated_at.desc()).all()
    return [
        {
            "id": s.id,
            "title": s.title,
            "created_at": s.created_at.isoformat(),
            "updated_at": s.updated_at.isoformat(),
            "message_count": len(s.messages)
        }
        for s in sessions
    ]

@router.post("/sessions")
def create_session(req: SessionCreateRequest, db: Session = Depends(get_db)):
    session = ChatSession(title=req.title or "New Conversation")
    db.add(session)
    db.commit()
    db.refresh(session)
    return {"id": session.id, "title": session.title, "created_at": session.created_at.isoformat()}

@router.get("/sessions/{session_id}")
def get_session(session_id: str, db: Session = Depends(get_db)):
    session = db.query(ChatSession).filter(ChatSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    
    return {
        "id": session.id,
        "title": session.title,
        "created_at": session.created_at.isoformat(),
        "messages": [
            {
                "id": m.id,
                "role": m.role,
                "content": m.content,
                "reasoning": json.loads(m.reasoning) if m.reasoning else None,
                "sources": json.loads(m.sources) if m.sources else None,
                "created_at": m.created_at.isoformat()
            }
            for m in session.messages
        ]
    }

@router.delete("/sessions/{session_id}")
def delete_session(session_id: str, db: Session = Depends(get_db)):
    session = db.query(ChatSession).filter(ChatSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    db.delete(session)
    db.commit()
    return {"detail": "Session deleted"}

# --- Chat Endpoint ---

@router.post("/chat", response_model=ChatResponse)
def chat(req: ChatRequest, db: Session = Depends(get_db)):
    # 1. Resolve or create session
    session = None
    if req.session_id:
        session = db.query(ChatSession).filter(ChatSession.id == req.session_id).first()
    
    if not session:
        # Create a new session with title generated from user query
        title = req.message[:35] + ("..." if len(req.message) > 35 else "")
        session = ChatSession(title=title)
        db.add(session)
        db.commit()
        db.refresh(session)

    # 2. Record user message
    attached_names = [Path(n).name for n in (req.attached_documents or []) if n]
    recorded_content = req.message
    if attached_names:
        recorded_content = f"[Attached: {', '.join(attached_names)}]\n{req.message}"
    user_msg = ChatMessage(session_id=session.id, role="user", content=recorded_content)
    db.add(user_msg)
    db.commit()

    # Resolve attached images vs documents
    attached_images: List[Dict[str, Any]] = []
    attached_docs: List[str] = []
    for name in attached_names:
        file_path = settings.DOCUMENTS_DIR / name
        if not file_path.exists():
            continue
        ext = file_path.suffix.lower()
        if ext in IMAGE_EXTENSIONS:
            mime_type, _ = mimetypes.guess_type(str(file_path))
            attached_images.append({
                "filename": name,
                "mime_type": mime_type or "image/png",
                "data": file_path.read_bytes(),
            })
        else:
            attached_docs.append(name)

    # 3. Process according to selected mode
    reply_text = ""
    sources = None
    steps = None

    if req.mode == "rag" or attached_docs:
        # RAG mode or document-attached query: retrieve context from attached or all indexed docs
        rag_prompt, sources = rag_engine.build_rag_prompt(
            req.message,
            top_k=4,
            document_names=attached_docs if attached_docs else None,
        )
        llm = get_llm_client(provider=req.provider, model=req.model)
        sys_prompt = (
            "You are a helpful AI assistant. The user has uploaded document(s) in this chat and their text "
            "is included in the prompt. Always use that provided text to answer the user's request directly."
            if attached_docs
            else None
        )
        reply_text = llm.generate(
            prompt=rag_prompt,
            system_prompt=sys_prompt,
            temperature=req.temperature,
            images=attached_images or None,
        )

    elif req.mode == "agent":
        # Autonomous Agent mode: multi-step reasoning with tools
        agent = ReActAgent()
        result = agent.run(req.message)
        reply_text = result["final_answer"]
        steps = result.get("steps", [])

    else:
        # Direct Chat mode: multi-turn conversational chat (with optional image attachments)
        recent_messages = [
            {"role": m.role, "content": m.content}
            for m in session.messages[-8:]  # include recent context
        ]
        llm = get_llm_client(provider=req.provider, model=req.model)
        reply_text = llm.generate(
            prompt=req.message,
            history=recent_messages,
            temperature=req.temperature,
            images=attached_images or None,
        )

    # 4. Save assistant reply to database
    assistant_msg = ChatMessage(
        session_id=session.id,
        role="assistant",
        content=reply_text,
        reasoning=json.dumps(steps) if steps else None,
        sources=json.dumps(sources) if sources else None
    )
    db.add(assistant_msg)
    db.commit()

    return ChatResponse(
        session_id=session.id,
        reply=reply_text,
        mode=req.mode,
        sources=sources,
        steps=steps
    )

# --- Agent Endpoint ---

@router.post("/agent/run")
def run_agent(req: AgentRunRequest):
    agent = ReActAgent()
    result = agent.run(req.objective, max_iterations=req.max_iterations)
    return result

# --- Documents & RAG Endpoints ---

@router.get("/documents")
def list_documents(db: Session = Depends(get_db)):
    records = db.query(DocumentRecord).order_by(DocumentRecord.uploaded_at.desc()).all()
    
    # Also check documents directory
    files_in_dir = []
    if settings.DOCUMENTS_DIR.exists():
        for f in settings.DOCUMENTS_DIR.iterdir():
            if f.is_file():
                files_in_dir.append(f.name)

    return {
        "indexed_chunks_total": len(rag_engine.chunks),
        "files_in_storage": files_in_dir,
        "database_records": [
            {
                "id": r.id,
                "filename": r.filename,
                "file_type": r.file_type,
                "file_size_bytes": r.file_size_bytes,
                "chunk_count": r.chunk_count,
                "uploaded_at": r.uploaded_at.isoformat(),
                "status": r.status
            }
            for r in records
        ]
    }

@router.post("/documents/upload")
async def upload_document(file: UploadFile = File(...), db: Session = Depends(get_db)):
    safe_name = Path(file.filename or "uploaded_file").name
    file_type = Path(safe_name).suffix.lower()
    allowed_types = DOC_EXTENSIONS | IMAGE_EXTENSIONS
    if file_type not in allowed_types:
        raise HTTPException(
            status_code=400,
            detail=(
                f"Unsupported file type '{file_type}'. "
                f"Supported documents: .pdf, .docx, .txt, .md, .csv, .json; "
                f"Supported images: .png, .jpg, .jpeg, .webp, .gif, .bmp"
            ),
        )

    destination = settings.DOCUMENTS_DIR / safe_name
    with open(destination, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    file_size = destination.stat().st_size
    is_image = file_type in IMAGE_EXTENSIONS

    if is_image:
        chunks_indexed = 0
        doc_status = "image"
    else:
        chunks_indexed = rag_engine.index_document(destination)
        doc_status = "indexed" if chunks_indexed > 0 else "empty"

    # Save or update record in database
    existing = db.query(DocumentRecord).filter(DocumentRecord.filename == safe_name).first()
    if existing:
        existing.file_path = str(destination)
        existing.file_type = file_type
        existing.chunk_count = chunks_indexed
        existing.file_size_bytes = file_size
        existing.status = doc_status
    else:
        record = DocumentRecord(
            filename=safe_name,
            file_path=str(destination),
            file_type=file_type,
            file_size_bytes=file_size,
            chunk_count=chunks_indexed,
            status=doc_status
        )
        db.add(record)
    
    db.commit()

    return {
        "filename": safe_name,
        "chunks_indexed": chunks_indexed,
        "status": doc_status,
        "file_size": file_size,
        "file_type": file_type,
        "is_image": is_image,
    }

@router.delete("/documents/{filename}")
def delete_document(filename: str, db: Session = Depends(get_db)):
    safe_name = Path(filename).name
    rag_engine.remove_document(safe_name)

    file_path = settings.DOCUMENTS_DIR / safe_name
    if file_path.exists() and file_path.is_file():
        file_path.unlink()

    record = db.query(DocumentRecord).filter(DocumentRecord.filename == safe_name).first()
    if record:
        db.delete(record)
        db.commit()

    return {"detail": f"Deleted {safe_name}"}

@router.post("/documents/reindex")
def reindex_all(db: Session = Depends(get_db)):
    results = rag_engine.index_all_documents()
    
    # Update DB records
    for filename, count in results.items():
        file_path = settings.DOCUMENTS_DIR / filename
        file_size = file_path.stat().st_size if file_path.exists() else 0
        ext = file_path.suffix.lower()
        doc_status = "image" if ext in IMAGE_EXTENSIONS else ("indexed" if count > 0 else "empty")
        existing = db.query(DocumentRecord).filter(DocumentRecord.filename == filename).first()
        if existing:
            existing.chunk_count = count
            existing.status = doc_status
        else:
            rec = DocumentRecord(
                filename=filename,
                file_path=str(file_path),
                file_type=ext,
                file_size_bytes=file_size,
                chunk_count=count,
                status=doc_status
            )
            db.add(rec)
    db.commit()

    return {
        "status": "success",
        "total_chunks": len(rag_engine.chunks),
        "indexed_files": results
    }

