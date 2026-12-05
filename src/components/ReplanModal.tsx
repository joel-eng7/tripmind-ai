import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { RefreshCw, X } from 'lucide-react'
import { useTrip } from '../context/TripContext'

interface ReplanModalProps {
  open: boolean
  onClose: () => void
}

const REPLAN_PRESETS = [
  { label: 'I have one less day', prompt: 'I have one less day.' },
  {
    label: 'Only 2 days + less travel',
    prompt: "I only have 2 days now and I don't want long travel.",
  },
  { label: "It's raining tomorrow", prompt: "It's raining tomorrow." },
  { label: "Don't wake up early", prompt: "I don't want to wake up early tomorrow." },
  { label: 'I want to spend less', prompt: 'I want to spend less.' },
  { label: 'Remove shopping', prompt: 'Remove shopping.' },
  { label: 'Add more food experiences', prompt: 'Add more food experiences.' },
  { label: 'Avoid long walking', prompt: 'Avoid long walking.' },
  { label: 'My hotel changed', prompt: 'My hotel changed to Trastevere.' },
  { label: 'I arrived late', prompt: 'I arrived late.' },
]

export function ReplanModal({ open, onClose }: ReplanModalProps) {
  const { currentTrip, replanTrip } = useTrip()
  const [customPrompt, setCustomPrompt] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [resultNote, setResultNote] = useState<string | null>(null)

  async function runReplan(text: string) {
    if (!text.trim() || submitting) return
    setSubmitting(true)
    setResultNote(null)
    try {
      const reply = await replanTrip(text)
      setResultNote(reply)
      setCustomPrompt('')
      window.setTimeout(() => {
        setResultNote(null)
        onClose()
      }, 650)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Replan My Trip"
        >
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-xl rounded-2xl border border-[#38D9FF]/30 bg-[#09142B] p-6 text-white shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#38D9FF]/20 border border-[#38D9FF]/40 text-[#38D9FF]">
                  <RefreshCw className={`h-5 w-5 ${submitting ? 'animate-spin' : ''}`} />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-white">
                    Adapt Your {currentTrip.city.name} Journey
                  </h2>
                  <p className="text-xs text-[#94A3B8]">
                    Modify only affected days, pacing, weather, or budget without starting over.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-white/10 hover:text-white"
                aria-label="Close replan modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8] mb-2.5">
                Quick Adjustments
              </p>
              <div className="flex flex-wrap gap-2">
                {REPLAN_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    disabled={submitting}
                    onClick={() => runReplan(preset.prompt)}
                    className="rounded-full border border-white/15 bg-[#050B18] px-3.5 py-1.5 text-xs font-medium text-[#E2E8F0] hover:border-[#38D9FF] hover:text-[#38D9FF] transition"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                runReplan(customPrompt)
              }}
              className="mt-5 space-y-3"
            >
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                Or describe your change
              </label>
              <textarea
                rows={2}
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                placeholder='e.g. "I only have 2 days now and it is raining tomorrow"'
                className="w-full rounded-xl border border-white/15 bg-[#050B18] px-4 py-3 text-sm text-white placeholder:text-[#64748B] focus:border-[#38D9FF] focus:outline-none"
              />

              {resultNote && (
                <div className="rounded-xl border border-[#38D9FF]/30 bg-[#38D9FF]/15 px-4 py-2.5 text-xs text-[#38D9FF] font-medium">
                  {resultNote}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-full border border-white/15 px-4 py-2 text-xs font-medium text-[#94A3B8] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !customPrompt.trim()}
                  className="inline-flex items-center gap-2 rounded-full bg-[#38D9FF] px-5 py-2.5 text-xs font-bold text-[#050B18] hover:brightness-110 disabled:opacity-40 transition"
                >
                  {submitting ? 'Updating Journey…' : 'Apply Adjustments'}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
