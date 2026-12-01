"use client";

import { Link2, Zap } from "lucide-react";
import type { HealthResponse } from "@/types";

interface HealthBadgeProps {
  health: HealthResponse | null;
}

export function HealthBadge({ health }: HealthBadgeProps) {
  if (!health) {
    return (
      <span className="flex items-center gap-1.5 px-2 py-1 rounded-full text-xs bg-red-500/10 text-red-400 border border-red-500/20">
        <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
        Offline
      </span>
    );
  }

  const backendColor =
    health.llm_backend === "mock"
      ? "text-amber-400 bg-amber-500/10 border-amber-500/20"
      : "text-emerald-400 bg-emerald-500/10 border-emerald-500/20";

  return (
    <div className="flex items-center gap-1.5">
      <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
        Online
      </span>
      <span className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border ${backendColor}`}>
        {health.llm_backend === "mock" ? (
          <Zap className="w-3 h-3" />
        ) : (
          <Link2 className="w-3 h-3" />
        )}
        {health.llm_backend}
      </span>
    </div>
  );
}
