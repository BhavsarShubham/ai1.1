"use client";

import { useState } from "react";
import { BookOpen, ChevronRight } from "lucide-react";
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
        className="flex items-center gap-1.5 text-xs font-medium text-brand-400 hover:text-brand-300 transition-colors"
      >
        <ChevronRight
          className={`w-3.5 h-3.5 transition-transform ${isOpen ? "rotate-90" : ""}`}
        />
        <BookOpen className="w-3.5 h-3.5" />
        Sources ({sources.length} citations)
      </button>

      {isOpen && (
        <div className="mt-2 space-y-2 pl-3 border-l border-brand-500/30">
          {sources.map((source, i) => (
            <div key={i} className="bg-surface-light/80 border border-white/[0.06] rounded-xl p-3 text-xs">
              <div className="flex items-center justify-between mb-1.5">
                <span className="flex items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded-md bg-brand-500/15 text-brand-300 font-mono text-[10px]">
                    #{i + 1}
                  </span>
                  <span className="font-medium text-zinc-200">
                    {source.document}
                  </span>
                </span>
                <span className="text-zinc-500 text-[10px] font-mono">
                  {(source.score * 100).toFixed(0)}% match
                </span>
              </div>
              <p className="text-zinc-400 leading-relaxed line-clamp-3">
                {source.text}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
