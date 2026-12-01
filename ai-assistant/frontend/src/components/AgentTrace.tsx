"use client";

import { useState } from "react";
import { ChevronRight, Search } from "lucide-react";
import type { AgentStep } from "@/types";

interface AgentTraceProps {
  steps: AgentStep[];
}

export function AgentTrace({ steps }: AgentTraceProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="mt-3">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1.5 text-xs font-medium text-amber-400 hover:text-amber-300 transition-colors"
      >
        <ChevronRight
          className={`w-3.5 h-3.5 transition-transform ${isOpen ? "rotate-90" : ""}`}
        />
        <Search className="w-3.5 h-3.5" />
        Agent Reasoning Trace ({steps.length} steps)
      </button>

      {isOpen && (
        <div className="mt-2 space-y-2 pl-3 border-l border-amber-500/30">
          {steps.map((step, i) => (
            <div key={i} className="bg-surface-light/80 border border-white/[0.06] rounded-xl p-3 text-xs">
              <div className="flex items-center gap-2 mb-1.5">
                <span className="px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-300 font-mono text-[10px]">
                  Step {step.iteration}
                </span>
                {step.action !== "Complete" && (
                  <span className="px-1.5 py-0.5 rounded-md bg-brand-500/15 text-brand-300 font-mono text-[10px]">
                    {step.action}
                  </span>
                )}
              </div>
              <p className="text-zinc-400 mb-1">
                <span className="text-zinc-500 font-medium">Thought:</span>{" "}
                {step.thought}
              </p>
              {step.input && (
                <p className="text-zinc-400 mb-1">
                  <span className="text-zinc-500 font-medium">Input:</span>{" "}
                  <code className="bg-zinc-900 px-1.5 py-0.5 rounded text-emerald-400 font-mono">
                    {step.input}
                  </code>
                </p>
              )}
              <p className="text-zinc-400">
                <span className="text-zinc-500 font-medium">Observation:</span>{" "}
                {step.observation}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
