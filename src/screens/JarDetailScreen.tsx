import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Pencil,
  Trash2,
} from 'lucide-react';
import { useMemo } from 'react';
import { JarVisual } from '../components/JarVisual';
import type { Jar, Transaction } from '../types';
import { formatARS, formatDateES, formatPercent, roundCents } from '../utils/format';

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
  onDeleteTransaction: (tx: Transaction) => void;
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
  onDeleteTransaction,
}: JarDetailScreenProps) {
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
        list.push({
          transaction: tx,
          delta: -tx.amount,
          label: tx.description || 'Gasto',
          subtitle: `${formatDateES(tx.date)}${tx.category ? ` · ${tx.category}` : ''}`,
          direction: 'out',
        });
      } else if (tx.type === 'transfer') {
        if (tx.fromJarId === jar.id) {
          transferNet -= tx.amount;
          list.push({
            transaction: tx,
            delta: -tx.amount,
            label: tx.description || `Transferencia a ${tx.toJarName ?? 'otro frasco'}`,
            subtitle: `${formatDateES(tx.date)} · Enviado a ${tx.toJarName ?? 'otro frasco'}`,
            direction: 'out',
          });
        } else if (tx.toJarId === jar.id) {
          transferNet += tx.amount;
          list.push({
            transaction: tx,
            delta: tx.amount,
            label: tx.description || `Transferencia desde ${tx.fromJarName ?? 'otro frasco'}`,
            subtitle: `${formatDateES(tx.date)} · Recibido de ${tx.fromJarName ?? 'otro frasco'}`,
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
                      direction === 'in' ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {formatARS(delta, { signed: true })}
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
    </div>
  );
}
