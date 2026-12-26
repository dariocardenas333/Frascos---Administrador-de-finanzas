import { AlertTriangle, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { Jar, JarSubcategory } from '../types';
import { createId, formatARS, formatPercent, roundPct } from '../utils/format';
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
}

const SUB_COLORS = ['#10B981', '#7C6DF0', '#38BDF8', '#F59E0B', '#FB7185', '#14B8A6', '#A78BFA', '#FB923C'];

function computeAmounts(balance: number, rows: { id: string; percentage: number }[]): Record<string, number> {
  const result: Record<string, number> = {};
  const positiveBalance = Math.max(0, balance);
  const totalCents = Math.round(positiveBalance * 100);
  if (totalCents === 0 || rows.length === 0) {
    for (const r of rows) result[r.id] = 0;
    return result;
  }

  const raw = rows.map((r) => {
    const exact = (totalCents * Math.max(0, r.percentage)) / 100;
    const base = Math.floor(exact);
    return { id: r.id, pct: r.percentage, base, rem: exact - base };
  });

  const pctSum = raw.reduce((a, b) => a + b.pct, 0);
  if (Math.abs(pctSum - 100) < 0.01) {
    let diff = totalCents - raw.reduce((a, b) => a + b.base, 0);
    const sorted = raw
      .map((item, idx) => ({ idx, rem: item.rem, pct: item.pct }))
      .filter((x) => x.pct > 0)
      .sort((a, b) => b.rem - a.rem);
    let cursor = 0;
    while (diff > 0 && sorted.length > 0) {
      raw[sorted[cursor % sorted.length].idx].base += 1;
      diff -= 1;
      cursor += 1;
    }
  }

  for (const item of raw) {
    result[item.id] = item.base / 100;
  }
  return result;
}

export function SubcategoriesModal({ open, onClose, jar, onSave }: SubcategoriesModalProps) {
  const [rows, setRows] = useState<DraftRow[]>([]);

  useEffect(() => {
    if (!open) return;
    if (jar.subcategories && jar.subcategories.length > 0) {
      setRows(
        jar.subcategories.map((s) => ({
          id: s.id,
          name: s.name,
          percentageStr: String(s.percentage).replace('.', ','),
        }))
      );
    } else {
      setRows([
        { id: createId('sub'), name: '', percentageStr: '50' },
        { id: createId('sub'), name: '', percentageStr: '50' },
      ]);
    }
  }, [open, jar]);

  const parsedRows = useMemo(
    () =>
      rows.map((r) => {
        const cleaned = r.percentageStr.trim().replace(',', '.');
        const num = cleaned === '' ? 0 : Number.parseFloat(cleaned);
        return {
          ...r,
          percentage: Number.isFinite(num) && num >= 0 ? Math.min(100, roundPct(num)) : 0,
        };
      }),
    [rows]
  );

  const totalPct = useMemo(
    () => roundPct(parsedRows.reduce((acc, r) => acc + r.percentage, 0)),
    [parsedRows]
  );

  const diff = roundPct(100 - totalPct);
  const allNamed = parsedRows.every((r) => r.name.trim().length > 0);
  const isClearingAll = parsedRows.length === 0;
  const isValid = isClearingAll || (Math.abs(diff) < 0.01 && allNamed);

  const amounts = useMemo(() => computeAmounts(jar.balance, parsedRows), [jar.balance, parsedRows]);

  const handleAddRow = () => {
    if (rows.length >= 20) return;
    const suggested = diff > 0 ? String(diff).replace('.', ',') : '0';
    setRows((prev) => [...prev, { id: createId('sub'), name: '', percentageStr: suggested }]);
  };

  const handleEqualize = () => {
    if (rows.length === 0) return;
    const base = Math.floor(10000 / rows.length) / 100;
    let sum = 0;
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

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid) return;
    const next: JarSubcategory[] = parsedRows.map((r) => ({
      id: r.id,
      name: r.name.trim().slice(0, 32),
      percentage: roundPct(r.percentage),
    }));
    onSave(next);
    onClose();
  };

  return (
    <SheetModal
      open={open}
      onClose={onClose}
      title={`Subcategorías · ${jar.name}`}
      subtitle={`Distribuí los ${formatARS(Math.max(0, jar.balance))} de este frasco en porcentajes.`}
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
                <span>Total: {formatPercent(totalPct)}</span>
              </span>
              {Math.abs(diff) >= 0.01 ? (
                <span className="tabular-nums font-semibold">
                  {diff > 0 ? `Falta ${formatPercent(diff)}` : `Sobra ${formatPercent(Math.abs(diff))}`}
                </span>
              ) : !allNamed ? (
                <span className="font-semibold">Completá los nombres</span>
              ) : (
                <span className="tabular-nums text-emerald-200">{formatARS(Math.max(0, jar.balance))}</span>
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
        {/* Live segmented preview bar */}
        {rows.length > 0 && (
          <div className="space-y-1.5">
            <div className="h-2.5 w-full rounded-full bg-white/[0.08] overflow-hidden flex gap-[2px]">
              {parsedRows.map((row, idx) => (
                <div
                  key={row.id}
                  className="h-full first:rounded-l-full last:rounded-r-full transition-all duration-200"
                  style={{
                    width: `${Math.min(100, row.percentage)}%`,
                    backgroundColor: SUB_COLORS[idx % SUB_COLORS.length],
                  }}
                />
              ))}
            </div>
            <div className="flex items-center justify-between">
              <p className="text-[11px] text-[#7C849B]">
                Los montos se recalculan automáticamente con el saldo del frasco.
              </p>
              <button
                type="button"
                onClick={handleEqualize}
                className="text-[11px] font-medium text-indigo-300 hover:text-indigo-200 whitespace-nowrap shrink-0 ml-2"
              >
                Repartir igual
              </button>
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
                      placeholder={`Ej.: ${idx === 0 ? 'Comida' : idx === 1 ? 'Alquiler' : 'Servicios'}`}
                      maxLength={32}
                      aria-label="Nombre de subcategoría"
                      className="flex-1 min-w-0 min-h-[40px] px-3 rounded-lg bg-[#161A26] border border-white/10 text-sm text-[#F2F4F8] placeholder:text-[#5B637A] focus:outline-none focus:border-indigo-400"
                    />
                    <div className="relative w-20 shrink-0">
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
                        aria-label="Porcentaje de subcategoría"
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

                  <div className="flex items-center justify-between text-xs pl-4 tabular-nums">
                    <span className="text-[#7C849B]">Monto asignado</span>
                    <span className="font-mono font-semibold text-emerald-400">
                      {formatARS(amounts[row.id] ?? 0)}
                    </span>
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

        {jar.balance < 0 && (
          <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2">
            Como este frasco tiene saldo negativo, los montos asignados se muestran en $ 0,00 hasta que vuelva a tener saldo positivo.
          </p>
        )}
      </form>
    </SheetModal>
  );
}
