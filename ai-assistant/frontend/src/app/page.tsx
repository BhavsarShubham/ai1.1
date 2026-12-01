"use client";

import { useState, useEffect, useCallback } from "react";
import { Sparkles, PanelLeft } from "lucide-react";
import { Sidebar } from "@/components/Sidebar";
import { ChatArea } from "@/components/ChatArea";
import { HealthBadge } from "@/components/HealthBadge";
import type { Session, Message, ChatMode, HealthResponse } from "@/types";
import * as api from "@/lib/api";

export default function Home() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [mode, setMode] = useState<ChatMode>("direct");
  const [isLoading, setIsLoading] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Load sessions on mount
  useEffect(() => {
    loadSessions();
    loadHealth();
  }, []);

  const loadHealth = async () => {
    try {
      const h = await api.getHealth();
      setHealth(h);
    } catch {
      // Backend may not be running
    }
  };

  const loadSessions = async () => {
    try {
      const data = await api.getSessions();
      setSessions(data);
    } catch {
      // Backend not available
    }
  };

  const loadSessionMessages = useCallback(async (sessionId: string) => {
    try {
      const detail = await api.getSession(sessionId);
      setMessages(detail.messages);
      setActiveSessionId(sessionId);
      setError(null);
    } catch (err) {
      setError("Failed to load session messages.");
    }
  }, []);

  const handleNewSession = async () => {
    setActiveSessionId(null);
    setMessages([]);
    setError(null);
  };

  const handleSelectSession = async (sessionId: string) => {
    await loadSessionMessages(sessionId);
  };

  const handleDeleteSession = async (sessionId: string) => {
    try {
      await api.deleteSession(sessionId);
      if (activeSessionId === sessionId) {
        setActiveSessionId(null);
        setMessages([]);
      }
      await loadSessions();
    } catch {
      setError("Failed to delete session.");
    }
  };

  const handleSendMessage = async (content: string, attachedDocuments?: string[]) => {
    if ((!content.trim() && (!attachedDocuments || attachedDocuments.length === 0)) || isLoading) return;

    const displayContent =
      attachedDocuments && attachedDocuments.length > 0
        ? `[Attached: ${attachedDocuments.join(", ")}]\n${content}`
        : content;

    // Optimistically add user message
    const userMsg: Message = {
      id: `temp-${Date.now()}`,
      role: "user",
      content: displayContent,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);
    setError(null);

    try {
      const response = await api.sendChat({
        session_id: activeSessionId || undefined,
        message: content,
        mode,
        attached_documents: attachedDocuments && attachedDocuments.length > 0 ? attachedDocuments : undefined,
      });

      // If new session was created, update state
      if (!activeSessionId) {
        setActiveSessionId(response.session_id);
        await loadSessions();
      }

      const assistantMsg: Message = {
        id: `resp-${Date.now()}`,
        role: "assistant",
        content: response.reply,
        sources: response.sources,
        reasoning: response.steps,
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Failed to send message";
      setError(errorMsg);
      // Remove optimistic user message on error
      setMessages((prev) => prev.filter((m) => m.id !== userMsg.id));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <Sidebar
        sessions={sessions}
        activeSessionId={activeSessionId}
        isOpen={isSidebarOpen}
        onToggle={() => setIsSidebarOpen(!isSidebarOpen)}
        onNewSession={handleNewSession}
        onSelectSession={handleSelectSession}
        onDeleteSession={handleDeleteSession}
      />

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 relative">
        {/* Top Bar */}
        <header className="h-14 flex items-center justify-between px-4 border-b border-white/[0.06] bg-surface/70 backdrop-blur-xl sticky top-0 z-10">
          <div className="flex items-center gap-3">
            {!isSidebarOpen && (
              <button
                onClick={() => setIsSidebarOpen(true)}
                className="p-2 hover:bg-white/[0.06] rounded-lg transition-colors text-zinc-400 hover:text-zinc-100"
                title="Open sidebar"
              >
                <PanelLeft className="w-4 h-4" />
              </button>
            )}
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-brand-500 to-violet-600 flex items-center justify-center shadow-md shadow-brand-500/20">
                <Sparkles className="w-3.5 h-3.5 text-white" />
              </div>
              <h1 className="text-sm font-semibold tracking-tight text-zinc-100">
                AI Assistant
              </h1>
            </div>
            <HealthBadge health={health} />
          </div>
        </header>

        {/* Chat Area */}
        <div className="flex flex-1 overflow-hidden">
          <ChatArea
            messages={messages}
            mode={mode}
            isLoading={isLoading}
            error={error}
            onSendMessage={handleSendMessage}
            onModeChange={setMode}
          />
        </div>
      </main>
    </div>
  );
}
