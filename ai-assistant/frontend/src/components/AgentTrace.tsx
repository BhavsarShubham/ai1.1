"use client";

import { useState } from "react";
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
        className="flex items-center gap-2 text-xs font-medium text-amber-400 hover:text-amber-300 transition-colors"
      >
        <svg
          className={`w-3.5 h-3.5 transition-transform ${isOpen ? "rotate-90" : ""}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
        🔍 Agent Reasoning Trace ({steps.length} steps)
      </button>

      {isOpen && (
        <div className="mt-2 space-y-2 pl-2 border-l-2 border-amber-500/30">
          {steps.map((step, i) => (
            <div key={i} className="bg-surface rounded-lg p-3 text-xs">
              <div className="flex items-center gap-2 mb-1.5">
                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 font-mono text-[10px]">
                  Step {step.iteration}
                </span>
                {step.action !== "Complete" && (
                  <span className="px-1.5 py-0.5 rounded bg-brand-500/20 text-brand-400 font-mono text-[10px]">
                    {step.action}
                  </span>
                )}
              </div>
              <p className="text-slate-400 mb-1">
                <span className="text-slate-500 font-medium">Thought:</span>{" "}
                {step.thought}
              </p>
              {step.input && (
                <p className="text-slate-400 mb-1">
                  <span className="text-slate-500 font-medium">Input:</span>{" "}
                  <code className="bg-slate-800 px-1 rounded text-emerald-400">
                    {step.input}
                  </code>
                </p>
              )}
              <p className="text-slate-400">
                <span className="text-slate-500 font-medium">Observation:</span>{" "}
                {step.observation}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
