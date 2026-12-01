"use client";

import { useState } from "react";
import { Bot, Check, Copy, User } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { AgentTrace } from "@/components/AgentTrace";
import { SourceCitations } from "@/components/SourceCitations";
import type { Message } from "@/types";

interface ChatMessageProps {
  message: Message;
}

export function ChatMessage({ message }: ChatMessageProps) {
  const isUser = message.role === "user";
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="group flex items-start gap-3.5 py-3.5">
      {/* Avatar */}
      <div
        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
          isUser
            ? "bg-brand-500/15 border-brand-500/25 text-brand-300"
            : "bg-gradient-to-br from-emerald-500/20 to-teal-500/10 border-emerald-500/25 text-emerald-400"
        }`}
      >
        {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between mb-1.5">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-zinc-300">
              {isUser ? "You" : "Assistant"}
            </span>
            <span className="text-[11px] text-zinc-500">
              {new Date(message.created_at).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          </div>
          {!isUser && (
            <button
              type="button"
              onClick={handleCopy}
              className="opacity-0 group-hover:opacity-100 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] transition-all"
              title="Copy response"
            >
              {copied ? (
                <>
                  <Check className="w-3 h-3 text-emerald-400" />
                  <span className="text-emerald-400">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>Copy</span>
                </>
              )}
            </button>
          )}
        </div>

        {isUser ? (
          <div className="inline-block max-w-full rounded-2xl bg-white/[0.05] border border-white/[0.08] px-4 py-2.5 text-zinc-100 text-sm leading-relaxed whitespace-pre-wrap">
            {message.content}
          </div>
        ) : (
          <div className="prose-chat text-sm text-zinc-200 leading-relaxed">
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
