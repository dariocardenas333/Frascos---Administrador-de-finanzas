import { AlertTriangle } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { EXPENSE_CATEGORIES } from '../constants/jars';
import type { Jar } from '../types';
import { formatARS, getTodayISO, parseAmountInput, roundCents } from '../utils/format';
import { JarIcon } from './JarIcon';
import { SheetModal } from './SheetModal';

interface ExpenseModalProps {
  open: boolean;
  onClose: () => void;
  jars: Jar[];
  defaultJarId?: string;
  onConfirm: (payload: {
    jarId: string;
    amount: number;
    description: string;
    date: string;
    category?: string;
  }) => void;
}

export function ExpenseModal({ open, onClose, jars, defaultJarId, onConfirm }: ExpenseModalProps) {
  const [amountStr, setAmountStr] = useState('');
  const [jarId, setJarId] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [category, setCategory] = useState('');
  const [confirmedNegative, setConfirmedNegative] = useState(false);

  useEffect(() => {
    if (!open) return;
    setAmountStr('');
    setDescription('');
    setDate(getTodayISO());
    setCategory('');
    setConfirmedNegative(false);
    const validDefault = jars.find((j) => j.id === defaultJarId);
    setJarId(validDefault?.id ?? jars[0]?.id ?? '');
  }, [open, jars, defaultJarId]);

  const selectedJar = useMemo(() => jars.find((j) => j.id === jarId), [jars, jarId]);

  const parsedAmount = useMemo(() => {
    const val = parseAmountInput(amountStr);
    return Number.isFinite(val) && val > 0 ? val : 0;
  }, [amountStr]);

  const resultingBalance = selectedJar ? roundCents(selectedJar.balance - parsedAmount) : 0;
  const willGoNegative = Boolean(selectedJar && parsedAmount > 0 && resultingBalance < 0);

  // Reset confirmation whenever amount or jar changes
  useEffect(() => {
    setConfirmedNegative(false);
  }, [parsedAmount, jarId]);

  const canSubmit = Boolean(selectedJar && parsedAmount > 0 && (!willGoNegative || confirmedNegative));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || !selectedJar) return;
    onConfirm({
      jarId: selectedJar.id,
      amount: parsedAmount,
      description: description.trim() || category || 'Gasto',
      date: date || getTodayISO(),
      category: category || undefined,
    });
    onClose();
  };

  return (
    <SheetModal
      open={open}
      onClose={onClose}
      title="Registrar gasto"
      subtitle="Descontá un gasto del frasco seleccionado."
      footer={
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[46px] px-4 rounded-xl text-sm font-medium text-[#D2D7E3] bg-white/6 hover:bg-white/10 transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="expense-form"
            disabled={!canSubmit}
            className={`flex-[1.5] min-h-[46px] px-4 rounded-xl text-sm font-semibold transition-colors disabled:bg-white/10 disabled:text-[#687086] disabled:cursor-not-allowed ${
              willGoNegative
                ? 'bg-amber-500 hover:bg-amber-400 text-[#0B0D14]'
                : 'bg-rose-500 hover:bg-rose-400 text-white'
            }`}
          >
            {willGoNegative ? 'Confirmar gasto' : 'Registrar gasto'}
          </button>
        </div>
      }
    >
      {jars.length === 0 ? (
        <p className="py-6 text-sm text-center text-[#98A0B3]">
          Todavía no hay frascos creados.
        </p>
      ) : (
        <form id="expense-form" onSubmit={handleSubmit} className="space-y-4">
          {/* Amount */}
          <div>
            <label htmlFor="expense-amount" className="block text-xs font-medium text-[#98A0B3] mb-1.5">
              Importe del gasto
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-lg font-medium text-rose-400">$</span>
              <input
                id="expense-amount"
                type="text"
                inputMode="decimal"
                autoFocus
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value.replace(/[^\d.,]/g, ''))}
                placeholder="1.200,00"
                className="w-full min-h-[54px] pl-9 pr-4 rounded-xl bg-[#0D1018] border border-white/12 text-2xl font-semibold text-[#F2F4F8] placeholder:text-[#4B5368] font-mono tabular-nums focus:outline-none focus:border-emerald-500 transition-colors"
              />
            </div>
          </div>

          {/* Jar selection */}
          <div>
            <span className="block text-xs font-medium text-[#98A0B3] mb-1.5">Frasco de origen</span>
            <div className="grid grid-cols-1 gap-1.5 max-h-48 overflow-y-auto pr-0.5">
              {jars.map((jar) => {
                const selected = jar.id === jarId;
                return (
                  <button
                    key={jar.id}
                    type="button"
                    onClick={() => setJarId(jar.id)}
                    aria-pressed={selected}
                    className={`w-full min-h-[48px] flex items-center gap-3 px-3 py-2 rounded-xl border text-left transition-colors ${
                      selected
                        ? 'bg-emerald-500/12 border-emerald-500/50 text-[#F2F4F8]'
                        : 'bg-[#0E1119] border-white/8 text-[#C5CBD9] hover:bg-white/[0.04]'
                    }`}
                  >
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${jar.color}1F`, color: jar.color }}
                    >
                      <JarIcon icon={jar.icon} className="w-4 h-4" />
                    </div>
                    <span className="flex-1 text-sm font-medium truncate">{jar.name}</span>
                    <span
                      className={`text-xs font-mono tabular-nums shrink-0 ${
                        jar.balance < 0 ? 'text-rose-400' : 'text-[#98A0B3]'
                      }`}
                    >
                      {formatARS(jar.balance)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Negative balance warning & explicit confirmation */}
          {willGoNegative && selectedJar && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 space-y-2.5">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-200 leading-relaxed">
                  <p className="font-semibold">Saldo insuficiente en «{selectedJar.name}»</p>
                  <p className="mt-0.5 tabular-nums text-amber-200/90">
                    Este gasto dejará el frasco con un saldo negativo de{' '}
                    <strong className="font-mono text-amber-300">{formatARS(resultingBalance)}</strong>.
                  </p>
                </div>
              </div>
              <label className="flex items-center gap-2.5 pt-2 border-t border-amber-500/20 text-xs font-medium text-amber-100 cursor-pointer select-none min-h-[36px]">
                <input
                  type="checkbox"
                  checked={confirmedNegative}
                  onChange={(e) => setConfirmedNegative(e.target.checked)}
                  className="w-4 h-4 rounded accent-amber-500"
                />
                <span>Confirmo que deseo registrar este gasto y dejar el saldo negativo</span>
              </label>
            </div>
          )}

          {/* Date & category */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="expense-date" className="block text-xs font-medium text-[#98A0B3] mb-1.5">
                Fecha
              </label>
              <input
                id="expense-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#0D1018] border border-white/10 text-sm text-[#F2F4F8] focus:outline-none focus:border-emerald-500 transition-colors"
              />
            </div>
            <div>
              <label htmlFor="expense-category" className="block text-xs font-medium text-[#98A0B3] mb-1.5">
                Categoría (opcional)
              </label>
              <select
                id="expense-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#0D1018] border border-white/10 text-sm text-[#F2F4F8] focus:outline-none focus:border-emerald-500 transition-colors"
              >
                <option value="">Sin especificar</option>
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Description */}
          <div>
            <label htmlFor="expense-desc" className="block text-xs font-medium text-[#98A0B3] mb-1.5">
              Descripción (opcional)
            </label>
            <input
              id="expense-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ej.: Supermercado, combustible, servicio..."
              maxLength={80}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0D1018] border border-white/10 text-sm text-[#F2F4F8] placeholder:text-[#5F6A64] focus:outline-none focus:border-emerald-500 transition-colors"
            />
          </div>
        </form>
      )}
    </SheetModal>
  );
}
