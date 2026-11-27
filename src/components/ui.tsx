import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

/* ------------------------------------------------------------ toasts */
type Toast = { id: number; text: string; kind: 'ok' | 'warn' | 'error' }
let toasts: Toast[] = []
const toastListeners = new Set<() => void>()
let nextId = 1
export function toast(text: string, kind: Toast['kind'] = 'ok') {
  const t = { id: nextId++, text, kind }
  toasts = [...toasts, t]
  toastListeners.forEach((l) => l())
  setTimeout(() => {
    toasts = toasts.filter((x) => x.id !== t.id)
    toastListeners.forEach((l) => l())
  }, 3600)
}
export function Toaster() {
  const list = useSyncExternalStore(
    (l) => (toastListeners.add(l), () => toastListeners.delete(l)),
    () => toasts,
  )
  return (
    <div className="pointer-events-none fixed bottom-4 left-1/2 z-[80] flex -translate-x-1/2 flex-col items-center gap-2">
      <AnimatePresence>
        {list.slice(-3).map((t) => (
          <motion.div
            key={t.id}
            role="status"
            initial={{ opacity: 0, y: 20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10 }}
            className={`rounded-xl px-4 py-2.5 text-sm font-semibold shadow-2xl backdrop-blur ${
              t.kind === 'ok' ? 'bg-emerald-600/90' : t.kind === 'warn' ? 'bg-amber-600/90' : 'bg-red-600/90'
            }`}
          >
            {t.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

/* ------------------------------------------------------------ confirmação */
type ConfirmReq = { title: string; message: string; confirmText: string; danger: boolean; resolve: (v: boolean) => void }
let confirmReq: ConfirmReq | null = null
const confirmListeners = new Set<() => void>()
export function confirmDialog(opts: { title: string; message: string; confirmText?: string; danger?: boolean }): Promise<boolean> {
  return new Promise((resolve) => {
    confirmReq = { confirmText: 'Confirmar', danger: false, ...opts, resolve }
    confirmListeners.forEach((l) => l())
  })
}
export function ConfirmHost() {
  const req = useSyncExternalStore(
    (l) => (confirmListeners.add(l), () => confirmListeners.delete(l)),
    () => confirmReq,
  )
  const close = (v: boolean) => {
    req?.resolve(v)
    confirmReq = null
    confirmListeners.forEach((l) => l())
  }
  useEffect(() => {
    if (!req) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        close(false)
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })
  return (
    <AnimatePresence>
      {req && (
        <motion.div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => close(false)}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            data-testid="confirm-dialog"
            className="w-full max-w-md rounded-2xl border border-white/15 bg-slate-900 p-6 shadow-2xl"
            initial={{ scale: 0.9, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-black">{req.title}</h3>
            <p className="mt-2 whitespace-pre-line text-sm text-white/75">{req.message}</p>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" className="rounded-lg px-4 py-2 text-sm font-semibold text-white/80 hover:bg-white/10" onClick={() => close(false)}>
                Cancelar
              </button>
              <button
                type="button"
                autoFocus
                data-testid="confirm-ok"
                className={`rounded-lg px-4 py-2 text-sm font-bold text-white ${req.danger ? 'bg-red-600 hover:bg-red-500' : 'bg-primary hover:brightness-110'}`}
                onClick={() => close(true)}
              >
                {req.confirmText}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/* ------------------------------------------------------------ controles */
export function Section({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-xs font-black uppercase tracking-widest text-white/60">{title}</h3>
        {right}
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  )
}

export function Btn({
  children,
  onClick,
  variant = 'ghost',
  disabled,
  className = '',
  testId,
  title,
}: {
  children: ReactNode
  onClick?: () => void
  variant?: 'primary' | 'ghost' | 'danger' | 'soft'
  disabled?: boolean
  className?: string
  testId?: string
  title?: string
}) {
  const styles = {
    primary: 'bg-primary text-white hover:brightness-110 shadow-lg shadow-black/30',
    ghost: 'bg-white/[0.07] text-white/90 hover:bg-white/[0.14] border border-white/10',
    soft: 'bg-accent/15 text-accent hover:bg-accent/25 border border-accent/30',
    danger: 'bg-red-600/90 text-white hover:bg-red-500',
  }[variant]
  return (
    <button
      type="button"
      title={title}
      data-testid={testId}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-bold transition disabled:opacity-40 ${styles} ${className}`}
    >
      {children}
    </button>
  )
}

export function Toggle({ checked, onChange, label, hint, testId }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string; testId?: string }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-3">
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        {hint && <span className="block text-xs text-white/50">{hint}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        data-testid={testId}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition ${checked ? 'bg-accent' : 'bg-white/20'}`}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'left-[22px]' : 'left-0.5'}`} />
      </button>
    </label>
  )
}

export function Slider({ label, value, onChange, min = 0, max = 1, step = 0.01, format, testId }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; format?: (v: number) => string; testId?: string }) {
  return (
    <label className="block">
      <span className="mb-1 flex justify-between text-sm font-semibold">
        <span>{label}</span>
        <span className="tabular-nums text-white/60">{format ? format(value) : `${Math.round(value * 100)}%`}</span>
      </span>
      <input data-testid={testId} type="range" className="w-full" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  )
}

export function TextField({ label, value, onChange, multiline, maxLength = 200, testId }: { label: string; value: string; onChange: (v: string) => void; multiline?: boolean; maxLength?: number; testId?: string }) {
  const [local, setLocal] = useState(value)
  useEffect(() => setLocal(value), [value])
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold">{label}</span>
      {multiline ? (
        <textarea data-testid={testId} className="field min-h-20 resize-y" maxLength={maxLength} value={local} onChange={(e) => (setLocal(e.target.value), onChange(e.target.value))} />
      ) : (
        <input data-testid={testId} className="field" maxLength={maxLength} value={local} onChange={(e) => (setLocal(e.target.value), onChange(e.target.value))} />
      )}
    </label>
  )
}
