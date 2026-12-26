import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Search,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Transaction, TransactionType } from '../types';
import { formatARS, formatDateES, formatPercent, getTodayISO, roundCents } from '../utils/format';
import { isSubcategoryTransfer } from '../utils/subcategories';

interface HistoryScreenProps {
  transactions: Transaction[];
  onDeleteTransaction: (tx: Transaction) => void;
  onAddIncome: () => void;
}

type DatePreset = 'all' | '7d' | 'this_month' | 'prev_month' | 'custom';

export function HistoryScreen({ transactions, onDeleteTransaction, onAddIncome }: HistoryScreenProps) {
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [datePreset, setDatePreset] = useState<DatePreset>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { startBoundary, endBoundary } = useMemo(() => {
    const today = new Date();
    if (datePreset === '7d') {
      const past = new Date(today);
      past.setDate(past.getDate() - 6);
      const iso = `${past.getFullYear()}-${String(past.getMonth() + 1).padStart(2, '0')}-${String(
        past.getDate()
      ).padStart(2, '0')}`;
      return { startBoundary: iso, endBoundary: getTodayISO() };
    }
    if (datePreset === 'this_month') {
      const y = today.getFullYear();
      const m = String(today.getMonth() + 1).padStart(2, '0');
      return { startBoundary: `${y}-${m}-01`, endBoundary: `${y}-${m}-31` };
    }
    if (datePreset === 'prev_month') {
      const prev = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const y = prev.getFullYear();
      const m = String(prev.getMonth() + 1).padStart(2, '0');
      return { startBoundary: `${y}-${m}-01`, endBoundary: `${y}-${m}-31` };
    }
    if (datePreset === 'custom') {
      return { startBoundary: fromDate, endBoundary: toDate };
    }
    return { startBoundary: '', endBoundary: '' };
  }, [datePreset, fromDate, toDate]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (typeFilter === 'income') {
        if (tx.type !== 'income' && tx.type !== 'initial') return false;
      } else if (typeFilter !== 'all' && tx.type !== typeFilter) {
        return false;
      }
      if (startBoundary && tx.date < startBoundary) return false;
      if (endBoundary && tx.date > endBoundary) return false;
      if (q) {
        const haystack = [
          tx.description,
          tx.category ?? '',
          tx.jarName ?? '',
          tx.subcategoryName ?? '',
          tx.fromJarName ?? '',
          tx.fromSubcategoryName ?? '',
          tx.toJarName ?? '',
          tx.toSubcategoryName ?? '',
          ...(tx.allocations?.map((a) => a.jarName) ?? []),
          ...(tx.allocations?.flatMap((a) => a.subcategoryAllocations?.map((s) => s.subcategoryName) ?? []) ?? []),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, typeFilter, startBoundary, endBoundary, search]);

  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of filtered) {
      if (tx.type === 'income') income += tx.amount;
      if (tx.type === 'expense') expense += tx.amount;
    }
    return {
      income: roundCents(income),
      expense: roundCents(expense),
      net: roundCents(income - expense),
    };
  }, [filtered]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#F2F4F8] tracking-tight">Movimientos</h1>
        <p className="text-xs text-[#98A0B3] mt-0.5">
          Historial completo de ingresos, gastos y transferencias.
        </p>
      </div>

      {/* Filters */}
      <section className="space-y-3">
        {/* Segmented type tabs */}
        <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#12151E] border border-white/8">
          {(
            [
              { id: 'all', label: 'Todos' },
              { id: 'income', label: 'Ingresos' },
              { id: 'expense', label: 'Gastos' },
              { id: 'transfer', label: 'Transf.' },
            ] as const
          ).map((tab) => {
            const active = typeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTypeFilter(tab.id)}
                className={`min-h-[38px] px-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-emerald-500 text-[#06120D] font-semibold'
                    : 'text-[#98A0B3] hover:text-[#F2F4F8]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Search & Date preset */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#687086] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por descripción o frasco..."
              className="w-full min-h-[42px] pl-10 pr-3.5 rounded-xl bg-[#12151E] border border-white/8 text-sm text-[#F2F4F8] placeholder:text-[#687086] focus:outline-none focus:border-emerald-500"
            />
          </div>

          <select
            aria-label="Filtrar por período"
            value={datePreset}
            onChange={(e) => setDatePreset(e.target.value as DatePreset)}
            className="min-h-[42px] sm:w-48 px-3 rounded-xl bg-[#12151E] border border-white/8 text-sm text-[#F2F4F8] focus:outline-none focus:border-emerald-500"
          >
            <option value="all">Todas las fechas</option>
            <option value="7d">Últimos 7 días</option>
            <option value="this_month">Este mes</option>
            <option value="prev_month">Mes anterior</option>
            <option value="custom">Rango personalizado</option>
          </select>
        </div>

        {datePreset === 'custom' && (
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="filter-from" className="block text-[11px] text-[#98A0B3] mb-1">
                Desde
              </label>
              <input
                id="filter-from"
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#12151E] border border-white/8 text-xs text-[#F2F4F8] focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label htmlFor="filter-to" className="block text-[11px] text-[#98A0B3] mb-1">
                Hasta
              </label>
              <input
                id="filter-to"
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#12151E] border border-white/8 text-xs text-[#F2F4F8] focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        )}
      </section>

      {/* Filtered summary */}
      {filtered.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#98A0B3] tabular-nums px-1">
          <span>
            {filtered.length} {filtered.length === 1 ? 'movimiento' : 'movimientos'}
          </span>
          <span aria-hidden="true" className="text-[#4B5368]">
            ·
          </span>
          <span>
            Ingresos: <strong className="text-emerald-400 font-medium">{formatARS(summary.income)}</strong>
          </span>
          <span aria-hidden="true" className="text-[#4B5368]">
            ·
          </span>
          <span>
            Gastos: <strong className="text-rose-400 font-medium">{formatARS(summary.expense)}</strong>
          </span>
          <span aria-hidden="true" className="text-[#4B5368]">
            ·
          </span>
          <span>
            Neto:{' '}
            <strong
              className={`font-medium ${summary.net >= 0 ? 'text-[#F2F4F8]' : 'text-rose-400'}`}
            >
              {formatARS(summary.net, { signed: true })}
            </strong>
          </span>
        </div>
      )}

      {/* Transaction list */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#12151E] border border-white/8 p-8 text-center space-y-3">
          <p className="text-sm text-[#98A0B3]">
            {transactions.length === 0
              ? 'Todavía no registraste ningún movimiento.'
              : 'No hay movimientos que coincidan con los filtros seleccionados.'}
          </p>
          {transactions.length === 0 && (
            <button
              type="button"
              onClick={onAddIncome}
              className="min-h-[42px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#06120D] text-sm font-semibold transition-colors"
            >
              Registrar primer ingreso
            </button>
          )}
        </div>
      ) : (
        <div className="rounded-2xl bg-[#12151E] border border-white/8 divide-y divide-white/6 overflow-hidden">
          {filtered.map((tx) => {
            const isIncome = tx.type === 'income';
            const isInitial = tx.type === 'initial';
            const isPositiveFlow = isIncome || isInitial;
            const isExpense = tx.type === 'expense';
            const isExpanded = expandedId === tx.id;
            const hasBreakdown = isPositiveFlow && tx.allocations && tx.allocations.length > 0;

            const involvedJars = isPositiveFlow
              ? `${tx.allocations?.filter((a) => a.amount > 0).length ?? 0} frascos`
              : isExpense
              ? `${tx.jarName ?? 'Frasco'}${tx.subcategoryName ? ` · ${tx.subcategoryName}` : ''}`
              : isSubcategoryTransfer(tx)
              ? `${tx.fromJarName ?? 'Frasco'}: ${tx.fromSubcategoryName} → ${tx.toSubcategoryName}`
              : `${tx.fromJarName ?? 'Origen'}${tx.fromSubcategoryName ? ` (${tx.fromSubcategoryName})` : ''} → ${
                  tx.toJarName ?? 'Destino'
                }${tx.toSubcategoryName ? ` (${tx.toSubcategoryName})` : ''}`;

            return (
              <div key={tx.id}>
                <div className="flex items-center gap-3 px-4 py-3.5 hover:bg-white/[0.02] transition-colors">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      isInitial
                        ? 'bg-teal-500/12 text-teal-300'
                        : isIncome
                        ? 'bg-emerald-500/12 text-emerald-400'
                        : isExpense
                        ? 'bg-rose-500/12 text-rose-400'
                        : 'bg-sky-500/12 text-sky-400'
                    }`}
                  >
                    {isInitial ? (
                      <Wallet className="w-4 h-4" />
                    ) : isIncome ? (
                      <ArrowDownLeft className="w-4 h-4" />
                    ) : isExpense ? (
                      <ArrowUpRight className="w-4 h-4" />
                    ) : (
                      <ArrowLeftRight className="w-4 h-4" />
                    )}
                  </div>

                  <div
                    className={`flex-1 min-w-0 ${hasBreakdown ? 'cursor-pointer' : ''}`}
                    onClick={() => {
                      if (hasBreakdown) setExpandedId(isExpanded ? null : tx.id);
                    }}
                  >
                    <p className="text-sm font-medium text-[#F2F4F8] truncate">
                      {tx.description ||
                        (isInitial ? 'Saldo inicial' : isIncome ? 'Ingreso' : isExpense ? 'Gasto' : 'Transferencia')}
                    </p>
                    <p className="text-xs text-[#98A0B3] mt-0.5 truncate">
                      <span>{formatDateES(tx.date)}</span>
                      <span aria-hidden="true" className="mx-1.5 text-[#4B5368]">
                        ·
                      </span>
                      <span>{involvedJars}</span>
                      {tx.category && (
                        <>
                          <span aria-hidden="true" className="mx-1.5 text-[#4B5368]">
                            ·
                          </span>
                          <span>{tx.category}</span>
                        </>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <span
                      className={`text-sm font-semibold font-mono tabular-nums mr-1 ${
                        isInitial
                          ? 'text-teal-300'
                          : isIncome
                          ? 'text-emerald-400'
                          : isExpense
                          ? 'text-rose-400'
                          : 'text-[#D2D7E3]'
                      }`}
                    >
                      {formatARS(isExpense ? -tx.amount : tx.amount, {
                        signed: isPositiveFlow || isExpense,
                      })}
                    </span>

                    {hasBreakdown && (
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : tx.id)}
                        aria-label={isExpanded ? 'Ocultar reparto' : 'Ver reparto'}
                        className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-[#98A0B3] hover:text-[#F2F4F8] hover:bg-white/8 transition-colors"
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onDeleteTransaction(tx)}
                      aria-label="Eliminar movimiento"
                      title="Eliminar movimiento"
                      className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-[#687086] hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Expandable income allocation breakdown */}
                {isExpanded && hasBreakdown && tx.allocations && (
                  <div className="px-4 pb-3.5 pt-1 pl-16 bg-[#0E1119] border-t border-white/5">
                    <p className="text-[11px] font-medium text-[#7C849B] mb-2">
                      Distribución aplicada
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
                      {tx.allocations
                        .filter((a) => a.amount > 0 || a.percentage > 0)
                        .map((alloc) => (
                          <div key={`${tx.id}_${alloc.jarId}`} className="space-y-1">
                            <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                              <span className="text-[#C5CBD9] truncate">
                                {alloc.jarName}{' '}
                                <span className="text-[#687086]">({formatPercent(alloc.percentage)})</span>
                              </span>
                              <span className="font-mono text-emerald-400 shrink-0">
                                {formatARS(alloc.amount)}
                              </span>
                            </div>
                            {alloc.subcategoryAllocations && alloc.subcategoryAllocations.length > 0 && (
                              <div className="pl-2.5 border-l border-white/8 space-y-0.5">
                                {alloc.subcategoryAllocations
                                  .filter((sa) => sa.amount > 0)
                                  .map((sa) => (
                                    <div
                                      key={`${tx.id}_${alloc.jarId}_${sa.subcategoryId}`}
                                      className="flex items-center justify-between gap-2 text-[11px] tabular-nums text-[#7C849B]"
                                    >
                                      <span className="truncate">
                                        {sa.subcategoryName} ({formatPercent(sa.percentage)})
                                      </span>
                                      <span className="font-mono shrink-0">{formatARS(sa.amount)}</span>
                                    </div>
                                  ))}
                              </div>
                            )}
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
