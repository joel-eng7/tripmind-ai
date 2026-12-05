import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, MessageSquare, RotateCcw, Send, Sparkles, X } from 'lucide-react'
import { useTrip } from '../context/TripContext'

const QUICK_PROMPTS = [
  'Show me hidden waterfalls in Japan',
  'Find peaceful places near Tokyo',
  'Compare Tokyo vs Kyoto',
  'Tell me about Bali',
  'Plan 4 days in Dubai',
  'Flights to Singapore',
  'Convert 10000 JPY to INR',
  "It's raining tomorrow",
]

const OFFLINE_QUICK_PROMPTS = [
  'Where is my hotel?',
  'What is my next activity?',
  'What activities are planned tomorrow?',
  'Show my saved hidden gems',
  'What is the address of my hotel?',
  'Emergency numbers',
]

export function AiAssistantDrawer() {
  const {
    currentTrip,
    assistantOpen,
    setAssistantOpen,
    messages,
    clearMessages,
    replanTrip,
    effectiveOfflineMode,
    activeOfflineBundle,
  } = useTrip()
  const location = useLocation()
  const isGlobeHome = location.pathname === '/'
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (assistantOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, busy, assistantOpen])

  async function handleSend(text?: string) {
    const prompt = (text ?? input).trim()
    if (!prompt || busy) return
    setInput('')
    setBusy(true)
    try {
      await replanTrip(prompt)
    } finally {
      setBusy(false)
    }
  }

  const routeLabel = (currentTrip.selectedCities ?? [currentTrip.city])
    .map((c) => c.name)
    .join(' → ')

  return (
    <>
      {!assistantOpen && !isGlobeHome && (
        <button
          type="button"
          onClick={() => setAssistantOpen(true)}
          aria-label="Open TripMind AI Companion"
          title="TripMind AI Companion"
          className="fixed bottom-[68px] right-4 md:bottom-5 md:right-5 z-40 flex h-11 md:h-12 items-center gap-2 rounded-full border border-[#38D9FF]/35 bg-[#0B152B]/90 px-3.5 md:px-4 text-xs font-semibold text-[#F4F7FF] shadow-2xl backdrop-blur-md hover:border-[#38D9FF] hover:bg-[#102042] transition"
        >
          <Sparkles className="h-4 w-4 text-[#38D9FF]" />
          <span className="hidden sm:inline">AI Companion</span>
        </button>
      )}

      <AnimatePresence>
        {assistantOpen && (
          <motion.aside
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.97 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            data-lenis-prevent
            aria-label="TripMind AI Travel Companion"
            className="fixed bottom-4 right-4 z-50 w-[calc(100vw-2rem)] max-w-md rounded-2xl border border-[#38D9FF]/25 bg-[#091224]/95 text-[#F4F7FF] shadow-2xl backdrop-blur-xl flex flex-col overflow-hidden max-h-[82vh]"
          >
            <div className="flex items-center justify-between border-b border-white/10 bg-gradient-to-r from-[#0B1936] to-[#121738] px-5 py-4">
              <div className="min-w-0 pr-2">
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-[#38D9FF] shrink-0" />
                  <h3 className="font-display text-base font-semibold text-white truncate">
                    {effectiveOfflineMode ? 'TripMind Offline Assistant' : 'TripMind AI Companion'}
                  </h3>
                  {effectiveOfflineMode && (
                    <span className="rounded-full bg-amber-500/20 border border-amber-400/40 px-2 py-0.5 text-[10px] font-bold text-amber-200 shrink-0">
                      Offline
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[#94A3B8] mt-0.5 truncate">
                  {effectiveOfflineMode
                    ? activeOfflineBundle
                      ? `Local data: ${activeOfflineBundle.title} • Cloud AI paused`
                      : 'No internet & no offline bundle saved yet'
                    : `Active: ${routeLabel} • ${currentTrip.days.length} days • ${currentTrip.preferences.budget}`}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={clearMessages}
                  className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
                  aria-label="New chat"
                  title="New chat"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setAssistantOpen(false)}
                  className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white"
                  aria-label="Close AI Companion"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#050B18]">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                      m.role === 'user'
                        ? 'bg-gradient-to-r from-[#3478FF] to-[#9270FF] text-white font-medium'
                        : 'bg-[#0E1A33] border border-white/10 text-[#F4F7FF]'
                    }`}
                  >
                    {m.content}
                    {m.changesSummary && m.changesSummary.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-white/10 flex flex-wrap gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/35 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" />
                          Itinerary Updated ({m.changesSummary.length})
                        </span>
                      </div>
                    )}
                  </div>
                  <span className="mt-1 px-1 text-[10px] text-[#64748B]">{m.timestamp}</span>
                </div>
              ))}
              {busy && (
                <div className="text-xs text-[#38D9FF] font-medium px-2">
                  Analyzing itinerary, distance, weather &amp; budget…
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            <div className="border-t border-white/10 bg-[#081022] px-3 py-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8] mb-1.5 px-1">
                {effectiveOfflineMode ? 'Ask Offline Assistant (Local Bundle)' : 'Ask TripMind Companion'}
              </p>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {(effectiveOfflineMode ? OFFLINE_QUICK_PROMPTS : QUICK_PROMPTS).map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={busy}
                    onClick={() => handleSend(q)}
                    className="shrink-0 rounded-full border border-white/12 bg-[#0F1C36] px-3 py-1 text-[11px] font-medium text-[#E2E8F0] hover:border-[#38D9FF] hover:text-[#38D9FF] transition"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                handleSend()
              }}
              className="flex items-center gap-2 border-t border-white/10 bg-[#091224] p-3"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about Day 2, restaurants, budget, or replan..."
                className="flex-1 rounded-xl border border-white/15 bg-[#050B18] px-3.5 py-2 text-xs text-white placeholder:text-[#64748B] focus:border-[#38D9FF] focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                className="inline-flex items-center justify-center rounded-xl bg-[#38D9FF] p-2.5 text-[#050B18] hover:bg-[#5BE3FF] disabled:opacity-40 transition"
                aria-label="Send message"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  )
}
