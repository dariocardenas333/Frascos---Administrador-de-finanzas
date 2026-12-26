import { AlertTriangle, CheckCircle2, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { INCOME_CATEGORIES } from '../constants/jars';
import type { IncomeAllocation, Jar } from '../types';
import {
  calculateAllocations,
  formatARS,
  formatPercent,
  getTodayISO,
  parseAmountInput,
  roundPct,
} from '../utils/format';
import { computeSubcategoryDistribution } from '../utils/subcategories';
import { JarIcon } from './JarIcon';
import { SheetModal } from './SheetModal';

interface IncomeModalProps {
  open: boolean;
  onClose: () => void;
  jars: Jar[];
  mode?: 'income' | 'initial';
  onConfirm: (payload: {
    mode: 'income' | 'initial';
    amount: number;
    description: string;
    date: string;
    category?: string;
    allocations: IncomeAllocation[];
    saveAsDefault: boolean;
  }) => void;
  onCreateFirstJar?: () => void;
}

export function IncomeModal({
  open,
  onClose,
  jars,
  mode = 'income',
  onConfirm,
  onCreateFirstJar,
}: IncomeModalProps) {
  const isInitial = mode === 'initial';
  const [amountStr, setAmountStr] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [category, setCategory] = useState('');
  const [pctInputs, setPctInputs] = useState<Record<string, string>>({});
  const [saveAsDefault, setSaveAsDefault] = useState(false);

  const resetPercentagesToDefault = () => {
    const initial: Record<string, string> = {};
    for (const jar of jars) {
      initial[jar.id] = String(jar.percentage).replace('.', ',');
    }
    setPctInputs(initial);
  };

  useEffect(() => {
    if (!open) return;
    setAmountStr('');
    setDescription('');
    setDate(getTodayISO());
    setCategory('');
    setSaveAsDefault(false);
    resetPercentagesToDefault();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, jars]);

  const parsedAmount = useMemo(() => {
    const val = parseAmountInput(amountStr);
    return Number.isFinite(val) && val > 0 ? val : 0;
  }, [amountStr]);

  const numericPercentages = useMemo(() => {
    const map: Record<string, number> = {};
    for (const jar of jars) {
      const raw = (pctInputs[jar.id] ?? '').trim().replace(',', '.');
      const num = raw === '' ? 0 : Number.parseFloat(raw);
      map[jar.id] = Number.isFinite(num) && num >= 0 ? roundPct(num) : 0;
    }
    return map;
  }, [jars, pctInputs]);

  const totalPercent = useMemo(
    () => roundPct(jars.reduce((acc, jar) => acc + (numericPercentages[jar.id] ?? 0), 0)),
    [jars, numericPercentages]
  );

  const percentDiff = roundPct(100 - totalPercent);
  const isPercentValid = jars.length > 0 && Math.abs(percentDiff) < 0.01;
  const canConfirm = parsedAmount > 0 && isPercentValid;

  const hasCustomPercentages = useMemo(
    () => jars.some((jar) => Math.abs((numericPercentages[jar.id] ?? 0) - jar.percentage) > 0.001),
    [jars, numericPercentages]
  );

  const allocations = useMemo(
    () => calculateAllocations(parsedAmount, jars, numericPercentages),
    [parsedAmount, jars, numericPercentages]
  );

  const handleCompleteTo100 = (targetJarId: string) => {
    const current = numericPercentages[targetJarId] ?? 0;
    const next = Math.max(0, roundPct(current + percentDiff));
    setPctInputs((prev) => ({
      ...prev,
      [targetJarId]: String(next).replace('.', ','),
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canConfirm) return;
    onConfirm({
      mode,
      amount: parsedAmount,
      description:
        description.trim() || (isInitial ? 'Saldo inicial' : category || 'Ingreso'),
      date: date || getTodayISO(),
      category: isInitial ? 'Saldo inicial' : category || undefined,
      allocations,
      saveAsDefault: saveAsDefault && hasCustomPercentages,
    });
    onClose();
  };

  return (
    <SheetModal
      open={open}
      onClose={onClose}
      title={isInitial ? 'Añadir dinero actual' : 'Añadir ingreso'}
      subtitle={
        isInitial
          ? 'Distribuí el dinero con el que ya contás entre tus frascos.'
          : 'Repartí automáticamente el importe entre tus frascos.'
      }
      maxWidthClass="sm:max-w-xl"
      footer={
        <div className="space-y-2.5">
          {jars.length > 0 && (
            <div
              className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-medium border ${
                isPercentValid
                  ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                  : 'bg-amber-500/10 border-amber-500/25 text-amber-300'
              }`}
            >
              <span className="flex items-center gap-1.5">
                {isPercentValid ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                )}
                <span className="tabular-nums">Total asignado: {formatPercent(totalPercent)}</span>
              </span>
              {!isPercentValid && (
                <span className="tabular-nums font-semibold">
                  {percentDiff > 0 ? `Falta ${formatPercent(percentDiff)}` : `Sobra ${formatPercent(Math.abs(percentDiff))}`}
                </span>
              )}
              {isPercentValid && parsedAmount > 0 && (
                <span className="tabular-nums text-emerald-200">{formatARS(parsedAmount)}</span>
              )}
            </div>
          )}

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
              form="income-form"
              disabled={!canConfirm}
              className="flex-[1.6] min-h-[46px] px-4 rounded-xl text-sm font-semibold text-[#06120D] bg-emerald-500 hover:bg-emerald-400 disabled:bg-white/10 disabled:text-[#687086] disabled:cursor-not-allowed transition-colors"
            >
              {isInitial ? 'Distribuir dinero' : 'Confirmar ingreso'}
            </button>
          </div>
        </div>
      }
    >
      {jars.length === 0 ? (
        <div className="py-8 text-center space-y-4">
          <p className="text-sm text-[#98A0B3]">
            Primero creá al menos un frasco para poder repartir tu ingreso.
          </p>
          {onCreateFirstJar && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onCreateFirstJar();
              }}
              className="min-h-[44px] px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#06120D] text-sm font-semibold transition-colors"
            >
              Crear mi primer frasco
            </button>
          )}
        </div>
      ) : (
        <form id="income-form" onSubmit={handleSubmit} className="space-y-4">
          {/* Amount input */}
          <div>
            <label htmlFor="income-amount" className="block text-xs font-medium text-[#98A0B3] mb-1.5">
              {isInitial ? 'Dinero actual disponible' : 'Importe del ingreso'}
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-lg font-medium text-emerald-400">$</span>
              <input
                id="income-amount"
                type="text"
                inputMode="decimal"
                autoFocus
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value.replace(/[^\d.,]/g, ''))}
                placeholder="4.500,00"
                className="w-full min-h-[54px] pl-9 pr-4 rounded-xl bg-[#0D1018] border border-white/12 text-2xl font-semibold text-[#F2F4F8] placeholder:text-[#4B5368] font-mono tabular-nums focus:outline-none focus:border-emerald-500 transition-colors"
              />
            </div>
            {parsedAmount > 0 && (
              <p className="text-xs text-emerald-400 mt-1 tabular-nums">
                Se distribuirán {formatARS(parsedAmount)}
              </p>
            )}
          </div>

          {/* Date & category row */}
          <div className={`grid grid-cols-1 ${isInitial ? '' : 'sm:grid-cols-2'} gap-3`}>
            <div>
              <label htmlFor="income-date" className="block text-xs font-medium text-[#98A0B3] mb-1.5">
                Fecha
              </label>
              <input
                id="income-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#0D1018] border border-white/10 text-sm text-[#F2F4F8] focus:outline-none focus:border-emerald-500 transition-colors"
              />
            </div>
            {!isInitial && (
              <div>
                <label htmlFor="income-category" className="block text-xs font-medium text-[#98A0B3] mb-1.5">
                  Fuente (opcional)
                </label>
                <select
                  id="income-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#0D1018] border border-white/10 text-sm text-[#F2F4F8] focus:outline-none focus:border-emerald-500 transition-colors"
                >
                  <option value="">Sin especificar</option>
                  {INCOME_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Description */}
          <div>
            <label htmlFor="income-desc" className="block text-xs font-medium text-[#98A0B3] mb-1.5">
              Descripción (opcional)
            </label>
            <input
              id="income-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                isInitial
                  ? 'Ej.: Efectivo y cuenta bancaria actual'
                  : 'Ej.: Cobro quincenal, venta de repuestos...'
              }
              maxLength={80}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0D1018] border border-white/10 text-sm text-[#F2F4F8] placeholder:text-[#5F6A64] focus:outline-none focus:border-emerald-500 transition-colors"
            />
          </div>

          {/* Allocation section */}
          <div className="pt-2 border-t border-white/8">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="text-sm font-semibold text-[#F2F4F8]">Reparto entre frascos</h3>
                <p className="text-[11px] text-[#7C849B]">
                  Los porcentajes deben sumar exactamente 100%.
                </p>
              </div>
              {hasCustomPercentages && (
                <button
                  type="button"
                  onClick={resetPercentagesToDefault}
                  className="inline-flex items-center gap-1 min-h-[34px] px-2.5 rounded-lg text-xs font-medium text-[#98A0B3] hover:text-[#F2F4F8] hover:bg-white/6 transition-colors whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Habitual</span>
                </button>
              )}
            </div>

            <div className="divide-y divide-white/6 border border-white/8 rounded-xl bg-[#0E1119] overflow-hidden">
              {jars.map((jar, idx) => {
                const alloc = allocations[idx];
                const rawVal = pctInputs[jar.id] ?? '';
                return (
                  <div key={jar.id} className="flex items-center gap-3 px-3 py-2.5">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${jar.color}1F`, color: jar.color }}
                    >
                      <JarIcon icon={jar.icon} className="w-4 h-4" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[#F2F4F8] truncate">{jar.name}</p>
                      <p className="text-xs font-mono tabular-nums text-emerald-400">
                        {formatARS(alloc?.amount ?? 0)}
                      </p>
                      {jar.subcategories && jar.subcategories.length > 0 && (alloc?.amount ?? 0) > 0 && (
                        <p className="text-[11px] text-[#7C849B] mt-0.5 truncate tabular-nums">
                          {computeSubcategoryDistribution(alloc?.amount ?? 0, jar.subcategories)
                            .filter((sa) => sa.amount > 0)
                            .map((sa) => `${sa.subcategoryName}: ${formatARS(sa.amount, { showDecimals: false })}`)
                            .join(' · ')}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {!isPercentValid && percentDiff > 0 && idx === 0 && (
                        <button
                          type="button"
                          onClick={() => handleCompleteTo100(jar.id)}
                          title="Completar al 100%"
                          className="min-h-[34px] px-2 rounded-lg text-[11px] font-medium text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 transition-colors whitespace-nowrap"
                        >
                          +{formatPercent(percentDiff)}
                        </button>
                      )}
                      <div className="relative w-20">
                        <input
                          type="text"
                          inputMode="decimal"
                          aria-label={`Porcentaje para ${jar.name}`}
                          value={rawVal}
                          onChange={(e) => {
                            const cleaned = e.target.value.replace(/[^\d.,]/g, '');
                            setPctInputs((prev) => ({ ...prev, [jar.id]: cleaned }));
                          }}
                          className="w-full min-h-[38px] pl-2.5 pr-6 rounded-lg bg-[#181D2B] border border-white/10 text-right text-sm font-mono tabular-nums text-[#F2F4F8] focus:outline-none focus:border-emerald-500"
                        />
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-[#7C849B]">%</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {hasCustomPercentages && isPercentValid && (
              <label className="flex items-center gap-2.5 mt-3 text-xs text-[#98A0B3] cursor-pointer select-none min-h-[36px]">
                <input
                  type="checkbox"
                  checked={saveAsDefault}
                  onChange={(e) => setSaveAsDefault(e.target.checked)}
                  className="w-4 h-4 rounded accent-emerald-500"
                />
                <span>Guardar estos porcentajes como mi distribución habitual</span>
              </label>
            )}
          </div>
        </form>
      )}
    </SheetModal>
  );
}
