"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import { AgentTrace } from "@/components/AgentTrace";
import { SourceCitations } from "@/components/SourceCitations";
import type { Message } from "@/types";

interface ChatMessageProps {
  message: Message;
}

export function ChatMessage({ message }: ChatMessageProps) {
  const isUser = message.role === "user";

  return (
    <div className={`flex items-start gap-3 py-4 ${isUser ? "" : ""}`}>
      {/* Avatar */}
      <div
        className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm shrink-0 ${
          isUser
            ? "bg-brand-600/20 text-brand-400"
            : "bg-emerald-600/20 text-emerald-400"
        }`}
      >
        {isUser ? "👤" : "🤖"}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs font-medium text-slate-400 uppercase">
            {isUser ? "You" : "Assistant"}
          </span>
          <span className="text-xs text-slate-600">
            {new Date(message.created_at).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
        </div>

        {isUser ? (
          <p className="text-slate-200 text-sm leading-relaxed whitespace-pre-wrap">
            {message.content}
          </p>
        ) : (
          <div className="prose-chat text-sm text-slate-300">
            <ReactMarkdown>{message.content}</ReactMarkdown>
          </div>
        )}

        {/* Source Citations */}
        {message.sources && message.sources.length > 0 && (
          <SourceCitations sources={message.sources} />
        )}

        {/* Agent Reasoning Trace */}
        {message.reasoning && message.reasoning.length > 0 && (
          <AgentTrace steps={message.reasoning} />
        )}
      </div>
    </div>
  );
}
