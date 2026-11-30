import { Delete, Lock, ShieldCheck, ShoppingBasket } from 'lucide-react'
import { useEffect, useRef, useState, type MouseEvent } from 'react'

interface PinRipple {
  id: number
  key: string
  x: string
  y: string
}

interface PinLockScreenProps {
  mode: 'onboarding' | 'unlock'
  onSetPin: (pin: string) => void
  onSkipPin: () => void
  onVerifyPin: (pin: string) => boolean
}

const KEYPAD = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'back']
const MAX_ATTEMPTS = 5
const COOLDOWN_SECONDS = 30

export function PinLockScreen({
  mode,
  onSetPin,
  onSkipPin,
  onVerifyPin,
}: PinLockScreenProps) {
  const [digits, setDigits] = useState('')
  const [firstPin, setFirstPin] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState('')
  const [shaking, setShaking] = useState(false)
  const [failedAttempts, setFailedAttempts] = useState(0)
  const [cooldownLeft, setCooldownLeft] = useState(0)
  const [ripples, setRipples] = useState<PinRipple[]>([])
  const rippleSeqRef = useRef(0)

  useEffect(() => {
    if (cooldownLeft <= 0) return
    const timer = window.setInterval(() => {
      setCooldownLeft((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [cooldownLeft])

  const triggerError = (msg: string) => {
    setErrorMsg(msg)
    setShaking(true)
    setTimeout(() => {
      setShaking(false)
      setDigits('')
    }, 360)
  }

  const triggerGlassTap = (key: string, e: MouseEvent<HTMLButtonElement>) => {
    const btn = e.currentTarget
    btn.classList.remove('pin-glass-key-pop')
    void btn.offsetWidth
    btn.classList.add('pin-glass-key-pop')

    const rect = btn.getBoundingClientRect()
    const hasCoords = e.clientX !== 0 || e.clientY !== 0
    const x = hasCoords ? `${e.clientX - rect.left}px` : '50%'
    const y = hasCoords ? `${e.clientY - rect.top}px` : '50%'
    const id = ++rippleSeqRef.current
    setRipples((prev) => [...prev.slice(-6), { id, key, x, y }])
  }

  const removeRipple = (id: number) => {
    setRipples((prev) => prev.filter((r) => r.id !== id))
  }

  const handleDigit = (val: string, e: MouseEvent<HTMLButtonElement>) => {
    if (digits.length >= 4 || cooldownLeft > 0) return
    triggerGlassTap(val, e)
    setErrorMsg('')
    const next = digits + val
    setDigits(next)

    if (next.length === 4) {
      if (mode === 'unlock') {
        const ok = onVerifyPin(next)
        if (!ok) {
          const nextFails = failedAttempts + 1
          if (nextFails >= MAX_ATTEMPTS) {
            setFailedAttempts(0)
            setCooldownLeft(COOLDOWN_SECONDS)
            triggerError(
              `Terlalu banyak percobaan. Tunggu ${COOLDOWN_SECONDS} detik.`,
            )
          } else {
            setFailedAttempts(nextFails)
            const remaining = MAX_ATTEMPTS - nextFails
            triggerError(`PIN salah (${remaining} percobaan tersisa)`)
          }
        } else {
          setFailedAttempts(0)
        }
      } else {
        // Onboarding 2-step confirmation
        if (!firstPin) {
          setTimeout(() => {
            setFirstPin(next)
            setDigits('')
          }, 120)
        } else if (next === firstPin) {
          setTimeout(() => onSetPin(next), 100)
        } else {
          setFirstPin(null)
          triggerError('PIN tidak cocok, ulangi dari awal')
        }
      }
    }
  }

  const handleBackspace = (e: MouseEvent<HTMLButtonElement>) => {
    if (cooldownLeft > 0) return
    triggerGlassTap('back', e)
    setErrorMsg('')
    setDigits((prev) => prev.slice(0, -1))
  }

  const heading =
    mode === 'unlock'
      ? 'Masukkan PIN Belanja'
      : firstPin
        ? 'Konfirmasi PIN 4 Digit'
        : 'Buat PIN Privasi (Opsional)'

  const subheading =
    mode === 'unlock'
      ? 'Daftar belanjamu terlindungi dengan PIN keluarga yang tersinkron.'
      : firstPin
        ? 'Ketik ulang 4 digit PIN yang sama untuk menyimpan.'
        : 'Kunci daftar belanja di semua HP keluarga. Bisa diubah atau dimatikan kapan saja.'

  return (
    <div className="liquid-shell max-w-md mx-auto min-h-dvh shadow-2xl shadow-slate-900/10 flex flex-col justify-between px-6 py-8 relative overflow-hidden">
      <div className="liquid-blob liquid-blob-1 w-64 h-64 -top-16 -left-16" />
      <div className="liquid-blob liquid-blob-2 w-72 h-72 top-44 -right-24" />
      <div className="liquid-blob liquid-blob-3 w-64 h-64 bottom-10 -left-16" />
      {/* Top Brand & Prompt */}
      <div className="relative z-10 pt-6 text-center space-y-4">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-3xl bg-emerald-600 text-white shadow-lg shadow-emerald-600/25">
          {mode === 'unlock' ? (
            <Lock className="w-7 h-7" />
          ) : (
            <ShoppingBasket className="w-8 h-8" />
          )}
        </div>

        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>BelanjaSayang</span>
          </div>
          <h1 className="text-xl font-bold text-slate-900">{heading}</h1>
          <p className="text-sm text-stone-500 max-w-xs mx-auto leading-relaxed">
            {subheading}
          </p>
        </div>

        {/* 4-Dot PIN Indicator */}
        <div
          className={`flex items-center justify-center gap-4 pt-3 ${
            shaking ? 'animate-shake' : ''
          }`}
        >
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < digits.length
            return (
              <div
                key={idx}
                className={`w-4 h-4 rounded-full transition-all duration-300 ease-[cubic-bezier(0.34,1.7,0.64,1)] ${
                  filled
                    ? 'bg-emerald-600 scale-120 shadow-sm shadow-emerald-600/40'
                    : 'bg-white/60 border border-white/90 shadow-inner'
                }`}
              />
            )
          })}
        </div>

        <p className="min-h-5 text-xs font-semibold text-rose-600 tabular-nums">
          {cooldownLeft > 0
            ? `Coba lagi dalam ${cooldownLeft} detik`
            : errorMsg}
        </p>
      </div>

      {/* Numeric Keypad */}
      <div className="relative z-10 space-y-5 pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-3 gap-3 max-w-[280px] mx-auto">
          {KEYPAD.map((key, idx) => {
            if (key === '') {
              return <div key={`empty-${idx}`} />
            }
            if (key === 'back') {
              const keyRipples = ripples.filter((r) => r.key === 'back')
              return (
                <button
                  key="back"
                  type="button"
                  disabled={cooldownLeft > 0}
                  aria-label="Hapus digit"
                  onClick={handleBackspace}
                  onAnimationEnd={(e) => {
                    if (e.target === e.currentTarget) {
                      e.currentTarget.classList.remove('pin-glass-key-pop')
                    }
                  }}
                  className="pin-glass-key min-h-14 rounded-2xl text-slate-700 disabled:opacity-40 flex items-center justify-center cursor-pointer"
                >
                  {keyRipples.map((r) => (
                    <span
                      key={r.id}
                      style={{ left: r.x, top: r.y }}
                      onAnimationEnd={() => removeRipple(r.id)}
                      className="pin-glass-ripple"
                    />
                  ))}
                  <Delete className="w-6 h-6 relative z-10" />
                </button>
              )
            }
            const keyRipples = ripples.filter((r) => r.key === key)
            return (
              <button
                key={key}
                type="button"
                disabled={cooldownLeft > 0}
                data-testid={`pin-key-${key}`}
                onClick={(e) => handleDigit(key, e)}
                onAnimationEnd={(e) => {
                  if (e.target === e.currentTarget) {
                    e.currentTarget.classList.remove('pin-glass-key-pop')
                  }
                }}
                className="pin-glass-key min-h-14 rounded-2xl text-2xl font-bold text-slate-900 disabled:opacity-40 cursor-pointer tabular-nums"
              >
                {keyRipples.map((r) => (
                  <span
                    key={r.id}
                    style={{ left: r.x, top: r.y }}
                    onAnimationEnd={() => removeRipple(r.id)}
                    className="pin-glass-ripple"
                  />
                ))}
                <span className="relative z-10">{key}</span>
              </button>
            )
          })}
        </div>

        {mode === 'onboarding' && (
          <button
            type="button"
            data-testid="skip-pin-btn"
            onClick={onSkipPin}
            className="w-full min-h-12 rounded-2xl text-sm font-semibold text-stone-500 hover:text-slate-900 hover:bg-stone-200/60 transition-colors cursor-pointer"
          >
            Lewati, masuk tanpa PIN
          </button>
        )}
      </div>
    </div>
  )
}
