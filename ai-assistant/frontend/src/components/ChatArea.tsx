"use client";

import { useState, useRef, useEffect } from "react";
import { ChatMessage } from "@/components/ChatMessage";
import { ModeSelector } from "@/components/ModeSelector";
import * as api from "@/lib/api";
import type { Message, ChatMode } from "@/types";

interface AttachedFile {
  id: string;
  filename: string;
  isImage: boolean;
  previewUrl?: string;
  uploading: boolean;
  error?: string;
  status?: string;
  chunksIndexed?: number;
}

interface ChatAreaProps {
  messages: Message[];
  mode: ChatMode;
  isLoading: boolean;
  error: string | null;
  onSendMessage: (content: string, attachedDocuments?: string[]) => void;
  onModeChange: (mode: ChatMode) => void;
}

const ACCEPTED_FILE_TYPES =
  ".pdf,.docx,.txt,.md,.text,.markdown,.csv,.json,.log,.py,.js,.ts,.png,.jpg,.jpeg,.webp,.gif,.bmp";

export function ChatArea({
  messages,
  mode,
  isLoading,
  error,
  onSendMessage,
  onModeChange,
}: ChatAreaProps) {
  const [input, setInput] = useState("");
  const [attachments, setAttachments] = useState<AttachedFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [input]);

  const uploadFiles = async (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    for (const file of fileArray) {
      const id = `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const isImage = file.type.startsWith("image/");
      const previewUrl = isImage ? URL.createObjectURL(file) : undefined;

      setAttachments((prev) => [
        ...prev,
        { id, filename: file.name, isImage, previewUrl, uploading: true },
      ]);

      try {
        const res = await api.uploadDocument(file);
        setAttachments((prev) =>
          prev.map((att) =>
            att.id === id
              ? {
                  ...att,
                  filename: res.filename,
                  uploading: false,
                  status: res.status,
                  chunksIndexed: res.chunks_indexed,
                  isImage: res.is_image ?? isImage,
                }
              : att
          )
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Upload failed";
        setAttachments((prev) =>
          prev.map((att) =>
            att.id === id ? { ...att, uploading: false, error: msg } : att
          )
        );
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      uploadFiles(e.target.files);
      e.target.value = "";
    }
  };

  const removeAttachment = (id: string) => {
    setAttachments((prev) => {
      const target = prev.find((a) => a.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((a) => a.id !== id);
    });
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    const files: File[] = [];
    for (const item of Array.from(items)) {
      if (item.kind === "file") {
        const file = item.getAsFile();
        if (file) files.push(file);
      }
    }
    if (files.length > 0) {
      uploadFiles(files);
    }
  };

  const readyAttachments = attachments.filter((a) => !a.uploading && !a.error);
  const isUploadingAny = attachments.some((a) => a.uploading);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if ((!input.trim() && readyAttachments.length === 0) || isLoading || isUploadingAny) return;
    const messageText = input.trim() || "Please analyze the attached file(s).";
    const attachedNames = readyAttachments.map((a) => a.filename);
    onSendMessage(messageText, attachedNames.length > 0 ? attachedNames : undefined);
    setInput("");
    attachments.forEach((a) => {
      if (a.previewUrl) URL.revokeObjectURL(a.previewUrl);
    });
    setAttachments([]);
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  return (
    <div
      className="flex-1 flex flex-col min-w-0 relative"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        setIsDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          uploadFiles(e.dataTransfer.files);
        }
      }}
    >
      {isDragging && (
        <div className="absolute inset-0 z-20 bg-brand-600/20 border-2 border-dashed border-brand-400 flex items-center justify-center backdrop-blur-xs pointer-events-none">
          <div className="bg-surface px-6 py-4 rounded-xl border border-brand-500 text-slate-100 text-sm font-medium shadow-lg">
            📎 Drop documents, images, or text files here to ask AI
          </div>
        </div>
      )}
      {/* Messages */}
      <div className="flex-1 overflow-y-auto scrollbar-thin">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center px-4">
            <div className="text-6xl mb-4">🤖</div>
            <h2 className="text-2xl font-bold text-slate-200 mb-2">
              AI Assistant
            </h2>
            <p className="text-slate-400 max-w-md mb-6">
              Chat directly, attach documents, images, or text to ask questions, or let
              the autonomous agent solve complex tasks with tools.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl w-full">
              {[
                {
                  icon: "💬",
                  title: "Chat",
                  desc: "Chat with memory or attach docs, images & text",
                  m: "direct" as ChatMode,
                },
                {
                  icon: "🤖",
                  title: "Agent Mode",
                  desc: "Autonomous reasoning with tool execution",
                  m: "agent" as ChatMode,
                },
              ].map((item) => (
                <button
                  key={item.m}
                  onClick={() => onModeChange(item.m)}
                  className={`p-4 rounded-xl border text-left transition-all hover:scale-[1.02] ${
                    mode === item.m
                      ? "border-brand-500 bg-brand-600/10"
                      : "border-slate-700 bg-surface-light hover:border-slate-600"
                  }`}
                >
                  <div className="text-2xl mb-2">{item.icon}</div>
                  <div className="font-medium text-sm text-slate-200">{item.title}</div>
                  <div className="text-xs text-slate-500 mt-1">{item.desc}</div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="max-w-4xl mx-auto py-4 px-4 space-y-1">
            {messages.map((msg) => (
              <ChatMessage key={msg.id} message={msg} />
            ))}
            {isLoading && (
              <div className="flex items-start gap-3 py-4">
                <div className="w-8 h-8 rounded-lg bg-emerald-600/20 text-emerald-400 flex items-center justify-center text-sm shrink-0">
                  🤖
                </div>
                <div className="flex items-center gap-1.5 pt-2">
                  <div className="w-2 h-2 bg-brand-400 rounded-full dot-1" />
                  <div className="w-2 h-2 bg-brand-400 rounded-full dot-2" />
                  <div className="w-2 h-2 bg-brand-400 rounded-full dot-3" />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Error Banner */}
      {error && (
        <div className="mx-4 mb-2 px-4 py-2 bg-red-500/10 border border-red-500/30 rounded-lg text-sm text-red-400">
          {error}
        </div>
      )}

      {/* Input Area */}
      <div className="border-t border-slate-700 bg-surface-light/30 p-4">
        <div className="max-w-4xl mx-auto">
          <ModeSelector mode={mode} onModeChange={onModeChange} />

          {/* Attached Files Preview */}
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-2">
              {attachments.map((att) => (
                <div
                  key={att.id}
                  className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs ${
                    att.error
                      ? "border-red-500/50 bg-red-500/10 text-red-300"
                      : "border-slate-600 bg-surface text-slate-200"
                  }`}
                >
                  {att.isImage && att.previewUrl ? (
                    <img
                      src={att.previewUrl}
                      alt={att.filename}
                      className="w-6 h-6 rounded object-cover shrink-0"
                    />
                  ) : (
                    <span>{att.isImage ? "🖼️" : "📄"}</span>
                  )}
                  <span className="max-w-[160px] truncate font-medium">
                    {att.filename}
                  </span>
                  {att.uploading ? (
                    <span className="text-slate-400 animate-pulse">Uploading...</span>
                  ) : att.error ? (
                    <span className="text-red-400 truncate max-w-[140px]" title={att.error}>
                      Failed
                    </span>
                  ) : att.status === "empty" ? (
                    <span className="text-amber-400" title="No text could be extracted from this file">
                      No text
                    </span>
                  ) : (
                    <span className="text-emerald-400">
                      {att.isImage ? "Image" : `${att.chunksIndexed ?? 0} chunks`}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => removeAttachment(att.id)}
                    className="ml-1 text-slate-400 hover:text-slate-200"
                    title="Remove attachment"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept={ACCEPTED_FILE_TYPES}
            onChange={handleFileChange}
            className="hidden"
          />

          <form onSubmit={handleSubmit} className="flex items-end gap-2 mt-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isLoading}
              className="shrink-0 p-3 bg-surface border border-slate-600 hover:border-brand-500 hover:bg-surface-lighter disabled:opacity-50 text-slate-300 rounded-xl transition-colors"
              title="Attach document, image, or text file"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"
                />
              </svg>
            </button>
            <div className="flex-1 relative">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                onPaste={handlePaste}
                placeholder={
                  attachments.length > 0
                    ? "Ask a question about your attached file(s)..."
                    : mode === "agent"
                    ? "Give the agent a goal..."
                    : "Send a message or attach a doc, image, or text..."
                }
                rows={1}
                className="w-full resize-none rounded-xl border border-slate-600 bg-surface px-4 py-3 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500/50 transition-colors"
                disabled={isLoading}
              />
            </div>
            <button
              type="submit"
              disabled={(!input.trim() && readyAttachments.length === 0) || isLoading || isUploadingAny}
              className="shrink-0 p-3 bg-brand-600 hover:bg-brand-700 disabled:bg-slate-700 disabled:cursor-not-allowed text-white rounded-xl transition-colors"
              title="Send message"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19V5m0 0l-7 7m7-7l7 7" />
              </svg>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
