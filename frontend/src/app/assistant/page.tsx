"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Bot,
  Loader2,
  Mic,
  MicOff,
  Plus,
  Send,
  Trash2,
  User,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { MarkdownView } from "@/components/ui/MarkdownView";
import { extractApiError, sendChatMessage } from "@/lib/api";
import { getSupabaseClient } from "@/lib/supabase";
import type { ChatTurn, SupportedLanguage } from "@/types/api";

interface ChatMessageUI extends ChatTurn {
  id: string;
  configured?: boolean;
}

interface ChatSessionItem {
  id: string;
  title: string;
  language: SupportedLanguage;
  updated_at: string;
}

const STARTER_QUESTIONS: Record<SupportedLanguage, string[]> = {
  en: [
    "How can I improve soil organic carbon naturally before sowing?",
    "What are safe early steps to check tomato leaf yellowing?",
    "How does drip irrigation save water in summer vegetable farming?",
  ],
  kn: [
    "ಬಿತ್ತನೆಗೆ ಮುನ್ನ ಮಣ್ಣಿನ ಸಾವಯವ ಇಂಗಾಲವನ್ನು ನೈಸರ್ಗಿಕವಾಗಿ ಹೇಗೆ ಹೆಚ್ಚಿಸಬಹುದು?",
    "ಟೊಮೆಟೊ ಎಲೆಗಳು ಹಳದಿ ಬಣ್ಣಕ್ಕೆ ತಿರುಗಿದಾಗ ತೆಗೆದುಕೊಳ್ಳಬೇಕಾದ ಪ್ರಾಥಮಿಕ ಕ್ರಮಗಳೇನು?",
    "ಬೇಸಿಗೆಯ ತರಕಾರಿ ಬೆಳೆಗಳಿಗೆ ಹನಿ ನೀರಾವರಿ ಹೇಗೆ ಸಹಕಾರಿಯಾಗಿದೆ?",
  ],
  hi: [
    "बुवाई से पहले मिट्टी में जैविक कार्बन प्राकृतिक रूप से कैसे बढ़ाएँ?",
    "टमाटर की पत्तियाँ पीली पड़ने पर शुरुआती सुरक्षित जाँच कैसे करें?",
    "गर्मियों की सब्जियों में ड्रिप सिंचाई पानी बचाने में कैसे मदद करती है?",
  ],
};

export default function AssistantPage() {
  const { user } = useAuth();
  const { language, setLanguage } = useLanguage();
  const { notify } = useToast();

  const [sessions, setSessions] = useState<ChatSessionItem[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageUI[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const [geminiWarning, setGeminiWarning] = useState<string | null>(null);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  useEffect(() => {
    async function loadSessions() {
      const supabase = getSupabaseClient();
      if (!supabase || !user) return;
      const { data, error } = await supabase
        .from("chat_sessions")
        .select("id, title, language, updated_at")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false })
        .limit(20);
      if (error) {
        notify("Could not load chat history", "Unable to retrieve saved conversations right now.", "error");
        return;
      }
      if (data) {
        setSessions(data as ChatSessionItem[]);
      }
    }
    loadSessions();
  }, [user, notify]);

  const loadSessionMessages = async (sid: string) => {
    const supabase = getSupabaseClient();
    if (!supabase || !user) return;
    const { data, error } = await supabase
      .from("chat_messages")
      .select("id, role, content")
      .eq("session_id", sid)
      .order("created_at", { ascending: true });
    if (error) {
      notify("Could not load conversation", "Unable to retrieve messages for this chat.", "error");
      return;
    }
    if (data) {
      setSessionId(sid);
      setMessages(
        data.map((m) => ({
          id: String(m.id),
          role: m.role as "user" | "assistant",
          content: String(m.content),
        }))
      );
    }
  };

  const handleNewChat = () => {
    setSessionId(null);
    setMessages([]);
    setGeminiWarning(null);
  };

  const handleClearConversation = async () => {
    if (sessionId && user) {
      const supabase = getSupabaseClient();
      if (supabase) {
        await supabase.from("chat_sessions").delete().eq("id", sessionId);
        setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      }
    }
    handleNewChat();
    notify("Conversation cleared", undefined, "info");
  };

  const handleVoiceInput = () => {
    const SpeechRecognitionCtor =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRecognitionCtor) {
      notify(
        "Voice input unavailable",
        "Your current browser does not support Web Speech recognition.",
        "info"
      );
      return;
    }

    const recognition = new SpeechRecognitionCtor() as {
      lang: string;
      interimResults: boolean;
      onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
    };

    recognition.lang = language === "kn" ? "kn-IN" : language === "hi" ? "hi-IN" : "en-IN";
    recognition.interimResults = false;
    setListening(true);

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      if (transcript) setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;

    const userTurn: ChatMessageUI = {
      id: `u-${Date.now()}`,
      role: "user",
      content: text,
    };

    const historyTurns: ChatTurn[] = messages.slice(-10).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, userTurn]);
    if (!textOverride) setInput("");
    setSending(true);
    setGeminiWarning(null);

    try {
      const res = await sendChatMessage({
        message: text,
        language,
        session_id: sessionId,
        history: historyTurns,
      });

      if (!res.configured) {
        setGeminiWarning(res.reply);
      }
      if (res.session_id && res.session_id !== sessionId) {
        setSessionId(res.session_id);
        setSessions((prev) => [
          {
            id: res.session_id!,
            title: text.slice(0, 60),
            language,
            updated_at: new Date().toISOString(),
          },
          ...prev,
        ]);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: res.reply,
          configured: res.configured,
        },
      ]);
    } catch (err) {
      const msg = extractApiError(err);
      notify("Assistant error", msg, "error");
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content: `**Error:** ${msg}`,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <AppShell
      title="AgriSense Assistant"
      subtitle="Multilingual farmer-friendly guidance powered by Google Gemini (English, ಕನ್ನಡ, हिन्दी)"
    >
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Session History Sidebar */}
        <aside className="rounded-2xl border border-emerald-200/80 bg-white p-4 shadow-xs dark:border-emerald-900/60 dark:bg-[#0E2216] lg:col-span-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Conversations
            </h2>
            <button
              type="button"
              onClick={handleNewChat}
              className="inline-flex items-center gap-1 rounded-lg bg-[#166534] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#14532D]"
            >
              <Plus className="h-3.5 w-3.5" />
              New Chat
            </button>
          </div>

          <div className="mt-4 space-y-1.5">
            {sessions.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-emerald-200/70">
                {user
                  ? "No saved chats yet. Start a consultation below."
                  : "Sign in to save chat history across visits."}
              </p>
            ) : (
              sessions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => loadSessionMessages(s.id)}
                  className={`w-full truncate rounded-xl px-3 py-2 text-left text-xs font-medium transition ${
                    sessionId === s.id
                      ? "bg-emerald-100 text-[#166534] dark:bg-emerald-900/50 dark:text-[#22C55E]"
                      : "text-slate-700 hover:bg-emerald-50 dark:text-emerald-100/80 dark:hover:bg-emerald-900/30"
                  }`}
                >
                  {s.title}
                </button>
              ))
            )}
          </div>
        </aside>

        {/* Main Chat Container */}
        <section className="flex h-[680px] flex-col overflow-hidden rounded-2xl border border-emerald-200/80 bg-white shadow-xs dark:border-emerald-900/60 dark:bg-[#0E2216] lg:col-span-9">
          {/* Chat Header Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-100 px-5 py-3.5 dark:border-emerald-900/60">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#166534] text-white">
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">AgriSense Assistant</p>
                <p className="text-[11px] text-slate-500">
                  Crops · Soil · Irrigation · Safe Extension Advice
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <select
                aria-label="Assistant Response Language"
                value={language}
                onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                className="rounded-lg border border-emerald-200 bg-[#F0FDF4] px-2.5 py-1.5 text-xs font-semibold dark:border-emerald-800 dark:bg-[#07130C]"
              >
                <option value="en">English</option>
                <option value="kn">ಕನ್ನಡ (Kannada)</option>
                <option value="hi">हिन्दी (Hindi)</option>
              </select>
              <button
                type="button"
                onClick={handleClearConversation}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-red-50 hover:text-red-700 dark:border-emerald-800 dark:text-emerald-200"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>
            </div>
          </div>

          {geminiWarning && (
            <div className="flex items-start gap-2 border-b border-amber-200 bg-amber-50 px-5 py-2.5 text-xs text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#CA8A04]" />
              <span>{geminiWarning}</span>
            </div>
          )}

          {/* Messages */}
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-[#166534] dark:bg-emerald-900/50 dark:text-[#22C55E]">
                  <Bot className="h-7 w-7" />
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-white">
                  Ask AgriSense Assistant
                </h3>
                <p className="mt-1 max-w-md text-xs text-slate-600 dark:text-emerald-200/75">
                  Ask about crop suitability, organic soil building, irrigation timing, or symptom
                  checks in English, Kannada, or Hindi.
                </p>

                <div className="mt-5 flex max-w-xl flex-wrap justify-center gap-2">
                  {STARTER_QUESTIONS[language].map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendMessage(q)}
                      className="rounded-xl border border-emerald-200 bg-[#F0FDF4] px-3.5 py-2 text-left text-xs font-medium text-[#166534] transition hover:border-[#22C55E] hover:bg-emerald-100 dark:border-emerald-800 dark:bg-[#07130C] dark:text-[#22C55E]"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex items-start gap-3 ${
                    msg.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  {msg.role === "assistant" && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[#166534] dark:bg-emerald-900/60 dark:text-[#22C55E]">
                      <Bot className="h-4 w-4" />
                    </div>
                  )}

                  <div
                    className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm ${
                      msg.role === "user"
                        ? "bg-[#166534] text-white"
                        : "border border-emerald-200/80 bg-[#F0FDF4] text-slate-900 dark:border-emerald-900/60 dark:bg-[#07130C] dark:text-emerald-50"
                    }`}
                  >
                    {msg.role === "user" ? (
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    ) : (
                      <MarkdownView content={msg.content} />
                    )}
                  </div>

                  {msg.role === "user" && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#CA8A04] text-white">
                      <User className="h-4 w-4" />
                    </div>
                  )}
                </div>
              ))
            )}

            {sending && (
              <div className="flex items-center gap-2.5 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-[#166534]" />
                <span>AgriSense Assistant is thinking...</span>
              </div>
            )}
            <div ref={scrollEndRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="border-t border-emerald-100 p-4 dark:border-emerald-900/60"
          >
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleVoiceInput}
                title="Voice Input"
                aria-label="Voice Input"
                className={`rounded-xl border p-2.5 transition ${
                  listening
                    ? "border-red-400 bg-red-50 text-red-600"
                    : "border-emerald-200 text-slate-600 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-200"
                }`}
              >
                {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask a farming, crop, soil, or irrigation question..."
                className="flex-1 rounded-xl border border-emerald-200 bg-[#F0FDF4] px-4 py-2.5 text-sm focus:border-[#166534] focus:outline-none dark:border-emerald-800 dark:bg-[#07130C]"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#166534] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#14532D] disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Send</span>
              </button>
            </div>
          </form>
        </section>
      </div>
    </AppShell>
  );
}
