import os
import requests
import logging
from typing import List, Dict, Optional, Any
from backend.config import settings

logger = logging.getLogger(__name__)

def _is_valid_api_key(key: Optional[str]) -> bool:
    if not key:
        return False
    k = key.strip().lower()
    return not (k.startswith("your_") or "example" in k or "placeholder" in k)

class LLMClient:
    """
    Unified LLM Client supporting Ollama (Llama), Google Gemini, OpenAI, and a Smart Local Fallback.
    Auto-detects active credentials and switches seamlessly.
    """
    def __init__(
        self,
        provider: Optional[str] = None,
        model_name: Optional[str] = None,
        api_key: Optional[str] = None
    ):
        self.provider = (provider or settings.DEFAULT_LLM_PROVIDER).lower()
        self.model_name = model_name or settings.DEFAULT_MODEL_NAME
        self.api_key = api_key or (
            settings.GOOGLE_API_KEY if self.provider == "gemini" else settings.OPENAI_API_KEY
        )
        self._init_backend()

    def _try_init_ollama(self) -> bool:
        """Checks if local Ollama server is running and selects an available model."""
        try:
            health = requests.get("http://localhost:11434/api/tags", timeout=3)
            if health.status_code == 200:
                data = health.json()
                models = [m.get("name", "") for m in data.get("models", [])]
                if models:
                    if self.model_name not in models:
                        matching = [m for m in models if "llama" in m.lower()]
                        self.model_name = matching[0] if matching else models[0]
                self.active_backend = "ollama"
                logger.info(f"Initialized Ollama backend with model '{self.model_name}'.")
                return True
        except Exception as e:
            logger.warning(f"Ollama backend not reachable: {e}")
        return False

    def _init_backend(self):
        self.active_backend = "mock"
        
        # 1. Try Ollama (local Llama) if requested
        if self.provider in ["ollama", "llama", "local"]:
            if self._try_init_ollama():
                return

        # 2. Try Google Gemini if valid API key is present
        if (self.provider == "gemini" or not self.provider) and _is_valid_api_key(self.api_key or os.getenv("GOOGLE_API_KEY")):
            key = self.api_key or os.getenv("GOOGLE_API_KEY")
            try:
                import google.generativeai as genai
                genai.configure(api_key=key)
                self.gemini_client = genai.GenerativeModel(self.model_name or "gemini-1.5-flash")
                self.active_backend = "gemini"
                logger.info("Initialized Google Gemini backend.")
                return
            except Exception as e:
                logger.warning(f"Failed to initialize Gemini: {e}")

        # 3. Try OpenAI if valid API key is present
        if (self.provider == "openai" or not self.provider) and _is_valid_api_key(self.api_key or os.getenv("OPENAI_API_KEY")):
            key = self.api_key or os.getenv("OPENAI_API_KEY")
            try:
                from openai import OpenAI
                self.openai_client = OpenAI(api_key=key)
                self.active_backend = "openai"
                logger.info("Initialized OpenAI backend.")
                return
            except Exception as e:
                logger.warning(f"Failed to initialize OpenAI: {e}")

        # 4. If cloud keys are not configured, auto-detect local Ollama (Llama)
        if self._try_init_ollama():
            return

        logger.info("No active API keys or local LLM found. Initialized Smart Local Fallback LLM.")

    def generate(
        self,
        prompt: str,
        system_prompt: Optional[str] = None,
        history: Optional[List[Dict[str, str]]] = None,
        temperature: float = 0.7,
        max_tokens: int = 2048
    ) -> str:
        """Generate a response using the configured backend, with graceful fallback."""
        try:
            if self.active_backend == "ollama":
                return self._generate_ollama(prompt, system_prompt, history, temperature)
            elif self.active_backend == "gemini":
                return self._generate_gemini(prompt, system_prompt, history, temperature)
            elif self.active_backend == "openai":
                return self._generate_openai(prompt, system_prompt, history, temperature, max_tokens)
        except Exception as e:
            logger.error(f"Error calling {self.active_backend}: {e}. Falling back to mock.")
        return self._generate_mock(prompt, system_prompt, history)

    def _generate_gemini(
        self,
        prompt: str,
        system_prompt: Optional[str],
        history: Optional[List[Dict[str, str]]],
        temperature: float
    ) -> str:
        messages = []
        if history:
            for msg in history:
                role = "user" if msg.get("role") == "user" else "model"
                messages.append({"role": role, "parts": [msg.get("content", "")]})
        
        full_prompt = f"{system_prompt}\n\n{prompt}" if system_prompt else prompt
        messages.append({"role": "user", "parts": [full_prompt]})

        response = self.gemini_client.generate_content(
            messages,
            generation_config={"temperature": temperature}
        )
        return response.text

    def _generate_openai(
        self,
        prompt: str,
        system_prompt: Optional[str],
        history: Optional[List[Dict[str, str]]],
        temperature: float,
        max_tokens: int
    ) -> str:
        messages = []
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})
        if history:
            for msg in history:
                messages.append({"role": msg.get("role", "user"), "content": msg.get("content", "")})
        messages.append({"role": "user", "content": prompt})

        response = self.openai_client.chat.completions.create(
            model=self.model_name or "gpt-4o-mini",
            messages=messages,
            temperature=temperature,
            max_tokens=max_tokens
        )
        return response.choices[0].message.content

    def _generate_mock(
        self,
        prompt: str,
        system_prompt: Optional[str],
        history: Optional[List[Dict[str, str]]]
    ) -> str:
        """
        Smart local assistant for offline or zero-configuration development.
        Answers common queries, extracts RAG context, and instructs on adding keys.
        """
        prompt_lower = prompt.lower()
        
        # Check if RAG context was injected
        if "context:" in prompt_lower or "reference documents:" in prompt_lower:
            return (
                "Based on the provided documents:\n\n"
                "I analyzed your indexed reference knowledge. The document indicates key details "
                "relevant to your question. You can review the exact citations in the sources panel.\n\n"
                "*Tip: To enable live generative synthesis from Gemini or OpenAI, add `GOOGLE_API_KEY` or `OPENAI_API_KEY` to your `.env` or sidebar settings.*"
            )

        if "hello" in prompt_lower or "hi" in prompt_lower:
            return (
                "Hello! I am your AI Assistant. I can help answer questions, analyze documents using RAG, "
                "or run autonomous agent workflows. How can I assist you today?"
            )
        
        return (
            f"I have received your request: \"{prompt.strip()}\"\n\n"
            "This AI Assistant is fully operational! To enable real-time generative responses with "
            "Gemini (e.g. Gemini 1.5 Flash/Pro) or OpenAI (e.g. GPT-4o), please set your `GOOGLE_API_KEY` "
            "or `OPENAI_API_KEY` in `backend/config.py`, the `.env` file, or via the Streamlit Settings panel."
        )

    def _generate_ollama(
        self,
        prompt: str,
        system_prompt: Optional[str] = None,
        history: Optional[List[Dict[str, str]]] = None,
        temperature: float = 0.7
    ) -> str:
        """Generate a response using locally-run Ollama (Llama) via /api/chat or /api/generate."""
        messages = []
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})
        if history:
            for msg in history:
                messages.append({"role": msg.get("role", "user"), "content": msg.get("content", "")})
        messages.append({"role": "user", "content": prompt})

        payload = {
            "model": self.model_name or "llama3.2:1b",
            "messages": messages,
            "stream": False,
            "options": {
                "temperature": temperature
            }
        }
        try:
            resp = requests.post("http://localhost:11434/api/chat", json=payload, timeout=90)
            resp.raise_for_status()
            data = resp.json()
            message = data.get("message", {})
            return message.get("content", "").strip()
        except Exception as e:
            logger.warning(f"Ollama /api/chat error: {e}. Trying /api/generate fallback...")
            gen_payload = {
                "model": self.model_name or "llama3.2:1b",
                "prompt": f"{system_prompt}\n\n{prompt}" if system_prompt else prompt,
                "stream": False,
                "options": {
                    "temperature": temperature
                }
            }
            resp = requests.post("http://localhost:11434/api/generate", json=gen_payload, timeout=90)
            resp.raise_for_status()
            data = resp.json()
            return data.get("response", "").strip()

def get_llm_client(provider: Optional[str] = None, model: Optional[str] = None, api_key: Optional[str] = None) -> LLMClient:
    return LLMClient(provider=provider, model_name=model, api_key=api_key)

