import {
  ArrowDownAZ,
  ArrowUpZA,
  CalendarDays,
  CheckCircle2,
  ChefHat,
  ChevronDown,
  ChevronRight,
  Clock,
  NotebookPen,
  Share2,
  ShoppingBasket,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { memo, useCallback, useEffect, useMemo, useState } from 'react'
import { formatRupiah } from '../lib/format'
import { formatShortDateLabel } from '../lib/noteParser'
import {
  findCategory,
  findStore,
  getSolidPillStyle,
  getTintedPillStyle,
  sortByNameAZ,
} from '../lib/stores'
import type { SyncStatus } from '../lib/supabaseSync'
import type {
  CategoryConfig,
  MarketItem,
  StoreConfig,
  StoreSource,
} from '../types/market'
import { BasketDrawer } from './BasketDrawer'
import { CategoryGroup } from './CategoryGroup'

export interface LastShoppingTripSummary {
  dateKey: string
  total: number
  count: number
}

type CartStoreFilter = 'all' | 'unassigned' | StoreSource
type CartSortOrder = 'recent' | 'az' | 'za'

interface CartViewProps {
  activeItems: MarketItem[]
  boughtItems: MarketItem[]
  stores: StoreConfig[]
  categories: CategoryConfig[]
  boughtEstimatedSpend: number
  productRefCount: number
  templateCount: number
  lastShoppingTrip: LastShoppingTripSummary | null
  syncStatus: SyncStatus
  onlineDevices: number
  highlightedItemId?: string | null
  highlightSeq?: number
  highlightTone?: 'success' | 'error'
  onToggleBought: (id: string) => void
  onAssignStore: (itemId: string, nextStore: StoreSource | null) => void
  onOpenManageStores: () => void
  onEditItem: (item: MarketItem) => void
  onDeleteItem: (id: string) => void
  onClearBought: () => void
  onGoToCatatan: () => void
  onGoToPaket: () => void
  onShareCart: () => void
  onOpenCalendarSummary: () => void
  onOpenLastTrip: (dateKey: string) => void
}

export const CartView = memo(function CartView({
  activeItems,
  boughtItems,
  stores,
  categories,
  boughtEstimatedSpend,
  productRefCount,
  templateCount,
  lastShoppingTrip,
  syncStatus,
  onlineDevices,
  highlightedItemId,
  highlightSeq,
  highlightTone = 'success',
  onToggleBought,
  onAssignStore,
  onOpenManageStores,
  onEditItem,
  onDeleteItem,
  onClearBought,
  onGoToCatatan,
  onGoToPaket,
  onShareCart,
  onOpenCalendarSummary,
  onOpenLastTrip,
}: CartViewProps) {
  const [cartSortOrder, setCartSortOrder] = useState<CartSortOrder>('recent')
  const [storeFilter, setStoreFilter] = useState<CartStoreFilter>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [filterOpen, setFilterOpen] = useState(false)

  const storeCounts = useMemo(() => {
    const counts: Record<string, number> = { unassigned: 0 }
    for (const s of stores) counts[s.id] = 0
    for (const item of activeItems) {
      if (!item.store) {
        counts.unassigned += 1
      } else {
        counts[item.store] = (counts[item.store] ?? 0) + 1
      }
    }
    return counts
  }, [activeItems, stores])

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const c of categories) counts[c.id] = 0
    for (const item of activeItems) {
      const catCfg = findCategory(categories, item.category)
      counts[catCfg.id] = (counts[catCfg.id] ?? 0) + 1
    }
    return counts
  }, [activeItems, categories])

  // Auto-fallback to 'all' if user deleted the filtered store, cleared unassigned items, or cart has no active items
  const effectiveFilter: CartStoreFilter = useMemo(() => {
    if (activeItems.length === 0 || storeFilter === 'all') return 'all'
    if (storeFilter === 'unassigned') {
      return storeCounts.unassigned > 0 ? 'unassigned' : 'all'
    }
    return stores.some((s) => s.id === storeFilter) ? storeFilter : 'all'
  }, [activeItems.length, storeCounts.unassigned, storeFilter, stores])

  const effectiveCategoryFilter: string = useMemo(() => {
    if (activeItems.length === 0 || categoryFilter === 'all') return 'all'
    return (categoryCounts[categoryFilter] ?? 0) > 0 ? categoryFilter : 'all'
  }, [activeItems.length, categoryCounts, categoryFilter])

  const matchesCartFilters = useCallback(
    (item: MarketItem) => {
      const storeMatch =
        effectiveFilter === 'all'
          ? true
          : effectiveFilter === 'unassigned'
            ? item.store === null
            : item.store === effectiveFilter
      if (!storeMatch) return false
      if (effectiveCategoryFilter === 'all') return true
      return (
        findCategory(categories, item.category).id === effectiveCategoryFilter
      )
    },
    [categories, effectiveCategoryFilter, effectiveFilter],
  )

  const sortCartItems = useCallback(
    (list: MarketItem[], recentBy: 'created' | 'updated' = 'created') => {
      if (cartSortOrder === 'recent') {
        const getTime = (item: MarketItem) =>
          recentBy === 'updated'
            ? (item.updatedAt ?? item.createdAt ?? 0)
            : (item.createdAt ?? 0)
        return [...list].sort((a, b) => {
          const diff = getTime(b) - getTime(a)
          return diff !== 0 ? diff : a.name.localeCompare(b.name, 'id')
        })
      }
      const sorted = sortByNameAZ(list)
      return cartSortOrder === 'az' ? sorted : sorted.reverse()
    },
    [cartSortOrder],
  )

  const groupedActive = useMemo(() => {
    const filtered = activeItems.filter(matchesCartFilters)

    const grouped = new Map<
      string,
      { config: CategoryConfig; items: MarketItem[] }
    >()
    for (const cat of categories) {
      grouped.set(cat.id, { config: cat, items: [] })
    }

    for (const item of filtered) {
      const catCfg = findCategory(categories, item.category)
      const bucket = grouped.get(catCfg.id)
      if (bucket) {
        bucket.items.push(item)
      } else {
        grouped.set(catCfg.id, { config: catCfg, items: [item] })
      }
    }

    const nonEmpty = Array.from(grouped.values())
      .filter((g) => g.items.length > 0)
      .map((g) => ({
        ...g,
        items: sortCartItems(g.items),
      }))

    if (cartSortOrder === 'recent') {
      return nonEmpty.sort(
        (a, b) =>
          (b.items[0]?.createdAt ?? 0) - (a.items[0]?.createdAt ?? 0),
      )
    }

    return nonEmpty
  }, [
    activeItems,
    cartSortOrder,
    categories,
    matchesCartFilters,
    sortCartItems,
  ])

  const filteredBoughtItems = useMemo(
    () => sortCartItems(boughtItems.filter(matchesCartFilters), 'updated'),
    [boughtItems, matchesCartFilters, sortCartItems],
  )

  const filteredBoughtSpend = useMemo(() => {
    if (effectiveFilter === 'all' && effectiveCategoryFilter === 'all') {
      return boughtEstimatedSpend
    }
    return filteredBoughtItems.reduce(
      (sum, item) => sum + (item.estimatedPrice > 0 ? item.estimatedPrice : 0),
      0,
    )
  }, [
    boughtEstimatedSpend,
    effectiveCategoryFilter,
    effectiveFilter,
    filteredBoughtItems,
  ])

  useEffect(() => {
    if (!highlightedItemId) return
    let raf2 = 0
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        const safeId =
          typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
            ? CSS.escape(highlightedItemId)
            : highlightedItemId
        const el = document.querySelector(`[data-item-id="${safeId}"]`)
        if (el instanceof HTMLElement) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' })
        }
      })
    })
    return () => {
      window.cancelAnimationFrame(raf1)
      if (raf2) window.cancelAnimationFrame(raf2)
    }
  }, [highlightedItemId, highlightSeq])

  const hasAnyActiveItems = activeItems.length > 0
  const hasFilteredItems = groupedActive.length > 0
  const hasBoughtItems = boughtItems.length > 0
  const filteredItemCount = useMemo(
    () => groupedActive.reduce((sum, g) => sum + g.items.length, 0),
    [groupedActive],
  )

  const selectedStoreCfg =
    effectiveFilter !== 'all' && effectiveFilter !== 'unassigned'
      ? findStore(stores, effectiveFilter)
      : undefined
  const selectedCategoryCfg =
    effectiveCategoryFilter !== 'all'
      ? categories.find((c) => c.id === effectiveCategoryFilter)
      : undefined

  const hasActiveFilter =
    effectiveFilter !== 'all' || effectiveCategoryFilter !== 'all'

  const storePartLabel =
    effectiveFilter === 'all'
      ? null
      : effectiveFilter === 'unassigned'
        ? 'Belum pilih'
        : selectedStoreCfg?.shortLabel ?? effectiveFilter
  const categoryPartLabel = selectedCategoryCfg?.shortLabel ?? null

  const filterPillLabel =
    storePartLabel && categoryPartLabel
      ? `${storePartLabel} · ${categoryPartLabel} (${filteredItemCount})`
      : storePartLabel
        ? `${storePartLabel} (${filteredItemCount})`
        : categoryPartLabel
          ? `${categoryPartLabel} (${filteredItemCount})`
          : `Filter (${activeItems.length})`

  const cycleSortOrder = () => {
    setCartSortOrder((prev) =>
      prev === 'recent' ? 'az' : prev === 'az' ? 'za' : 'recent',
    )
  }

  return (
    <>
      {/* Live Partner Collaboration Banner when 2+ devices are online */}
      {(syncStatus === 'connected' || syncStatus === 'syncing') &&
        onlineDevices > 1 && (
        <div className="glass-chip px-3.5 py-2.5 rounded-2xl text-emerald-800 text-xs font-semibold flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2">
            <span className="live-dot" />
            Belanja bareng aktif ({onlineDevices} HP terhubung)
          </span>
          <span className="text-emerald-600 shrink-0">Real-time</span>
        </div>
      )}

      {/* Compact Single-Row Filter Pill (Store + Category) + Sort Cycle + Bagikan */}
      {hasAnyActiveItems && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1 min-w-0">
              <button
                type="button"
                data-testid="cart-store-filter-trigger"
                aria-expanded={filterOpen}
                onClick={() => setFilterOpen((prev) => !prev)}
                className={`min-h-10 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 liquid-press cursor-pointer max-w-[185px] ${
                  effectiveFilter === 'unassigned' && !selectedCategoryCfg
                    ? 'bg-amber-50/95 border-amber-300 text-amber-800 shadow-xs'
                    : selectedStoreCfg || selectedCategoryCfg
                      ? 'shadow-xs'
                      : 'glass-chip text-slate-800 hover:border-emerald-400'
                }`}
                style={
                  selectedStoreCfg
                    ? getTintedPillStyle(selectedStoreCfg.color)
                    : selectedCategoryCfg
                      ? getTintedPillStyle(selectedCategoryCfg.color)
                      : undefined
                }
              >
                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0 opacity-85" />
                <span className="truncate tabular-nums">{filterPillLabel}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 opacity-75 transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                    filterOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {hasActiveFilter && (
                <button
                  type="button"
                  data-testid="cart-store-filter-reset"
                  aria-label="Reset semua filter"
                  onClick={() => {
                    setStoreFilter('all')
                    setCategoryFilter('all')
                    setFilterOpen(false)
                  }}
                  className="glass-chip w-10 h-10 rounded-xl text-slate-600 hover:text-slate-900 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                data-testid="cart-sort-order-toggle"
                aria-label={
                  cartSortOrder === 'recent'
                    ? 'Urutan terbaru di atas, ketuk untuk urutkan A sampai Z'
                    : cartSortOrder === 'az'
                      ? 'Urutan A sampai Z, ketuk untuk urutkan Z sampai A'
                      : 'Urutan Z sampai A, ketuk untuk kembali ke terbaru'
                }
                onClick={cycleSortOrder}
                className={`min-h-10 px-2.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 liquid-press cursor-pointer ${
                  cartSortOrder !== 'recent'
                    ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                    : 'glass-chip text-slate-800 hover:border-emerald-400'
                }`}
              >
                {cartSortOrder === 'recent' ? (
                  <>
                    <Clock className="w-3.5 h-3.5" />
                    <span>Terbaru</span>
                  </>
                ) : cartSortOrder === 'az' ? (
                  <>
                    <ArrowDownAZ className="w-3.5 h-3.5" />
                    <span>A–Z</span>
                  </>
                ) : (
                  <>
                    <ArrowUpZA className="w-3.5 h-3.5" />
                    <span>Z–A</span>
                  </>
                )}
              </button>

              <button
                type="button"
                data-testid="cart-share-btn"
                aria-label="Bagikan daftar belanja ke WhatsApp"
                onClick={onShareCart}
                className="glass-chip min-h-10 px-2.5 rounded-xl text-xs font-semibold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Bagikan</span>
              </button>
            </div>
          </div>

          {/* Unified Compact Store + Category Filter Panel */}
          {filterOpen && (
            <div
              data-testid="cart-store-filter-panel"
              className="surface-card rounded-2xl p-2.5 space-y-2.5 animate-liquid-panel"
            >
              <div className="space-y-1.5">
                <p className="px-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Toko
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    data-testid="cart-filter-all"
                    onClick={() => {
                      setStoreFilter('all')
                      setFilterOpen(false)
                    }}
                    className={`min-h-10 px-2.5 rounded-xl text-left flex items-center justify-between gap-1.5 text-xs font-semibold border liquid-press cursor-pointer ${
                      effectiveFilter === 'all'
                        ? 'bg-slate-900 border-slate-900 text-white shadow-xs'
                        : 'bg-white/85 border-white text-slate-700 hover:bg-white'
                    }`}
                  >
                    <span className="truncate">Semua Toko</span>
                    <span
                      className={`text-[11px] font-medium tabular-nums ${
                        effectiveFilter === 'all'
                          ? 'text-slate-300'
                          : 'text-slate-400'
                      }`}
                    >
                      {activeItems.length}
                    </span>
                  </button>

                  {storeCounts.unassigned > 0 && (
                    <button
                      type="button"
                      data-testid="cart-filter-unassigned"
                      onClick={() => {
                        setStoreFilter('unassigned')
                        setFilterOpen(false)
                      }}
                      className={`min-h-10 px-2.5 rounded-xl text-left flex items-center justify-between gap-1.5 text-xs font-semibold border liquid-press cursor-pointer ${
                        effectiveFilter === 'unassigned'
                          ? 'bg-amber-500 border-amber-500 text-white shadow-xs'
                          : 'bg-amber-50/90 border-amber-200/80 text-amber-800'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            effectiveFilter === 'unassigned'
                              ? 'bg-white'
                              : 'bg-amber-500'
                          }`}
                        />
                        <span className="truncate">Belum pilih</span>
                      </span>
                      <span className="text-[11px] font-medium tabular-nums">
                        {storeCounts.unassigned}
                      </span>
                    </button>
                  )}

                  {stores.map((s) => {
                    const isSelected = effectiveFilter === s.id
                    const count = storeCounts[s.id] ?? 0
                    return (
                      <button
                        key={s.id}
                        type="button"
                        data-testid={`cart-filter-${s.id}`}
                        onClick={() => {
                          setStoreFilter(s.id)
                          setFilterOpen(false)
                        }}
                        className={`min-h-10 px-2.5 rounded-xl text-left flex items-center justify-between gap-1.5 text-xs font-semibold border liquid-press cursor-pointer ${
                          isSelected
                            ? 'shadow-xs'
                            : count > 0
                              ? 'bg-white/85 border-white text-slate-800 hover:bg-white'
                              : 'bg-white/45 border-white/70 text-slate-400'
                        }`}
                        style={isSelected ? getSolidPillStyle(s.color) : undefined}
                      >
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{
                              backgroundColor: isSelected ? '#ffffff' : s.color,
                            }}
                          />
                          <span className="truncate">{s.shortLabel}</span>
                        </span>
                        <span
                          className={`text-[11px] font-medium tabular-nums ${
                            isSelected ? 'text-white/90' : ''
                          }`}
                        >
                          {count}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="border-t border-slate-200/60 pt-2 space-y-1.5">
                <p className="px-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Kategori
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    data-testid="cart-cat-filter-all"
                    onClick={() => {
                      setCategoryFilter('all')
                      setFilterOpen(false)
                    }}
                    className={`min-h-9 px-2.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 liquid-press cursor-pointer ${
                      effectiveCategoryFilter === 'all'
                        ? 'bg-slate-900 border-slate-900 text-white shadow-xs'
                        : 'bg-white/85 border-white text-slate-700 hover:bg-white'
                    }`}
                  >
                    <span>Semua</span>
                    <span
                      className={`text-[11px] tabular-nums ${
                        effectiveCategoryFilter === 'all'
                          ? 'text-slate-300'
                          : 'text-slate-400'
                      }`}
                    >
                      {activeItems.length}
                    </span>
                  </button>

                  {categories
                    .filter((c) => (categoryCounts[c.id] ?? 0) > 0)
                    .map((cat) => {
                      const isSelected = effectiveCategoryFilter === cat.id
                      const count = categoryCounts[cat.id] ?? 0
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          data-testid={`cart-cat-filter-${cat.id}`}
                          onClick={() => {
                            setCategoryFilter(cat.id)
                            setFilterOpen(false)
                          }}
                          className={`min-h-9 px-2.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 liquid-press cursor-pointer ${
                            isSelected
                              ? 'shadow-xs'
                              : 'bg-white/85 border-white text-slate-800 hover:bg-white'
                          }`}
                          style={
                            isSelected ? getSolidPillStyle(cat.color) : undefined
                          }
                        >
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{
                              backgroundColor: isSelected ? '#ffffff' : cat.color,
                            }}
                          />
                          <span>{cat.shortLabel}</span>
                          <span
                            className={`text-[11px] tabular-nums ${
                              isSelected ? 'text-white/90' : 'text-slate-400'
                            }`}
                          >
                            {count}
                          </span>
                        </button>
                      )
                    })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {hasFilteredItems ? (
        <div className="space-y-4">
          {groupedActive.map((group) => (
            <CategoryGroup
              key={group.config.id}
              categoryConfig={group.config}
              items={group.items}
              stores={stores}
              highlightedItemId={highlightedItemId}
              highlightTone={highlightTone}
              onToggleBought={onToggleBought}
              onAssignStore={onAssignStore}
              onOpenManageStores={onOpenManageStores}
              onEditItem={onEditItem}
              onDeleteItem={onDeleteItem}
            />
          ))}
        </div>
      ) : hasAnyActiveItems && hasActiveFilter ? (
        <div className="surface-card rounded-2xl px-4 py-4 flex items-center justify-between gap-3 animate-liquid-enter">
          <div className="min-w-0">
            <p className="text-[13px] font-bold text-slate-800">
              Belum ada item untuk filter ini
            </p>
            <p className="text-xs font-medium text-slate-600 mt-0.5">
              Coba ubah kombinasi toko atau kategori.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setStoreFilter('all')
              setCategoryFilter('all')
            }}
            className="glass-chip min-h-10 px-3 rounded-xl text-emerald-700 text-xs font-semibold shrink-0 cursor-pointer"
          >
            Semua
          </button>
        </div>
      ) : hasBoughtItems ? (
        <div className="surface-card rounded-2xl px-4 py-3.5 flex items-center gap-3 animate-liquid-enter">
          <div className="w-10 h-10 rounded-xl bg-emerald-50/90 text-emerald-600 flex items-center justify-center border border-emerald-200/70 shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-[15px] font-bold tracking-[-0.015em] text-slate-900">
              Belanja minggu ini selesai
            </h2>
            <p className="text-xs text-slate-600">
              Semua item sudah tercatat di Catatan Bulanan.
            </p>
          </div>
        </div>
      ) : (
        /* Compact Inset-Grouped Empty State */
        <section
          aria-label="Keranjang kosong"
          className="surface-card rounded-2xl overflow-hidden glass-divide animate-liquid-enter"
        >
          {/* Compact Left-Aligned Header Row */}
          <div className="px-4 py-3.5 flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-50/95 text-emerald-600 flex items-center justify-center border border-emerald-200/70 shrink-0">
              <ShoppingBasket className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-[15px] font-bold tracking-[-0.015em] text-slate-900 leading-snug">
                Keranjang kosong
              </h2>
              <p className="text-xs text-slate-500 truncate">
                Pilih dari catatan, paket, atau ketik cepat di bawah
              </p>
            </div>
          </div>

          {/* Action Row 1: Catatan Bulanan */}
          <button
            type="button"
            data-testid="empty-goto-catatan-btn"
            onClick={onGoToCatatan}
            className="w-full min-h-12 px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-white/55 active:bg-emerald-50/50 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <NotebookPen className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="text-sm font-semibold text-slate-800 truncate">
                Pilih dari Catatan
              </span>
            </span>
            <span className="flex items-center gap-1 text-xs font-semibold text-slate-400 shrink-0 tabular-nums">
              <span>{productRefCount} produk</span>
              <ChevronRight className="w-4 h-4 text-slate-300" />
            </span>
          </button>

          {/* Action Row 2: Paket Masak */}
          <button
            type="button"
            data-testid="empty-goto-paket-btn"
            onClick={onGoToPaket}
            className="w-full min-h-12 px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-white/55 active:bg-emerald-50/50 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <ChefHat className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="text-sm font-semibold text-slate-800 truncate">
                Muat Paket Masak
              </span>
            </span>
            <span className="flex items-center gap-1 text-xs font-semibold text-slate-400 shrink-0 tabular-nums">
              <span>{templateCount} paket</span>
              <ChevronRight className="w-4 h-4 text-slate-300" />
            </span>
          </button>

          {/* Action Row 3: Last Shopping Trip (when purchase history exists) */}
          {lastShoppingTrip && (
            <button
              type="button"
              data-testid="empty-last-trip-btn"
              onClick={() => onOpenLastTrip(lastShoppingTrip.dateKey)}
              className="w-full min-h-12 px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-white/55 active:bg-emerald-50/50 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <CalendarDays className="w-4 h-4 text-slate-500 shrink-0" />
                <span className="text-sm font-semibold text-slate-700 truncate">
                  Belanja terakhir ·{' '}
                  {formatShortDateLabel(lastShoppingTrip.dateKey)}
                </span>
              </span>
              <span className="flex items-center gap-1 text-xs font-bold text-emerald-700 shrink-0 tabular-nums">
                <span>{formatRupiah(lastShoppingTrip.total)}</span>
                <ChevronRight className="w-4 h-4 text-slate-300" />
              </span>
            </button>
          )}
        </section>
      )}

      {filteredBoughtItems.length > 0 && (
        <BasketDrawer
          items={filteredBoughtItems}
          stores={stores}
          boughtEstimatedSpend={filteredBoughtSpend}
          onToggleBought={onToggleBought}
          onDeleteItem={onDeleteItem}
          onClearBought={onClearBought}
          onOpenCalendarSummary={onOpenCalendarSummary}
        />
      )}
    </>
  )
})
