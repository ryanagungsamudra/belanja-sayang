import { ReceiptText, Trash2, X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { GlassSheetModal } from './GlassSheetModal'
import { LiquidMiniDatePicker } from './LiquidMiniDatePicker'
import { formatIdrInput, formatRupiah, parseIdrInput } from '../lib/format'
import {
  formatPurchaseChip,
  getCurrentMonthKey,
  getTodayDateKey,
  parseShorthandToken,
  resolvePurchaseDateKey,
} from '../lib/noteParser'
import {
  findStore,
  getSolidPillStyle,
  getTintedPillStyle,
} from '../lib/stores'
import type {
  MonthlyPurchaseEntry,
  ProductReference,
  StoreConfig,
  StoreSource,
} from '../types/market'

interface PurchaseEntryModalProps {
  isOpen: boolean
  productRef: ProductReference | null
  editingEntry: MonthlyPurchaseEntry | null
  stores: StoreConfig[]
  monthKey: string
  monthLabel: string
  autoFocusPrice?: boolean
  requirePrice?: boolean
  initialStoreOverride?: StoreSource
  onClose: () => void
  onAdd: (
    store: StoreSource,
    price: number,
    qtyNote?: string,
    purchasedDate?: string,
  ) => void
  onUpdate: (
    entryId: string,
    store: StoreSource,
    price: number,
    qtyNote?: string,
    purchasedDate?: string,
  ) => void
  onDelete: (entryId: string) => void
}

export function PurchaseEntryModal({
  isOpen,
  productRef,
  editingEntry,
  stores,
  monthKey,
  monthLabel,
  autoFocusPrice = false,
  requirePrice = false,
  initialStoreOverride,
  onClose,
  onAdd,
  onUpdate,
  onDelete,
}: PurchaseEntryModalProps) {
  const initialStore: StoreSource =
    editingEntry?.store ??
    initialStoreOverride ??
    productRef?.preferredStore ??
    stores[0]?.id ??
    'hypermart'
  const initialPrice =
    editingEntry !== null
      ? editingEntry.price
      : requirePrice
        ? 0
        : productRef?.prices[initialStore]?.price ?? 0
  const initialDate = editingEntry
    ? resolvePurchaseDateKey(editingEntry)
    : monthKey === getCurrentMonthKey()
      ? getTodayDateKey()
      : `${monthKey}-01`

  const [shorthand, setShorthand] = useState('')
  const [store, setStore] = useState<StoreSource>(initialStore)
  const [priceText, setPriceText] = useState(
    initialPrice > 0 ? formatIdrInput(initialPrice) : '',
  )
  const [qtyNote, setQtyNote] = useState(editingEntry?.qtyNote ?? '')
  const [purchasedDate, setPurchasedDate] = useState(initialDate)
  const [priceError, setPriceError] = useState('')
  const priceInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (!isOpen || !autoFocusPrice || !productRef) return
    const raf = window.requestAnimationFrame(() => {
      priceInputRef.current?.focus({ preventScroll: true })
    })
    return () => window.cancelAnimationFrame(raf)
  }, [autoFocusPrice, isOpen, productRef])

  if (!isOpen || !productRef) return null

  const handleShorthandChange = (val: string) => {
    setShorthand(val)
    const parsed = parseShorthandToken(val, store, stores)
    if (parsed) {
      setStore(parsed.store)
      setPriceText(parsed.price > 0 ? formatIdrInput(parsed.price) : '')
      if (parsed.price > 0) setPriceError('')
      if (parsed.qtyNote !== undefined) {
        setQtyNote(parsed.qtyNote)
      }
    }
  }

  const handleStorePick = (nextStore: StoreSource) => {
    setStore(nextStore)
    if (!editingEntry && !shorthand && !requirePrice) {
      const refPrice = productRef.prices[nextStore]?.price
      if (refPrice && refPrice > 0) {
        setPriceText(formatIdrInput(refPrice))
      }
    }
  }

  const numericPrice = parseIdrInput(priceText)
  const previewChip = formatPurchaseChip(
    {
      store,
      price: numericPrice,
      qtyNote: qtyNote.trim() || undefined,
    },
    stores,
  )
  const activeStoreCfg = findStore(stores, store)

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (requirePrice && numericPrice <= 0) {
      setPriceError('Harga wajib diisi')
      priceInputRef.current?.focus({ preventScroll: true })
      return
    }
    const cleanDate = purchasedDate.trim() || undefined
    if (editingEntry) {
      onUpdate(
        editingEntry.id,
        store,
        numericPrice,
        qtyNote.trim() || undefined,
        cleanDate,
      )
    } else {
      onAdd(store, numericPrice, qtyNote.trim() || undefined, cleanDate)
    }
    onClose()
  }

  return (
    <GlassSheetModal
      ariaLabel={
        editingEntry ? 'Edit Catatan Belanja' : 'Catat Pembelian Baru'
      }
      onClose={onClose}
    >
      <div className="px-5 pt-2 pb-3 bg-white/55 border-b border-white/75 flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <ReceiptText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 truncate">
                {productRef.name}
              </h2>
              <p className="text-xs text-stone-500">
                {editingEntry ? 'Edit pembelian' : 'Catat beli baru'} ·{' '}
                {monthLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup"
            onClick={onClose}
            className="min-w-12 min-h-12 rounded-2xl flex items-center justify-center text-stone-500 hover:bg-stone-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-5 space-y-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
        >
          {/* Fast Shorthand Input */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-stone-500 uppercase tracking-wide">
                Ketik Cepat (Opsional)
              </label>
              <span
                data-testid="purchase-preview-chip"
                className="px-2 py-0.5 rounded-lg text-xs font-extrabold border"
                style={getTintedPillStyle(activeStoreCfg?.color ?? '#64748B')}
              >
                {previewChip}
              </span>
            </div>
            <input
              type="text"
              data-testid="purchase-shorthand-input"
              value={shorthand}
              onChange={(e) => handleShorthandChange(e.target.value)}
              placeholder="mis. H13, H9,5, P10, In21, 2H29"
              className="w-full min-h-12 px-3.5 rounded-xl bg-white border border-stone-300 focus:border-emerald-600 text-[15px] font-bold text-slate-900 placeholder:font-normal placeholder:text-stone-400 outline-none"
            />
          </div>

          {/* Dynamic Store Picker */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-stone-500 uppercase tracking-wide">
              Tempat Beli
            </label>
            <div className="flex flex-wrap gap-1.5">
              {stores.map((s) => {
                const active = store === s.id
                const refPrice = productRef.prices[s.id]?.price
                return (
                  <button
                    key={s.id}
                    type="button"
                    data-testid={`purchase-store-${s.id}`}
                    onClick={() => handleStorePick(s.id)}
                    className="min-h-12 px-3 py-1 rounded-xl border flex flex-col justify-center transition-all cursor-pointer"
                    style={
                      active
                        ? getSolidPillStyle(s.color)
                        : getTintedPillStyle(s.color)
                    }
                  >
                    <span className="text-xs font-bold">
                      {s.shortLabel} ({s.code})
                    </span>
                    {refPrice && refPrice > 0 && (
                      <span
                        className={`text-[10px] font-semibold tabular-nums ${
                          active ? 'text-white/90' : 'opacity-75'
                        }`}
                      >
                        {formatRupiah(refPrice)}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Price (Rp) + Optional Qty/Brand Note */}
          <div className="grid grid-cols-5 gap-2.5">
            <div className="col-span-3 space-y-1.5">
              <label className="text-xs font-bold text-stone-500 uppercase tracking-wide">
                Harga (Rp)
              </label>
              <div
                className={`flex items-center gap-1.5 min-h-12 px-3 rounded-xl bg-white border ${
                  priceError
                    ? 'border-rose-400 focus-within:border-rose-600'
                    : 'border-stone-300 focus-within:border-emerald-600'
                }`}
              >
                <span className="text-xs font-bold text-stone-400">Rp</span>
                <input
                  ref={priceInputRef}
                  type="text"
                  inputMode="numeric"
                  autoFocus={autoFocusPrice}
                  data-testid="purchase-price-input"
                  value={priceText}
                  onChange={(e) => {
                    setPriceError('')
                    setPriceText(formatIdrInput(e.target.value))
                  }}
                  placeholder="13.000"
                  className="w-full min-w-0 bg-transparent text-base font-bold text-slate-900 outline-none tabular-nums"
                />
              </div>
              {priceError && (
                <p
                  data-testid="purchase-price-error"
                  className="text-[11px] font-semibold text-rose-600"
                >
                  {priceError}
                </p>
              )}
            </div>

            <div className="col-span-2 space-y-1.5">
              <label className="text-xs font-bold text-stone-500 uppercase tracking-wide">
                Qty / Merk
              </label>
              <input
                type="text"
                data-testid="purchase-qty-input"
                value={qtyNote}
                onChange={(e) => setQtyNote(e.target.value)}
                placeholder="mis. 2 / Sania"
                className="w-full min-h-12 px-3 rounded-xl bg-white border border-stone-300 focus:border-emerald-600 text-sm font-semibold text-slate-900 outline-none"
              />
            </div>
          </div>

          {/* Minimalist Liquid Glass DatePicker */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-stone-500 uppercase tracking-wide">
              Tanggal Beli
            </label>
            <LiquidMiniDatePicker
              value={purchasedDate}
              onChange={setPurchasedDate}
              testId="purchase-date-input"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            {editingEntry && (
              <button
                type="button"
                data-testid="purchase-delete-btn"
                onClick={() => {
                  onDelete(editingEntry.id)
                  onClose()
                }}
                aria-label="Hapus catatan ini"
                className="min-h-12 min-w-12 px-3.5 rounded-2xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 flex items-center justify-center cursor-pointer shrink-0"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            )}
            <button
              type="submit"
              data-testid="purchase-save-btn"
              className="flex-1 min-h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-sm font-bold shadow-sm transition-all cursor-pointer"
            >
              {editingEntry ? 'Simpan Perubahan' : 'Catat ke Pengeluaran'}
            </button>
          </div>
        </form>
    </GlassSheetModal>
  )
}
