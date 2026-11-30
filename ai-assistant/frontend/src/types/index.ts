// === Chat Types ===

export type ChatMode = "direct" | "rag" | "agent";

export interface ChatRequest {
  session_id?: string;
  message: string;
  mode: ChatMode;
  temperature?: number;
  provider?: string;
  model?: string;
  attached_documents?: string[];
}

export interface ChatResponse {
  session_id: string;
  reply: string;
  mode: string;
  sources?: Source[] | null;
  steps?: AgentStep[] | null;
}

export interface Source {
  document: string;
  text: string;
  score: number;
  chunk_index: number;
}

export interface AgentStep {
  iteration: number;
  thought: string;
  action: string;
  input: string;
  observation: string;
}

// === Session Types ===

export interface Session {
  id: string;
  title: string;
  created_at: string;
  updated_at?: string;
  message_count?: number;
}

export interface SessionDetail {
  id: string;
  title: string;
  created_at: string;
  messages: Message[];
}

export interface Message {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  reasoning?: AgentStep[] | null;
  sources?: Source[] | null;
  created_at: string;
}

// === Document Types ===

export interface DocumentRecord {
  id: string;
  filename: string;
  file_type: string;
  file_size_bytes: number;
  chunk_count: number;
  uploaded_at: string;
  status: string;
}

export interface DocumentsResponse {
  indexed_chunks_total: number;
  files_in_storage: string[];
  database_records: DocumentRecord[];
}

export interface UploadResponse {
  filename: string;
  chunks_indexed: number;
  status: string;
  file_size: number;
  file_type?: string;
  is_image?: boolean;
}

// === Health Types ===

export interface HealthResponse {
  status: string;
  app_name: string;
  version: string;
  llm_backend: string;
  embedding_provider: string;
  indexed_chunks: number;
  documents_indexed: string[];
}

// === Agent Types ===

export interface AgentRunRequest {
  objective: string;
  max_iterations?: number;
}

export interface AgentRunResponse {
  final_answer: string;
  steps: AgentStep[];
}
