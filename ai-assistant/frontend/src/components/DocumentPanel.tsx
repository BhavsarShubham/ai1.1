"use client";

import { useState, useEffect, useRef } from "react";
import * as api from "@/lib/api";
import type { DocumentsResponse } from "@/types";

interface DocumentPanelProps {
  onClose: () => void;
}

export function DocumentPanel({ onClose }: DocumentPanelProps) {
  const [docs, setDocs] = useState<DocumentsResponse | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isReindexing, setIsReindexing] = useState(false);
  const [uploadMessage, setUploadMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadDocuments();
  }, []);

  const loadDocuments = async () => {
    try {
      const data = await api.getDocuments();
      setDocs(data);
    } catch {
      // Backend may not be running
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setUploadMessage(null);
    try {
      const result = await api.uploadDocument(file);
      setUploadMessage(
        `✅ "${result.filename}" uploaded — ${result.chunks_indexed} chunks indexed`
      );
      await loadDocuments();
    } catch (err) {
      setUploadMessage(
        `❌ Upload failed: ${err instanceof Error ? err.message : "Unknown error"}`
      );
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleReindex = async () => {
    setIsReindexing(true);
    try {
      const result = await api.reindexDocuments();
      setUploadMessage(
        `✅ Reindexed: ${result.total_chunks} total chunks across ${Object.keys(result.indexed_files).length} files`
      );
      await loadDocuments();
    } catch {
      setUploadMessage("❌ Reindex failed.");
    } finally {
      setIsReindexing(false);
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="w-80 border-l border-slate-700 bg-surface flex flex-col h-full shrink-0">
      {/* Header */}
      <div className="flex items-center justify-between p-3 border-b border-slate-700">
        <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
          📁 Knowledge Base
        </h3>
        <button
          onClick={onClose}
          className="p-1 hover:bg-surface-lighter rounded transition-colors text-slate-400"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Stats */}
      {docs && (
        <div className="px-3 py-2 border-b border-slate-700/50 bg-surface-light/30">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>📊 {docs.indexed_chunks_total} chunks indexed</span>
            <span>{docs.files_in_storage.length} files</span>
          </div>
        </div>
      )}

      {/* Upload */}
      <div className="p-3 border-b border-slate-700/50">
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.txt,.md,.text,.markdown"
          onChange={handleUpload}
          className="hidden"
        />
        <div className="flex gap-2">
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-brand-600 hover:bg-brand-700 disabled:bg-slate-700 text-white text-xs rounded-lg transition-colors"
          >
            {isUploading ? (
              <>
                <svg className="w-3.5 h-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Uploading...
              </>
            ) : (
              <>⬆ Upload</>
            )}
          </button>
          <button
            onClick={handleReindex}
            disabled={isReindexing}
            className="px-3 py-2 bg-surface-lighter hover:bg-slate-600 disabled:bg-slate-700 text-slate-300 text-xs rounded-lg transition-colors"
          >
            {isReindexing ? "..." : "🔄 Reindex"}
          </button>
        </div>
        {uploadMessage && (
          <p className="text-xs mt-2 text-slate-400">{uploadMessage}</p>
        )}
      </div>

      {/* Document List */}
      <div className="flex-1 overflow-y-auto scrollbar-thin p-2 space-y-1">
        {docs?.database_records.length === 0 && docs?.files_in_storage.length === 0 ? (
          <div className="text-center py-6 text-slate-500 text-xs">
            <p>No documents indexed yet.</p>
            <p className="mt-1">Upload PDF, TXT, or MD files.</p>
          </div>
        ) : (
          docs?.database_records.map((doc) => (
            <div
              key={doc.id}
              className="px-3 py-2.5 rounded-lg bg-surface-light/50 border border-slate-700/50"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-slate-200 truncate">
                    {doc.filename}
                  </p>
                  <div className="flex items-center gap-2 mt-1 text-[10px] text-slate-500">
                    <span>{formatSize(doc.file_size_bytes)}</span>
                    <span>·</span>
                    <span>{doc.chunk_count} chunks</span>
                    <span>·</span>
                    <span className={doc.status === "indexed" ? "text-emerald-500" : "text-amber-500"}>
                      {doc.status}
                    </span>
                  </div>
                </div>
                <span className="text-lg shrink-0">
                  {doc.file_type === ".pdf" ? "📕" : doc.file_type === ".md" ? "📝" : "📄"}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
