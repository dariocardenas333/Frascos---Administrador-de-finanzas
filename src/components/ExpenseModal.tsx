import { AlertTriangle, Layers } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { EXPENSE_CATEGORIES } from '../constants/jars';
import type { Jar } from '../types';
import { formatARS, getTodayISO, parseAmountInput, roundCents } from '../utils/format';
import { getSubcategoryBalance } from '../utils/subcategories';
import { JarIcon } from './JarIcon';
import { SheetModal } from './SheetModal';

interface ExpenseModalProps {
  open: boolean;
  onClose: () => void;
  jars: Jar[];
  defaultJarId?: string;
  defaultSubcategoryId?: string;
  onConfirm: (payload: {
    jarId: string;
    subcategoryId?: string;
    amount: number;
    description: string;
    date: string;
    category?: string;
  }) => void;
}

export function ExpenseModal({
  open,
  onClose,
  jars,
  defaultJarId,
  defaultSubcategoryId,
  onConfirm,
}: ExpenseModalProps) {
  const [amountStr, setAmountStr] = useState('');
  const [jarId, setJarId] = useState('');
  const [subcategoryId, setSubcategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [category, setCategory] = useState('');
  const [confirmedInsufficient, setConfirmedInsufficient] = useState(false);

  useEffect(() => {
    if (!open) return;
    setAmountStr('');
    setDescription('');
    setDate(getTodayISO());
    setCategory('');
    setConfirmedInsufficient(false);
    const validDefault = jars.find((j) => j.id === defaultJarId) ?? jars[0];
    setJarId(validDefault?.id ?? '');
    const subs = validDefault?.subcategories ?? [];
    if (subs.length > 0) {
      const validSub = subs.find((s) => s.id === defaultSubcategoryId) ?? subs[0];
      setSubcategoryId(validSub.id);
    } else {
      setSubcategoryId('');
    }
  }, [open, jars, defaultJarId, defaultSubcategoryId]);

  const selectedJar = useMemo(() => jars.find((j) => j.id === jarId), [jars, jarId]);
  const subcategories = useMemo(() => selectedJar?.subcategories ?? [], [selectedJar]);
  const hasSubcategories = subcategories.length > 0;
  const selectedSubcategory = useMemo(
    () => (hasSubcategories ? subcategories.find((s) => s.id === subcategoryId) : undefined),
    [hasSubcategories, subcategories, subcategoryId]
  );

  // Sync subcategory selection whenever user switches parent jar
  const handleSelectJar = (nextJarId: string) => {
    setJarId(nextJarId);
    const nextJar = jars.find((j) => j.id === nextJarId);
    const nextSubs = nextJar?.subcategories ?? [];
    setSubcategoryId(nextSubs[0]?.id ?? '');
  };

  const parsedAmount = useMemo(() => {
    const val = parseAmountInput(amountStr);
    return Number.isFinite(val) && val > 0 ? val : 0;
  }, [amountStr]);

  const currentSubBalance = selectedSubcategory ? getSubcategoryBalance(selectedSubcategory) : 0;
  const resultingSubBalance = selectedSubcategory
    ? roundCents(currentSubBalance - parsedAmount)
    : 0;
  const subShortfall =
    selectedSubcategory && parsedAmount > 0 && resultingSubBalance < 0
      ? roundCents(Math.abs(resultingSubBalance))
      : 0;

  const resultingJarBalance = selectedJar ? roundCents(selectedJar.balance - parsedAmount) : 0;
  const jarShortfall =
    selectedJar && parsedAmount > 0 && resultingJarBalance < 0
      ? roundCents(Math.abs(resultingJarBalance))
      : 0;

  const needsInsufficientConfirm = Boolean(
    parsedAmount > 0 && (hasSubcategories ? subShortfall > 0 : jarShortfall > 0)
  );

  // Reset confirmation whenever amount, jar, or subcategory changes
  useEffect(() => {
    setConfirmedInsufficient(false);
  }, [parsedAmount, jarId, subcategoryId]);

  const canSubmit = Boolean(
    selectedJar &&
      parsedAmount > 0 &&
      (!hasSubcategories || selectedSubcategory) &&
      (!needsInsufficientConfirm || confirmedInsufficient)
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || !selectedJar) return;
    onConfirm({
      jarId: selectedJar.id,
      subcategoryId: selectedSubcategory?.id,
      amount: parsedAmount,
      description: description.trim() || selectedSubcategory?.name || category || 'Gasto',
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
      subtitle={
        hasSubcategories
          ? 'Se descontará únicamente del saldo de la subcategoría elegida.'
          : 'Descontá un gasto del frasco seleccionado.'
      }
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
              needsInsufficientConfirm
                ? 'bg-amber-500 hover:bg-amber-400 text-[#0B0D14]'
                : 'bg-rose-500 hover:bg-rose-400 text-white'
            }`}
          >
            {needsInsufficientConfirm ? 'Confirmar gasto' : 'Registrar gasto'}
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
            <div className="grid grid-cols-1 gap-1.5 max-h-44 overflow-y-auto pr-0.5">
              {jars.map((jar) => {
                const selected = jar.id === jarId;
                return (
                  <button
                    key={jar.id}
                    type="button"
                    onClick={() => handleSelectJar(jar.id)}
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

          {/* Independent Subcategory envelope selection */}
          {hasSubcategories && selectedJar && (
            <div>
              <div className="flex items-center gap-1.5 mb-1.5">
                <Layers className="w-3.5 h-3.5 text-indigo-300" />
                <span className="text-xs font-medium text-[#98A0B3]">
                  Subcategoría de «{selectedJar.name}»
                </span>
              </div>
              <div className="grid grid-cols-1 gap-1.5 max-h-48 overflow-y-auto pr-0.5">
                {subcategories.map((sub) => {
                  const selected = sub.id === subcategoryId;
                  const bal = getSubcategoryBalance(sub);
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setSubcategoryId(sub.id)}
                      aria-pressed={selected}
                      className={`w-full min-h-[44px] flex items-center justify-between gap-3 px-3 py-2 rounded-xl border text-left transition-colors ${
                        selected
                          ? 'bg-indigo-500/15 border-indigo-400/50 text-[#F2F4F8]'
                          : 'bg-[#0E1119] border-white/8 text-[#C5CBD9] hover:bg-white/[0.04]'
                      }`}
                    >
                      <span className="text-sm font-medium truncate">{sub.name}</span>
                      <span
                        className={`text-xs font-mono tabular-nums shrink-0 ${
                          bal < 0 ? 'text-rose-400' : bal === 0 ? 'text-[#7C849B]' : 'text-emerald-400'
                        }`}
                      >
                        {formatARS(bal)}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-[11px] text-[#7C849B]">
                El resto de las subcategorías no cambiará su saldo.
              </p>
            </div>
          )}

          {/* Insufficient funds warning (shows exact shortfall & never auto-draws from others) */}
          {needsInsufficientConfirm && selectedJar && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 space-y-2.5">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-200 leading-relaxed">
                  {hasSubcategories && selectedSubcategory ? (
                    <>
                      <p className="font-semibold">
                        Saldo insuficiente en «{selectedSubcategory.name}»
                      </p>
                      <p className="mt-0.5 tabular-nums text-amber-200/90">
                        Disponible: <strong className="font-mono text-amber-100">{formatARS(currentSubBalance)}</strong>
                        {' · '}
                        Te faltan <strong className="font-mono text-amber-300">{formatARS(subShortfall)}</strong>.
                      </p>
                      <p className="mt-1 text-amber-200/80">
                        No se descontará dinero automáticamente de otras subcategorías.
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-semibold">Saldo insuficiente en «{selectedJar.name}»</p>
                      <p className="mt-0.5 tabular-nums text-amber-200/90">
                        Te faltan <strong className="font-mono text-amber-300">{formatARS(jarShortfall)}</strong>. Este gasto dejará el frasco en{' '}
                        <strong className="font-mono text-amber-300">{formatARS(resultingJarBalance)}</strong>.
                      </p>
                    </>
                  )}
                </div>
              </div>
              <label className="flex items-center gap-2.5 pt-2 border-t border-amber-500/20 text-xs font-medium text-amber-100 cursor-pointer select-none min-h-[36px]">
                <input
                  type="checkbox"
                  checked={confirmedInsufficient}
                  onChange={(e) => setConfirmedInsufficient(e.target.checked)}
                  className="w-4 h-4 rounded accent-amber-500"
                />
                <span>
                  {hasSubcategories && selectedSubcategory
                    ? `Confirmo descontar igualmente de «${selectedSubcategory.name}» (${formatARS(resultingSubBalance)})`
                    : 'Confirmo que deseo registrar este gasto y dejar el saldo negativo'}
                </span>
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
