"use client";

import { useState, useRef, useEffect } from "react";
import { ChatMessage } from "@/components/ChatMessage";
import { ModeSelector } from "@/components/ModeSelector";
import type { Message, ChatMode } from "@/types";

interface ChatAreaProps {
  messages: Message[];
  mode: ChatMode;
  isLoading: boolean;
  error: string | null;
  onSendMessage: (content: string) => void;
  onModeChange: (mode: ChatMode) => void;
}

export function ChatArea({
  messages,
  mode,
  isLoading,
  error,
  onSendMessage,
  onModeChange,
}: ChatAreaProps) {
  const [input, setInput] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;
    onSendMessage(input.trim());
    setInput("");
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
    <div className="flex-1 flex flex-col min-w-0">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto scrollbar-thin">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center px-4">
            <div className="text-6xl mb-4">🤖</div>
            <h2 className="text-2xl font-bold text-slate-200 mb-2">
              AI Assistant
            </h2>
            <p className="text-slate-400 max-w-md mb-6">
              Chat directly, query documents with RAG, or let the autonomous agent
              solve complex tasks with tools.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl w-full">
              {[
                {
                  icon: "💬",
                  title: "Direct Chat",
                  desc: "Multi-turn conversation with context memory",
                  m: "direct" as ChatMode,
                },
                {
                  icon: "📄",
                  title: "Document RAG",
                  desc: "Query indexed documents with citations",
                  m: "rag" as ChatMode,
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
          <form onSubmit={handleSubmit} className="flex items-end gap-3 mt-2">
            <div className="flex-1 relative">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  mode === "direct"
                    ? "Send a message..."
                    : mode === "rag"
                    ? "Ask about your documents..."
                    : "Give the agent a goal..."
                }
                rows={1}
                className="w-full resize-none rounded-xl border border-slate-600 bg-surface px-4 py-3 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500/50 transition-colors"
                disabled={isLoading}
              />
            </div>
            <button
              type="submit"
              disabled={!input.trim() || isLoading}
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
