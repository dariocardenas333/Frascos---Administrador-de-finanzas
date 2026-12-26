import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Layers,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { JarVisual } from '../components/JarVisual';
import { SubcategoriesModal } from '../components/SubcategoriesModal';
import type { Jar, JarSubcategory, Transaction } from '../types';
import { formatARS, formatDateES, formatPercent, roundCents } from '../utils/format';
import {
  getSubcategoryBalance,
  getUnassignedJarBalance,
  isSubcategoryTransfer,
} from '../utils/subcategories';

const SUB_COLORS = ['#10B981', '#7C6DF0', '#38BDF8', '#F59E0B', '#FB7185', '#14B8A6', '#A78BFA', '#FB923C'];

interface JarDetailScreenProps {
  jar: Jar;
  transactions: Transaction[];
  allJarsTotalPositive: number;
  canTransfer: boolean;
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onAddExpense: () => void;
  onTransfer: () => void;
  onTransferSubcategories: () => void;
  onDeleteTransaction: (tx: Transaction) => void;
  onSaveSubcategories: (subcategories: JarSubcategory[]) => void;
}

interface JarMovementItem {
  transaction: Transaction;
  delta: number;
  label: string;
  subtitle: string;
  direction: 'in' | 'out';
}

export function JarDetailScreen({
  jar,
  transactions,
  allJarsTotalPositive,
  canTransfer,
  onBack,
  onEdit,
  onDelete,
  onAddExpense,
  onTransfer,
  onTransferSubcategories,
  onDeleteTransaction,
  onSaveSubcategories,
}: JarDetailScreenProps) {
  const [subModalOpen, setSubModalOpen] = useState(false);

  const subcategoryEnvelopes = useMemo(() => {
    const subs = jar.subcategories ?? [];
    return subs.map((s) => ({
      ...s,
      balance: getSubcategoryBalance(s),
    }));
  }, [jar.subcategories]);

  const positiveSubSum = useMemo(
    () => subcategoryEnvelopes.reduce((acc, s) => acc + Math.max(0, s.balance), 0),
    [subcategoryEnvelopes]
  );

  const unassignedBalance = useMemo(() => getUnassignedJarBalance(jar), [jar]);

  const { items, totalIn, totalOut, netTransfers } = useMemo(() => {
    const list: JarMovementItem[] = [];
    let incomeSum = 0;
    let expenseSum = 0;
    let transferNet = 0;

    for (const tx of transactions) {
      if (tx.type === 'income' || tx.type === 'initial') {
        const alloc = tx.allocations?.find((a) => a.jarId === jar.id);
        if (alloc && alloc.amount > 0) {
          incomeSum += alloc.amount;
          const isInitial = tx.type === 'initial';
          list.push({
            transaction: tx,
            delta: alloc.amount,
            label: tx.description || (isInitial ? 'Saldo inicial' : 'Ingreso'),
            subtitle: `${formatDateES(tx.date)} · ${formatPercent(alloc.percentage)} ${
              isInitial ? 'del dinero actual' : 'del ingreso'
            } (${formatARS(tx.amount)})`,
            direction: 'in',
          });
        }
      } else if (tx.type === 'expense' && tx.jarId === jar.id) {
        expenseSum += tx.amount;
        const details = [formatDateES(tx.date)];
        if (tx.subcategoryName) details.push(tx.subcategoryName);
        if (tx.category) details.push(tx.category);
        list.push({
          transaction: tx,
          delta: -tx.amount,
          label: tx.description || tx.subcategoryName || 'Gasto',
          subtitle: details.join(' · '),
          direction: 'out',
        });
      } else if (tx.type === 'transfer') {
        if (isSubcategoryTransfer(tx) && tx.fromJarId === jar.id) {
          list.push({
            transaction: tx,
            delta: tx.amount,
            label: tx.description || `${tx.fromSubcategoryName} → ${tx.toSubcategoryName}`,
            subtitle: `${formatDateES(tx.date)} · ${tx.fromSubcategoryName ?? 'Origen'} → ${
              tx.toSubcategoryName ?? 'Destino'
            }`,
            direction: 'in',
          });
        } else if (tx.fromJarId === jar.id) {
          transferNet -= tx.amount;
          const fromLabel = tx.fromSubcategoryName ? ` (${tx.fromSubcategoryName})` : '';
          list.push({
            transaction: tx,
            delta: -tx.amount,
            label: tx.description || `Transferencia a ${tx.toJarName ?? 'otro frasco'}`,
            subtitle: `${formatDateES(tx.date)} · Enviado${fromLabel} a ${tx.toJarName ?? 'otro frasco'}`,
            direction: 'out',
          });
        } else if (tx.toJarId === jar.id) {
          transferNet += tx.amount;
          const toLabel = tx.toSubcategoryName ? ` (${tx.toSubcategoryName})` : '';
          list.push({
            transaction: tx,
            delta: tx.amount,
            label: tx.description || `Transferencia desde ${tx.fromJarName ?? 'otro frasco'}`,
            subtitle: `${formatDateES(tx.date)} · Recibido${toLabel} de ${tx.fromJarName ?? 'otro frasco'}`,
            direction: 'in',
          });
        }
      }
    }

    return {
      items: list,
      totalIn: roundCents(incomeSum),
      totalOut: roundCents(expenseSum),
      netTransfers: roundCents(transferNet),
    };
  }, [jar.id, transactions]);

  const fillRatio =
    jar.balance > 0 && allJarsTotalPositive > 0 ? Math.min(1, jar.balance / allJarsTotalPositive) : 0;

  return (
    <div className="space-y-5">
      {/* Top back row */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[42px] inline-flex items-center gap-2 -ml-2 px-3 rounded-xl text-sm font-medium text-[#C5CBD9] hover:text-[#F2F4F8] hover:bg-white/6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Mis frascos</span>
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onEdit}
            aria-label="Editar frasco"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center gap-1.5 px-3 rounded-xl bg-white/6 hover:bg-white/10 text-xs font-medium text-[#F2F4F8] transition-colors"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Editar</span>
          </button>
          <button
            type="button"
            onClick={onDelete}
            aria-label="Eliminar frasco"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl bg-white/6 hover:bg-rose-500/15 text-[#98A0B3] hover:text-rose-400 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Hero jar overview */}
      <section className="rounded-2xl bg-[#12151E] border border-white/8 p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <JarVisual
            color={jar.color}
            icon={jar.icon}
            fillRatio={fillRatio}
            size="lg"
            isNegative={jar.balance < 0}
          />
          <div className="flex-1 min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-[#F2F4F8] tracking-tight truncate">
              {jar.name}
            </h1>
            <p
              className={`mt-1 text-3xl font-bold font-mono tabular-nums ${
                jar.balance < 0 ? 'text-rose-400' : 'text-[#F2F4F8]'
              }`}
            >
              {formatARS(jar.balance)}
            </p>
            <p className="mt-1.5 text-xs text-[#98A0B3] tabular-nums">
              Porcentaje habitual asignado:{' '}
              <strong className="font-medium text-[#F2F4F8]">{formatPercent(jar.percentage)}</strong>
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onAddExpense}
                className="min-h-[42px] inline-flex items-center gap-2 px-4 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/25 text-rose-300 text-xs font-semibold transition-colors whitespace-nowrap"
              >
                <ArrowUpRight className="w-4 h-4" />
                <span>Registrar gasto</span>
              </button>
              {canTransfer && (
                <button
                  type="button"
                  onClick={onTransfer}
                  className="min-h-[42px] inline-flex items-center gap-2 px-4 rounded-xl bg-emerald-500/12 hover:bg-emerald-500/22 border border-emerald-500/25 text-emerald-300 text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                  <span>Transferir dinero</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Summary metrics */}
        <div className="mt-6 pt-5 border-t border-white/8 grid grid-cols-2 sm:grid-cols-3 gap-4">
          <div>
            <p className="text-xs text-[#98A0B3]">Ingresos recibidos</p>
            <p className="mt-1 text-base font-semibold font-mono tabular-nums text-emerald-400">
              {formatARS(totalIn)}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#98A0B3]">Gastos realizados</p>
            <p className="mt-1 text-base font-semibold font-mono tabular-nums text-rose-400">
              {formatARS(totalOut)}
            </p>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <p className="text-xs text-[#98A0B3]">Transferencias netas</p>
            <p className="mt-1 text-base font-semibold font-mono tabular-nums text-[#D2D7E3]">
              {formatARS(netTransfers, { signed: true })}
            </p>
          </div>
        </div>
      </section>

      {/* Subcategorías section */}
      <section className="rounded-2xl bg-[#12151E] border border-white/8 p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Layers className="w-4 h-4 text-indigo-300 shrink-0" />
            <h2 className="text-base font-semibold text-[#F2F4F8] truncate">Subcategorías</h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {subcategoryEnvelopes.length >= 2 && (
              <button
                type="button"
                onClick={onTransferSubcategories}
                className="min-h-[36px] inline-flex items-center gap-1.5 px-3 rounded-lg bg-emerald-500/12 hover:bg-emerald-500/22 border border-emerald-500/25 text-xs font-medium text-emerald-300 transition-colors whitespace-nowrap shrink-0"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                <span>Transferir</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setSubModalOpen(true)}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-400/25 text-xs font-medium text-indigo-200 transition-colors whitespace-nowrap shrink-0"
            >
              {subcategoryEnvelopes.length === 0 ? (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  <span>Añadir subcategorías</span>
                </>
              ) : (
                <>
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Gestionar</span>
                </>
              )}
            </button>
          </div>
        </div>

        {subcategoryEnvelopes.length === 0 ? (
          <p className="text-xs text-[#98A0B3] leading-relaxed">
            Dividí «{jar.name}» en sobres independientes (por ejemplo: comida, alquiler, mascotas o servicios). Los porcentajes solo reparten nuevos ingresos.
          </p>
        ) : (
          <div className="space-y-3.5">
            {/* Segmented bar reflecting actual independent envelope balances */}
            <div className="h-2 w-full rounded-full bg-white/[0.08] overflow-hidden flex gap-[2px]">
              {subcategoryEnvelopes.map((sub, idx) => {
                const widthPct = positiveSubSum > 0 ? (Math.max(0, sub.balance) / positiveSubSum) * 100 : 0;
                return (
                  <div
                    key={sub.id}
                    className="h-full first:rounded-l-full last:rounded-r-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, widthPct)}%`,
                      backgroundColor: SUB_COLORS[idx % SUB_COLORS.length],
                    }}
                  />
                );
              })}
            </div>

            {/* Subcategory rows */}
            <div className="divide-y divide-white/6 rounded-xl bg-[#0E1119] border border-white/6 overflow-hidden">
              {subcategoryEnvelopes.map((sub, idx) => {
                const dotColor = SUB_COLORS[idx % SUB_COLORS.length];
                return (
                  <div key={sub.id} className="flex items-center gap-3 px-3.5 py-3">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: dotColor }}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[#F2F4F8] truncate">{sub.name}</p>
                      <p className="text-[11px] text-[#7C849B] tabular-nums">
                        {formatPercent(sub.percentage)} en nuevos ingresos
                      </p>
                    </div>
                    <span
                      className={`text-sm font-semibold font-mono tabular-nums shrink-0 ${
                        sub.balance < 0
                          ? 'text-rose-400'
                          : sub.balance === 0
                          ? 'text-[#7C849B]'
                          : 'text-emerald-400'
                      }`}
                    >
                      {formatARS(sub.balance)}
                    </span>
                  </div>
                );
              })}
              {Math.abs(unassignedBalance) >= 0.01 && (
                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-white/[0.02]">
                  <span className="text-xs text-[#7C849B]">
                    {unassignedBalance > 0 ? 'Sin asignar a subcategorías' : 'Diferencia con el total del frasco'}
                  </span>
                  <span
                    className={`text-xs font-mono font-medium tabular-nums shrink-0 ${
                      unassignedBalance < 0 ? 'text-amber-300' : 'text-[#98A0B3]'
                    }`}
                  >
                    {formatARS(unassignedBalance)}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Movements for this jar */}
      <section>
        <h2 className="text-base font-semibold text-[#F2F4F8] mb-3">
          Movimientos del frasco
        </h2>

        {items.length === 0 ? (
          <div className="rounded-2xl bg-[#12151E] border border-white/8 p-8 text-center">
            <p className="text-sm text-[#98A0B3]">
              Todavía no hay movimientos registrados en «{jar.name}».
            </p>
          </div>
        ) : (
          <div className="rounded-2xl bg-[#12151E] border border-white/8 divide-y divide-white/6 overflow-hidden">
            {items.map(({ transaction, delta, label, subtitle, direction }) => (
              <div key={`${transaction.id}_${direction}`} className="flex items-center gap-3 px-4 py-3.5">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    transaction.type === 'transfer'
                      ? 'bg-sky-500/12 text-sky-400'
                      : direction === 'in'
                      ? 'bg-emerald-500/12 text-emerald-400'
                      : 'bg-rose-500/12 text-rose-400'
                  }`}
                >
                  {transaction.type === 'transfer' ? (
                    <ArrowLeftRight className="w-4 h-4" />
                  ) : direction === 'in' ? (
                    <ArrowDownLeft className="w-4 h-4" />
                  ) : (
                    <ArrowUpRight className="w-4 h-4" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[#F2F4F8] truncate">{label}</p>
                  <p className="text-xs text-[#98A0B3] mt-0.5 truncate">{subtitle}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-sm font-semibold font-mono tabular-nums ${
                      isSubcategoryTransfer(transaction)
                        ? 'text-sky-300'
                        : direction === 'in'
                        ? 'text-emerald-400'
                        : 'text-rose-400'
                    }`}
                  >
                    {isSubcategoryTransfer(transaction)
                      ? formatARS(delta)
                      : formatARS(delta, { signed: true })}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteTransaction(transaction)}
                    aria-label="Eliminar movimiento"
                    title="Eliminar movimiento"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#687086] hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <SubcategoriesModal
        open={subModalOpen}
        onClose={() => setSubModalOpen(false)}
        jar={jar}
        onSave={onSaveSubcategories}
      />
    </div>
  );
}
