import { AlertTriangle, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { Jar, JarSubcategory } from '../types';
import { createId, formatARS, formatPercent, parseAmountInput, roundCents, roundPct } from '../utils/format';
import { computeSubcategoryDistribution, getSubcategoryBalance } from '../utils/subcategories';
import { SheetModal } from './SheetModal';

interface SubcategoriesModalProps {
  open: boolean;
  onClose: () => void;
  jar: Jar;
  onSave: (subcategories: JarSubcategory[]) => void;
}

interface DraftRow {
  id: string;
  name: string;
  percentageStr: string;
  balanceStr: string;
}

const SUB_COLORS = ['#10B981', '#7C6DF0', '#38BDF8', '#F59E0B', '#FB7185', '#14B8A6', '#A78BFA', '#FB923C'];

function formatEditableNumber(value: number): string {
  return String(roundCents(value)).replace('.', ',');
}

export function SubcategoriesModal({ open, onClose, jar, onSave }: SubcategoriesModalProps) {
  const [rows, setRows] = useState<DraftRow[]>([]);
  const [hadExisting, setHadExisting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (jar.subcategories && jar.subcategories.length > 0) {
      setHadExisting(true);
      setRows(
        jar.subcategories.map((s) => ({
          id: s.id,
          name: s.name,
          percentageStr: String(s.percentage).replace('.', ','),
          balanceStr: formatEditableNumber(getSubcategoryBalance(s)),
        }))
      );
    } else {
      setHadExisting(false);
      // Initial setup for a jar with no subcategories yet: prefill starting balances once
      // from the jar's current positive balance (user can freely edit each balance before saving).
      const starter: JarSubcategory[] = [
        { id: createId('sub'), name: '', percentage: 50, balance: 0 },
        { id: createId('sub'), name: '', percentage: 50, balance: 0 },
      ];
      const initialDist = computeSubcategoryDistribution(Math.max(0, jar.balance), starter);
      const distMap = new Map(initialDist.map((d) => [d.subcategoryId, d.amount]));
      setRows(
        starter.map((s) => ({
          id: s.id,
          name: s.name,
          percentageStr: '50',
          balanceStr: formatEditableNumber(distMap.get(s.id) ?? 0),
        }))
      );
    }
  }, [open, jar]);

  const parsedRows = useMemo(
    () =>
      rows.map((r) => {
        const cleanedPct = r.percentageStr.trim().replace(',', '.');
        const numPct = cleanedPct === '' ? 0 : Number.parseFloat(cleanedPct);
        const pct = Number.isFinite(numPct) && numPct >= 0 ? Math.min(100, roundPct(numPct)) : 0;

        const trimmedBal = r.balanceStr.trim();
        const isNeg = trimmedBal.startsWith('-');
        const rawBal = trimmedBal === '' || trimmedBal === '-' ? 0 : parseAmountInput(trimmedBal);
        const bal = Number.isFinite(rawBal)
          ? roundCents(isNeg && rawBal > 0 ? -rawBal : rawBal)
          : 0;

        return {
          ...r,
          percentage: pct,
          balance: bal,
        };
      }),
    [rows]
  );

  const totalPct = useMemo(
    () => roundPct(parsedRows.reduce((acc, r) => acc + r.percentage, 0)),
    [parsedRows]
  );

  const totalBalance = useMemo(
    () => roundCents(parsedRows.reduce((acc, r) => acc + r.balance, 0)),
    [parsedRows]
  );

  const balanceDiff = roundCents(jar.balance - totalBalance);
  const diff = roundPct(100 - totalPct);
  const allNamed = parsedRows.every((r) => r.name.trim().length > 0);
  const isClearingAll = parsedRows.length === 0;
  const isValid = isClearingAll || (Math.abs(diff) < 0.01 && allNamed);

  const handleAddRow = () => {
    if (rows.length >= 20) return;
    const suggested = diff > 0 ? String(diff).replace('.', ',') : '0';
    // Adding a new subcategory starts its envelope at $0 without taking money from other envelopes.
    setRows((prev) => [
      ...prev,
      { id: createId('sub'), name: '', percentageStr: suggested, balanceStr: '0' },
    ]);
  };

  const handleEqualizePercentages = () => {
    if (rows.length === 0) return;
    const base = Math.floor(10000 / rows.length) / 100;
    let sum = 0;
    // IMPORTANT: Never alter existing envelope balances when changing income percentages.
    setRows((prev) =>
      prev.map((row, idx) => {
        if (idx === prev.length - 1) {
          return { ...row, percentageStr: String(roundPct(100 - sum)).replace('.', ',') };
        }
        sum = roundPct(sum + base);
        return { ...row, percentageStr: String(base).replace('.', ',') };
      })
    );
  };

  const handleDistributeInitialBalanceOnce = () => {
    if (parsedRows.length === 0 || Math.abs(diff) >= 0.01) return;
    const dist = computeSubcategoryDistribution(
      Math.max(0, jar.balance),
      parsedRows.map((r) => ({ id: r.id, name: r.name, percentage: r.percentage, balance: 0 }))
    );
    const map = new Map(dist.map((d) => [d.subcategoryId, d.amount]));
    setRows((prev) =>
      prev.map((row) => ({
        ...row,
        balanceStr: formatEditableNumber(map.get(row.id) ?? 0),
      }))
    );
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid) return;
    const next: JarSubcategory[] = parsedRows.map((r) => ({
      id: r.id,
      name: r.name.trim().slice(0, 32),
      percentage: roundPct(r.percentage),
      balance: roundCents(r.balance),
    }));
    onSave(next);
    onClose();
  };

  const positiveSum = parsedRows.reduce((acc, r) => acc + Math.max(0, r.balance), 0);

  return (
    <SheetModal
      open={open}
      onClose={onClose}
      title={`Subcategorías · ${jar.name}`}
      subtitle="Cada subcategoría tiene su propio saldo independiente. Los porcentajes solo reparten nuevos ingresos."
      maxWidthClass="sm:max-w-xl"
      footer={
        <div className="space-y-2.5">
          {rows.length > 0 && (
            <div
              className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-medium border ${
                Math.abs(diff) < 0.01 && allNamed
                  ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                  : 'bg-amber-500/10 border-amber-500/25 text-amber-300'
              }`}
            >
              <span className="flex items-center gap-1.5 tabular-nums">
                {Math.abs(diff) < 0.01 && allNamed ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                )}
                <span>Ingresos: {formatPercent(totalPct)}</span>
              </span>
              {Math.abs(diff) >= 0.01 ? (
                <span className="tabular-nums font-semibold">
                  {diff > 0 ? `Falta ${formatPercent(diff)}` : `Sobra ${formatPercent(Math.abs(diff))}`}
                </span>
              ) : !allNamed ? (
                <span className="font-semibold">Completá los nombres</span>
              ) : (
                <span className="tabular-nums text-emerald-200">
                  Sobres: {formatARS(totalBalance)}
                </span>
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
              form="subcategories-form"
              disabled={!isValid}
              className="flex-[1.5] min-h-[46px] px-4 rounded-xl text-sm font-semibold text-[#05140E] bg-emerald-500 hover:bg-emerald-400 disabled:bg-white/10 disabled:text-[#687086] disabled:cursor-not-allowed transition-colors"
            >
              {isClearingAll ? 'Quitar subcategorías' : 'Guardar subcategorías'}
            </button>
          </div>
        </div>
      }
    >
      <form id="subcategories-form" onSubmit={handleSave} className="space-y-4">
        {/* Live segmented preview bar based on independent envelope balances */}
        {rows.length > 0 && (
          <div className="space-y-1.5">
            <div className="h-2.5 w-full rounded-full bg-white/[0.08] overflow-hidden flex gap-[2px]">
              {parsedRows.map((row, idx) => {
                const widthPct = positiveSum > 0 ? (Math.max(0, row.balance) / positiveSum) * 100 : 0;
                return (
                  <div
                    key={row.id}
                    className="h-full first:rounded-l-full last:rounded-r-full transition-all duration-200"
                    style={{
                      width: `${Math.min(100, widthPct)}%`,
                      backgroundColor: SUB_COLORS[idx % SUB_COLORS.length],
                    }}
                  />
                );
              })}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-[#7C849B]">
                Cambiar porcentajes no modifica los saldos actuales.
              </p>
              <div className="flex items-center gap-3">
                {!hadExisting && Math.abs(diff) < 0.01 && jar.balance > 0 && (
                  <button
                    type="button"
                    onClick={handleDistributeInitialBalanceOnce}
                    className="text-[11px] font-medium text-emerald-400 hover:text-emerald-300 whitespace-nowrap"
                  >
                    Repartir saldo inicial
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleEqualizePercentages}
                  className="text-[11px] font-medium text-indigo-300 hover:text-indigo-200 whitespace-nowrap"
                >
                  Igualar %
                </button>
              </div>
            </div>
          </div>
        )}

        {rows.length === 0 ? (
          <div className="py-6 text-center space-y-2 border border-dashed border-white/10 rounded-xl">
            <p className="text-sm text-[#98A0B3]">Este frasco no tiene subcategorías configuradas.</p>
            <p className="text-xs text-[#687086]">Guardá para quitarlas o agregá una nueva abajo.</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {parsedRows.map((row, idx) => {
              const dotColor = SUB_COLORS[idx % SUB_COLORS.length];
              return (
                <div
                  key={row.id}
                  className="rounded-xl bg-[#0E1119] border border-white/8 p-3 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: dotColor }}
                    />
                    <input
                      type="text"
                      value={row.name}
                      onChange={(e) => {
                        const val = e.target.value;
                        setRows((prev) =>
                          prev.map((item) => (item.id === row.id ? { ...item, name: val } : item))
                        );
                      }}
                      placeholder={`Ej.: ${idx === 0 ? 'Alimentación' : idx === 1 ? 'Hogar y servicios' : 'Mascotas'}`}
                      maxLength={32}
                      aria-label="Nombre de subcategoría"
                      className="flex-1 min-w-0 min-h-[40px] px-3 rounded-lg bg-[#161A26] border border-white/10 text-sm text-[#F2F4F8] placeholder:text-[#5B637A] focus:outline-none focus:border-indigo-400"
                    />
                    <div className="relative w-20 shrink-0" title="Porcentaje para nuevos ingresos">
                      <input
                        type="text"
                        inputMode="decimal"
                        value={row.percentageStr}
                        onChange={(e) => {
                          const cleaned = e.target.value.replace(/[^\d.,]/g, '');
                          setRows((prev) =>
                            prev.map((item) =>
                              item.id === row.id ? { ...item, percentageStr: cleaned } : item
                            )
                          );
                        }}
                        aria-label="Porcentaje para nuevos ingresos"
                        className="w-full min-h-[40px] pl-2 pr-6 rounded-lg bg-[#161A26] border border-white/10 text-right text-sm font-mono tabular-nums text-[#F2F4F8] focus:outline-none focus:border-indigo-400"
                      />
                      <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-[#7C849B]">%</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRows((prev) => prev.filter((item) => item.id !== row.id))}
                      aria-label="Quitar subcategoría"
                      className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[#7C849B] hover:text-rose-400 hover:bg-rose-500/10 transition-colors shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-3 text-xs pl-4 tabular-nums">
                    <span className="text-[#7C849B]">Saldo del sobre</span>
                    <div className="relative w-36 shrink-0">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-emerald-400">$</span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={row.balanceStr}
                        onChange={(e) => {
                          const cleaned = e.target.value.replace(/[^\d.,-]/g, '');
                          setRows((prev) =>
                            prev.map((item) =>
                              item.id === row.id ? { ...item, balanceStr: cleaned } : item
                            )
                          );
                        }}
                        aria-label={`Saldo independiente de ${row.name || 'subcategoría'}`}
                        className={`w-full min-h-[34px] pl-6 pr-2.5 rounded-lg bg-[#161A26] border border-white/8 text-right text-xs font-mono font-semibold tabular-nums focus:outline-none focus:border-emerald-500 ${
                          row.balance < 0
                            ? 'text-rose-400'
                            : row.balance === 0
                            ? 'text-[#7C849B]'
                            : 'text-emerald-400'
                        }`}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {rows.length < 20 && (
          <button
            type="button"
            onClick={handleAddRow}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-dashed border-indigo-400/40 bg-indigo-500/[0.04] hover:bg-indigo-500/[0.09] text-xs font-semibold text-indigo-200 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Agregar subcategoría</span>
          </button>
        )}

        {rows.length > 0 && Math.abs(balanceDiff) >= 0.01 && (
          <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2 leading-relaxed tabular-nums">
            {balanceDiff > 0
              ? `Quedarán ${formatARS(balanceDiff)} sin asignar a ninguna subcategoría dentro de «${jar.name}».`
              : `La suma de los sobres (${formatARS(totalBalance)}) supera el saldo del frasco (${formatARS(jar.balance)}) por ${formatARS(Math.abs(balanceDiff))}.`}
          </p>
        )}

        {jar.balance < 0 && rows.length > 0 && (
          <p className="text-[11px] text-[#98A0B3] bg-white/[0.04] border border-white/8 rounded-xl px-3 py-2 leading-relaxed">
            Cada sobre conserva su saldo exacto independientemente del total del frasco.
          </p>
        )}
      </form>
    </SheetModal>
  );
}
