"use client";

import { useState, useRef, useEffect } from "react";
import { ArrowUp, Bot, FileText, Image as ImageIcon, MessageSquare, Paperclip, Sparkles, X } from "lucide-react";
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
        <div className="absolute inset-0 z-20 bg-brand-600/15 border-2 border-dashed border-brand-400/70 flex items-center justify-center backdrop-blur-sm pointer-events-none">
          <div className="bg-surface-light px-6 py-4 rounded-2xl border border-brand-500/40 text-zinc-100 text-sm font-medium shadow-2xl flex items-center gap-2.5">
            <Paperclip className="w-4 h-4 text-brand-400" />
            Drop documents, images, or text files here
          </div>
        </div>
      )}
      {/* Messages */}
      <div className="flex-1 overflow-y-auto scrollbar-thin">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center px-4 py-10">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-500/10 border border-brand-500/20 text-brand-300 text-xs font-medium mb-5">
              <Sparkles className="w-3.5 h-3.5" />
              Multimodal &amp; Agent Workspace
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight bg-gradient-to-b from-white to-zinc-400 bg-clip-text text-transparent mb-3">
              What would you like to explore?
            </h2>
            <p className="text-zinc-400 text-sm max-w-md mb-8 leading-relaxed">
              Ask questions, attach PDFs, DOCX, images, or text files directly in chat,
              or switch to Agent mode for multi-step reasoning.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-w-xl w-full mb-6">
              {[
                {
                  icon: <MessageSquare className="w-5 h-5 text-brand-400" />,
                  title: "Chat & Files",
                  desc: "Conversational AI with instant doc, image & text Q&A",
                  m: "direct" as ChatMode,
                },
                {
                  icon: <Bot className="w-5 h-5 text-emerald-400" />,
                  title: "Autonomous Agent",
                  desc: "Multi-step reasoning with search, math & time tools",
                  m: "agent" as ChatMode,
                },
              ].map((item) => (
                <button
                  key={item.m}
                  onClick={() => onModeChange(item.m)}
                  className={`group p-4 rounded-2xl border text-left transition-all ${
                    mode === item.m
                      ? "border-brand-500/50 bg-brand-500/[0.08] shadow-lg shadow-brand-500/10"
                      : "border-white/[0.07] bg-surface-light/70 hover:border-white/[0.14] hover:bg-surface-lighter/60"
                  }`}
                >
                  <div className="w-9 h-9 rounded-xl bg-white/[0.05] border border-white/[0.06] flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                    {item.icon}
                  </div>
                  <div className="font-semibold text-sm text-zinc-100">{item.title}</div>
                  <div className="text-xs text-zinc-400 mt-1 leading-relaxed">{item.desc}</div>
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 max-w-xl">
              {[
                "Summarize an uploaded document",
                "What is 250 * 18 and what docs are loaded?",
                "Explain the key points in simple terms",
              ].map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => setInput(suggestion)}
                  className="px-3 py-1.5 rounded-full text-xs text-zinc-400 hover:text-zinc-100 bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.07] transition-colors"
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto py-6 px-4 space-y-2">
            {messages.map((msg) => (
              <ChatMessage key={msg.id} message={msg} />
            ))}
            {isLoading && (
              <div className="flex items-start gap-3.5 py-4">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500/20 to-teal-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4" />
                </div>
                <div className="flex items-center gap-1.5 pt-2.5">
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
        <div className="max-w-3xl w-full mx-auto px-4 mb-2">
          <div className="px-4 py-2.5 bg-red-500/10 border border-red-500/25 rounded-xl text-xs text-red-300">
            {error}
          </div>
        </div>
      )}

      {/* Floating Composer Dock */}
      <div className="px-4 pb-5 pt-2">
        <div className="max-w-3xl mx-auto">
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl bg-surface-light/90 backdrop-blur-xl border border-white/[0.1] focus-within:border-brand-500/50 focus-within:ring-2 focus-within:ring-brand-500/15 shadow-2xl shadow-black/40 transition-all"
          >
            {/* Attached Files Preview */}
            {attachments.length > 0 && (
              <div className="flex flex-wrap gap-2 px-3.5 pt-3">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs ${
                      att.error
                        ? "border-red-500/40 bg-red-500/10 text-red-300"
                        : "border-white/[0.08] bg-white/[0.04] text-zinc-200"
                    }`}
                  >
                    {att.isImage && att.previewUrl ? (
                      <img
                        src={att.previewUrl}
                        alt={att.filename}
                        className="w-6 h-6 rounded-md object-cover shrink-0"
                      />
                    ) : att.isImage ? (
                      <ImageIcon className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    ) : (
                      <FileText className="w-3.5 h-3.5 text-brand-400 shrink-0" />
                    )}
                    <span className="max-w-[160px] truncate font-medium">
                      {att.filename}
                    </span>
                    {att.uploading ? (
                      <span className="text-zinc-400 animate-pulse">Uploading...</span>
                    ) : att.error ? (
                      <span className="text-red-400 truncate max-w-[140px]" title={att.error}>
                        Failed
                      </span>
                    ) : att.status === "empty" ? (
                      <span className="text-amber-400" title="No text could be extracted from this file">
                        No text
                      </span>
                    ) : (
                      <span className="text-emerald-400 text-[11px]">
                        {att.isImage ? "Image" : `${att.chunksIndexed ?? 0} chunks`}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => removeAttachment(att.id)}
                      className="ml-0.5 p-0.5 rounded hover:bg-white/10 text-zinc-400 hover:text-zinc-100 transition-colors"
                      title="Remove attachment"
                    >
                      <X className="w-3 h-3" />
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
                  ? "Give the autonomous agent a goal..."
                  : "Ask anything, or attach a doc, image, or text file..."
              }
              rows={1}
              className="w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none"
              disabled={isLoading}
            />

            <div className="flex items-center justify-between px-3 pb-2.5 pt-1">
              <div className="flex items-center gap-2">
                <ModeSelector mode={mode} onModeChange={onModeChange} />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isLoading}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] disabled:opacity-50 transition-colors"
                  title="Attach document, image, or text file"
                >
                  <Paperclip className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Attach</span>
                </button>
              </div>
              <button
                type="submit"
                disabled={(!input.trim() && readyAttachments.length === 0) || isLoading || isUploadingAny}
                className="p-2 bg-brand-600 hover:bg-brand-500 disabled:bg-white/[0.06] disabled:text-zinc-600 disabled:cursor-not-allowed text-white rounded-xl transition-all shadow-sm shadow-brand-600/20"
                title="Send message"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
