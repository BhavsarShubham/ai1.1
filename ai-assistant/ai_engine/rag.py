import os
import json
import logging
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import List, Dict, Any, Tuple, Optional

from backend.config import settings
from ai_engine.embeddings import get_embedding_provider, cosine_similarity, TFIDFEmbeddingProvider

logger = logging.getLogger(__name__)

IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp"}
TEXT_EXTENSIONS = {
    ".txt", ".md", ".markdown", ".text", ".json", ".csv",
    ".log", ".py", ".js", ".ts", ".tsx", ".jsx", ".html",
    ".css", ".xml", ".yaml", ".yml",
}
DOC_EXTENSIONS = {".pdf", ".docx"} | TEXT_EXTENSIONS

class DocumentChunk:
    def __init__(self, chunk_id: str, document_name: str, text: str, embedding: Optional[List[float]] = None):
        self.chunk_id = chunk_id
        self.document_name = document_name
        self.text = text
        self.embedding = embedding or []

    def to_dict(self) -> Dict[str, Any]:
        return {
            "chunk_id": self.chunk_id,
            "document_name": self.document_name,
            "text": self.text,
            "embedding": self.embedding,
        }

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "DocumentChunk":
        return cls(
            chunk_id=data["chunk_id"],
            document_name=data["document_name"],
            text=data["text"],
            embedding=data.get("embedding", [])
        )

class RAGEngine:
    """
    RAG (Retrieval-Augmented Generation) Engine.
    Handles text parsing, chunking, indexing, and vector similarity retrieval.
    """
    def __init__(self):
        self.chunks: List[DocumentChunk] = []
        self.storage_file = settings.STORAGE_DIR / "rag_index.json"
        self.embedding_provider = get_embedding_provider(
            provider_type=settings.EMBEDDING_PROVIDER,
            api_key=settings.GOOGLE_API_KEY or settings.OPENAI_API_KEY
        )
        self.load_index()

    def parse_file(self, file_path: Path) -> str:
        """Extracts plain text from TXT, MD, PDF, DOCX, JSON, CSV, and code/text files."""
        ext = file_path.suffix.lower()
        try:
            if ext in IMAGE_EXTENSIONS:
                return ""
            if ext in TEXT_EXTENSIONS:
                with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
                    return f.read()
            elif ext == ".pdf":
                try:
                    import pypdf
                    reader = pypdf.PdfReader(str(file_path))
                    text_parts = [page.extract_text() or "" for page in reader.pages]
                    return "\n".join(text_parts)
                except Exception as e:
                    logger.error(f"Failed to read PDF {file_path}: {e}")
                    return ""
            elif ext == ".docx":
                try:
                    with zipfile.ZipFile(file_path, "r") as zf:
                        if "word/document.xml" not in zf.namelist():
                            return ""
                        xml_bytes = zf.read("word/document.xml")
                    root = ET.fromstring(xml_bytes)
                    ns = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}
                    paragraphs = []
                    for para in root.findall(".//w:p", ns):
                        texts = [t.text for t in para.findall(".//w:t", ns) if t.text]
                        if texts:
                            paragraphs.append("".join(texts))
                    return "\n".join(paragraphs)
                except Exception as e:
                    logger.error(f"Failed to read DOCX {file_path}: {e}")
                    return ""
            else:
                logger.warning(f"Unsupported file extension for text extraction: {ext}")
                return ""
        except Exception as e:
            logger.error(f"Error reading file {file_path}: {e}")
            return ""

    def chunk_text(self, text: str, chunk_size: int = 800, chunk_overlap: int = 150) -> List[str]:
        """Splits continuous text into overlapping chunks cleanly on paragraph/sentence boundaries."""
        if not text.strip():
            return []
        
        words = text.split()
        if len(words) <= chunk_size // 5:
            return [text.strip()]

        chunks = []
        start = 0
        step = max(1, (chunk_size - chunk_overlap) // 5)
        window = max(10, chunk_size // 5)

        while start < len(words):
            chunk_words = words[start:start + window]
            chunk_str = " ".join(chunk_words).strip()
            if chunk_str:
                chunks.append(chunk_str)
            start += step

        return chunks

    def index_document(self, file_path: Path) -> int:
        """Indexes a single document file."""
        text = self.parse_file(file_path)
        if not text.strip():
            return 0

        raw_chunks = self.chunk_text(text, settings.CHUNK_SIZE, settings.CHUNK_OVERLAP)
        doc_name = file_path.name
        
        # Remove any existing chunks for this document
        self.chunks = [c for c in self.chunks if c.document_name != doc_name]

        new_chunks = []
        for i, chunk_text in enumerate(raw_chunks):
            chunk_id = f"{doc_name}_chunk_{i}"
            new_chunks.append(DocumentChunk(chunk_id, doc_name, chunk_text))

        self.chunks.extend(new_chunks)
        self._recompute_embeddings()
        self.save_index()
        return len(new_chunks)

    def index_all_documents(self) -> Dict[str, int]:
        """Scans the documents directory and indexes all files."""
        results = {}
        if not settings.DOCUMENTS_DIR.exists():
            return results

        all_files = [p for p in settings.DOCUMENTS_DIR.iterdir() if p.is_file()]
        for f in all_files:
            count = self.index_document(f)
            results[f.name] = count

        return results

    def _recompute_embeddings(self):
        """Fits vocabulary and computes embeddings for all chunks."""
        if not self.chunks:
            return

        texts = [c.text for c in self.chunks]
        if isinstance(self.embedding_provider, TFIDFEmbeddingProvider):
            self.embedding_provider.fit(texts)

        for chunk in self.chunks:
            chunk.embedding = self.embedding_provider.embed_text(chunk.text)

    def remove_document(self, doc_name: str) -> None:
        """Removes all indexed chunks for a document and persists the index."""
        before = len(self.chunks)
        self.chunks = [c for c in self.chunks if c.document_name != doc_name]
        if len(self.chunks) != before:
            self._recompute_embeddings()
            self.save_index()

    def get_document_chunks(self, doc_name: str, limit: int = 6) -> List[Dict[str, Any]]:
        """Returns leading chunks for a specific document in order."""
        doc_chunks = [c for c in self.chunks if c.document_name == doc_name][:limit]
        return [
            {
                "chunk_id": c.chunk_id,
                "chunk_index": i,
                "document": c.document_name,
                "text": c.text,
                "score": 1.0,
            }
            for i, c in enumerate(doc_chunks)
        ]

    def search(
        self,
        query: str,
        top_k: int = 4,
        document_names: Optional[List[str]] = None
    ) -> List[Dict[str, Any]]:
        """Finds the most relevant chunks for a query using cosine similarity."""
        pool = self.chunks
        if document_names:
            allowed = set(document_names)
            pool = [c for c in self.chunks if c.document_name in allowed]

        if not pool or not query.strip():
            return []

        query_vec = self.embedding_provider.embed_text(query)
        scored_chunks = []

        for idx, c in enumerate(pool):
            score = cosine_similarity(query_vec, c.embedding)
            try:
                chunk_idx = int(c.chunk_id.rsplit("_chunk_", 1)[-1])
            except ValueError:
                chunk_idx = idx
            scored_chunks.append({
                "chunk_id": c.chunk_id,
                "chunk_index": chunk_idx,
                "document": c.document_name,
                "text": c.text,
                "score": round(score, 4)
            })

        # Sort descending by similarity score
        scored_chunks.sort(key=lambda x: x["score"], reverse=True)
        return scored_chunks[:top_k]

    def build_rag_prompt(
        self,
        query: str,
        top_k: int = 4,
        document_names: Optional[List[str]] = None
    ) -> Tuple[str, List[Dict[str, Any]]]:
        """Retrieves chunks and builds augmented prompt with context and source citations."""
        if document_names:
            # For explicitly attached documents, include all chunks (up to 10) in order if the file is concise,
            # or fall back to similarity search for very large documents.
            all_attached_chunks: List[Dict[str, Any]] = []
            for name in document_names:
                all_attached_chunks.extend(self.get_document_chunks(name, limit=10))

            total_chars = sum(len(c["text"]) for c in all_attached_chunks)
            if all_attached_chunks and total_chars <= 8000:
                matches = all_attached_chunks
            else:
                matches = self.search(query, top_k=top_k, document_names=document_names)
                if not matches or all(m["score"] == 0.0 for m in matches):
                    matches = all_attached_chunks[:top_k]

            if not matches:
                return query, []

            context_str = "\n\n---\n\n".join(
                f"File: {m['document']}\n{m['text']}" for m in matches
            )

            rag_prompt = (
                f"The user has uploaded the following file content directly in this conversation.\n"
                f"You already have the full text below — do NOT say you cannot access or read files.\n"
                f"Answer the user's request directly using the uploaded content.\n\n"
                f"UPLOADED CONTENT:\n{context_str}\n\n"
                f"USER REQUEST: {query}\n\n"
                f"RESPONSE:"
            )
            return rag_prompt, matches

        matches = self.search(query, top_k=top_k)
        if not matches:
            return query, []

        context_str = "\n\n---\n\n".join(
            f"[Source: {m['document']} (Score: {m['score']})]\n{m['text']}" for m in matches
        )

        rag_prompt = (
            f"You are a helpful AI assistant with access to reference documents.\n"
            f"Use the following reference documents to answer the question accurately and provide citations.\n"
            f"If the answer is not contained in the documents, state that clearly.\n\n"
            f"REFERENCE DOCUMENTS:\n{context_str}\n\n"
            f"USER QUESTION: {query}\n\n"
            f"ANSWER:"
        )

        return rag_prompt, matches

    def save_index(self):
        """Persists indexed chunks to disk."""
        data = [c.to_dict() for c in self.chunks]
        with open(self.storage_file, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)

    def load_index(self):
        """Loads index from disk if available."""
        if self.storage_file.exists():
            try:
                with open(self.storage_file, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    self.chunks = [DocumentChunk.from_dict(d) for d in data]
                self._recompute_embeddings()
            except Exception as e:
                logger.error(f"Failed to load RAG index: {e}")

rag_engine = RAGEngine()

