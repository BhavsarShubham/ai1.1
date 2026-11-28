"use client";

import { useState, useEffect, useCallback } from "react";
import { Sidebar } from "@/components/Sidebar";
import { ChatArea } from "@/components/ChatArea";
import { DocumentPanel } from "@/components/DocumentPanel";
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
  const [isDocPanelOpen, setIsDocPanelOpen] = useState(false);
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

  const handleSendMessage = async (content: string) => {
    if (!content.trim() || isLoading) return;

    // Optimistically add user message
    const userMsg: Message = {
      id: `temp-${Date.now()}`,
      role: "user",
      content,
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
      <main className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="flex items-center justify-between px-4 py-3 border-b border-slate-700 bg-surface-light/50 backdrop-blur">
          <div className="flex items-center gap-3">
            {!isSidebarOpen && (
              <button
                onClick={() => setIsSidebarOpen(true)}
                className="p-2 hover:bg-surface-lighter rounded-lg transition-colors"
                title="Open sidebar"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
            )}
            <h1 className="text-lg font-semibold text-slate-100 flex items-center gap-2">
              <span className="text-xl">🤖</span>
              AI Assistant
            </h1>
            <HealthBadge health={health} />
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsDocPanelOpen(!isDocPanelOpen)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition-colors ${
                isDocPanelOpen
                  ? "bg-brand-600 text-white"
                  : "bg-surface-lighter text-slate-300 hover:bg-slate-600"
              }`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Documents
            </button>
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
          {isDocPanelOpen && (
            <DocumentPanel onClose={() => setIsDocPanelOpen(false)} />
          )}
        </div>
      </main>
    </div>
  );
}
