"use client";

import { useState } from "react";
import { ChevronsLeft, MessageSquare, Plus, Trash2 } from "lucide-react";
import type { Session } from "@/types";

interface SidebarProps {
  sessions: Session[];
  activeSessionId: string | null;
  isOpen: boolean;
  onToggle: () => void;
  onNewSession: () => void;
  onSelectSession: (id: string) => void;
  onDeleteSession: (id: string) => void;
}

export function Sidebar({
  sessions,
  activeSessionId,
  isOpen,
  onToggle,
  onNewSession,
  onSelectSession,
  onDeleteSession,
}: SidebarProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  if (!isOpen) return null;

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  return (
    <aside className="w-72 bg-surface-light/95 backdrop-blur-xl border-r border-white/[0.06] flex flex-col h-full shrink-0">
      {/* Header */}
      <div className="p-3.5 border-b border-white/[0.06]">
        <div className="flex items-center justify-between mb-3 px-1">
          <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-widest">
            History
          </span>
          <button
            onClick={onToggle}
            className="p-1.5 hover:bg-white/[0.06] rounded-lg transition-colors text-zinc-400 hover:text-zinc-100"
            title="Close sidebar"
          >
            <ChevronsLeft className="w-4 h-4" />
          </button>
        </div>
        <button
          onClick={onNewSession}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-brand-600 to-indigo-600 hover:from-brand-500 hover:to-indigo-500 text-white rounded-xl text-sm font-medium transition-all shadow-lg shadow-brand-600/20 active:scale-[0.99]"
        >
          <Plus className="w-4 h-4" />
          New Chat
        </button>
      </div>

      {/* Session List */}
      <div className="flex-1 overflow-y-auto scrollbar-thin p-2.5 space-y-1">
        {sessions.length === 0 ? (
          <div className="text-center py-10 px-4 text-zinc-500 text-xs">
            <div className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/[0.06] flex items-center justify-center mx-auto mb-3 text-zinc-400">
              <MessageSquare className="w-4 h-4" />
            </div>
            <p className="font-medium text-zinc-400">No conversations yet</p>
            <p className="mt-1 text-zinc-600">Start a new chat or drop a file</p>
          </div>
        ) : (
          sessions.map((session) => {
            const isActive = activeSessionId === session.id;
            return (
              <div
                key={session.id}
                className={`group relative flex items-center rounded-xl cursor-pointer transition-all ${
                  isActive
                    ? "bg-white/[0.07] border border-white/[0.1] shadow-sm"
                    : "hover:bg-white/[0.04] border border-transparent"
                }`}
                onMouseEnter={() => setHoveredId(session.id)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={() => onSelectSession(session.id)}
              >
                {isActive && (
                  <span className="absolute left-0 top-2.5 bottom-2.5 w-0.5 rounded-r-full bg-brand-400" />
                )}
                <div className="flex-1 min-w-0 px-3 py-2.5">
                  <p className={`text-sm font-medium truncate ${isActive ? "text-zinc-100" : "text-zinc-300"}`}>
                    {session.title}
                  </p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[11px] text-zinc-500">
                      {formatDate(session.created_at)}
                    </span>
                    {session.message_count !== undefined && (
                      <span className="text-[11px] text-zinc-600">
                        · {session.message_count} msgs
                      </span>
                    )}
                  </div>
                </div>
                {hoveredId === session.id && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteSession(session.id);
                    }}
                    className="p-1.5 mr-2 text-zinc-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                    title="Delete session"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Footer */}
      <div className="p-3 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-zinc-500">
        <span>AI Studio</span>
        <span className="px-1.5 py-0.5 rounded bg-white/[0.04] text-zinc-400 font-mono">v1.0</span>
      </div>
    </aside>
  );
}
