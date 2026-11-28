"use client";

import type { ChatMode } from "@/types";

interface ModeSelectorProps {
  mode: ChatMode;
  onModeChange: (mode: ChatMode) => void;
}

const modes: { value: ChatMode; label: string; icon: string }[] = [
  { value: "direct", label: "Direct Chat", icon: "💬" },
  { value: "rag", label: "Document RAG", icon: "📄" },
  { value: "agent", label: "Agent", icon: "🤖" },
];

export function ModeSelector({ mode, onModeChange }: ModeSelectorProps) {
  return (
    <div className="flex items-center gap-1 bg-surface rounded-lg p-1 w-fit">
      {modes.map((m) => (
        <button
          key={m.value}
          onClick={() => onModeChange(m.value)}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
            mode === m.value
              ? "bg-brand-600 text-white shadow-sm"
              : "text-slate-400 hover:text-slate-200 hover:bg-surface-lighter"
          }`}
        >
          <span>{m.icon}</span>
          {m.label}
        </button>
      ))}
    </div>
  );
}
