import re
import math
from typing import List, Dict
import numpy as np

class BaseEmbeddingProvider:
    def embed_text(self, text: str) -> List[float]:
        raise NotImplementedError
    
    def embed_batch(self, texts: List[str]) -> List[List[float]]:
        return [self.embed_text(t) for t in texts]

def cosine_similarity(v1: List[float], v2: List[float]) -> float:
    """Calculates cosine similarity between two numeric vectors."""
    a = np.array(v1, dtype=float)
    b = np.array(v2, dtype=float)
    norm_a = np.linalg.norm(a)
    norm_b = np.linalg.norm(b)
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return float(np.dot(a, b) / (norm_a * norm_b))

class TFIDFEmbeddingProvider(BaseEmbeddingProvider):
    """
    Lightweight, self-contained TF-IDF embedding provider.
    Zero external API dependencies, runs instantly offline, and handles lexical matching for RAG.
    """
    def __init__(self, vocabulary_size: int = 4096):
        self.vocab: Dict[str, int] = {}
        self.idf: Dict[str, float] = {}
        self.vocabulary_size = vocabulary_size

    def _tokenize(self, text: str) -> List[str]:
        tokens = re.findall(r"\b[a-zA-Z0-9_]{2,}\b", text.lower())
        return tokens

    def fit(self, documents: List[str]):
        """Fit vocabulary and compute inverse document frequency (IDF)."""
        doc_count = len(documents)
        if doc_count == 0:
            return

        df: Dict[str, int] = {}
        for doc in documents:
            tokens = set(self._tokenize(doc))
            for t in tokens:
                df[t] = df.get(t, 0) + 1

        # Sort by frequency and build vocab
        sorted_terms = sorted(df.items(), key=lambda x: x[1], reverse=True)[:self.vocabulary_size]
        self.vocab = {term: idx for idx, (term, _) in enumerate(sorted_terms)}
        
        # Compute smooth IDF: log((N + 1) / (df + 1)) + 1
        self.idf = {
            term: math.log((doc_count + 1) / (df.get(term, 0) + 1)) + 1.0
            for term in self.vocab
        }

    def embed_text(self, text: str) -> List[float]:
        tokens = self._tokenize(text)
        vec = [0.0] * len(self.vocab)
        if not tokens or not self.vocab:
            return [0.0] * max(len(self.vocab), 1)

        # Term frequency
        tf: Dict[str, int] = {}
        for t in tokens:
            tf[t] = tf.get(t, 0) + 1

        for term, count in tf.items():
            if term in self.vocab:
                idx = self.vocab[term]
                # Log-scaled TF * IDF
                tf_score = 1 + math.log(count) if count > 0 else 0
                vec[idx] = tf_score * self.idf.get(term, 1.0)

        # Normalize L2
        norm = math.sqrt(sum(x * x for x in vec))
        if norm > 0:
            vec = [x / norm for x in vec]
        return vec

class GeminiEmbeddingProvider(BaseEmbeddingProvider):
    """Google Gemini Embedding API provider."""
    def __init__(self, api_key: str, model: str = "models/text-embedding-004"):
        self.api_key = api_key
        self.model = model
        try:
            import google.generativeai as genai
            genai.configure(api_key=api_key)
            self.genai = genai
        except ImportError:
            self.genai = None

    def embed_text(self, text: str) -> List[float]:
        if not self.genai or not self.api_key:
            raise RuntimeError("Google GenerativeAI is not installed or API key missing.")
        res = self.genai.embed_content(
            model=self.model,
            content=text,
            task_type="retrieval_document"
        )
        return res["embedding"]

class OpenAIEmbeddingProvider(BaseEmbeddingProvider):
    """OpenAI Embedding API provider."""
    def __init__(self, api_key: str, model: str = "text-embedding-3-small"):
        self.api_key = api_key
        self.model = model
        try:
            from openai import OpenAI
            self.client = OpenAI(api_key=api_key)
        except ImportError:
            self.client = None

    def embed_text(self, text: str) -> List[float]:
        if not self.client or not self.api_key:
            raise RuntimeError("OpenAI client not installed or API key missing.")
        res = self.client.embeddings.create(input=text, model=self.model)
        return res.data[0].embedding

def get_embedding_provider(provider_type: str = "tfidf", api_key: str = "") -> BaseEmbeddingProvider:
    provider = provider_type.lower()
    if provider == "gemini" and api_key:
        return GeminiEmbeddingProvider(api_key)
    elif provider == "openai" and api_key:
        return OpenAIEmbeddingProvider(api_key)
    return TFIDFEmbeddingProvider()

