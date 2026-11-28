"use client";

import { useState } from "react";
import type { Source } from "@/types";

interface SourceCitationsProps {
  sources: Source[];
}

export function SourceCitations({ sources }: SourceCitationsProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="mt-3">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 text-xs font-medium text-brand-400 hover:text-brand-300 transition-colors"
      >
        <svg
          className={`w-3.5 h-3.5 transition-transform ${isOpen ? "rotate-90" : ""}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
        📚 Sources ({sources.length} citations)
      </button>

      {isOpen && (
        <div className="mt-2 space-y-2 pl-2 border-l-2 border-brand-500/30">
          {sources.map((source, i) => (
            <div key={i} className="bg-surface rounded-lg p-3 text-xs">
              <div className="flex items-center justify-between mb-1.5">
                <span className="flex items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded bg-brand-500/20 text-brand-400 font-mono text-[10px]">
                    #{i + 1}
                  </span>
                  <span className="font-medium text-slate-300">
                    {source.document}
                  </span>
                </span>
                <span className="text-slate-600 text-[10px]">
                  Score: {(source.score * 100).toFixed(1)}%
                </span>
              </div>
              <p className="text-slate-400 leading-relaxed line-clamp-3">
                {source.text}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
