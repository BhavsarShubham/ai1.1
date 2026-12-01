"use client";

import { Bot, MessageSquare } from "lucide-react";
import type { ChatMode } from "@/types";

interface ModeSelectorProps {
  mode: ChatMode;
  onModeChange: (mode: ChatMode) => void;
}

const modes: { value: ChatMode; label: string; icon: React.ReactNode }[] = [
  { value: "direct", label: "Chat", icon: <MessageSquare className="w-3.5 h-3.5" /> },
  { value: "agent", label: "Agent", icon: <Bot className="w-3.5 h-3.5" /> },
];

export function ModeSelector({ mode, onModeChange }: ModeSelectorProps) {
  return (
    <div className="inline-flex items-center gap-1 bg-white/[0.04] border border-white/[0.06] rounded-lg p-0.5">
      {modes.map((m) => (
        <button
          key={m.value}
          type="button"
          onClick={() => onModeChange(m.value)}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-all ${mode === m.value
              ? "bg-brand-600 text-white shadow-sm shadow-brand-600/30"
              : "text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]"
            }`}
        >
          {m.icon}
          {m.label}
        </button>
      ))}
    </div>
  );
}
