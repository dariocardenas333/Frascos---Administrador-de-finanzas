import { AlertTriangle, ArrowRight } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { Jar } from '../types';
import { formatARS, getTodayISO, parseAmountInput, roundCents } from '../utils/format';
import { SheetModal } from './SheetModal';

interface TransferModalProps {
  open: boolean;
  onClose: () => void;
  jars: Jar[];
  defaultFromJarId?: string;
  onConfirm: (payload: {
    fromJarId: string;
    toJarId: string;
    amount: number;
    description: string;
    date: string;
  }) => void;
}

export function TransferModal({ open, onClose, jars, defaultFromJarId, onConfirm }: TransferModalProps) {
  const [fromJarId, setFromJarId] = useState('');
  const [toJarId, setToJarId] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [confirmedNegative, setConfirmedNegative] = useState(false);

  useEffect(() => {
    if (!open) return;
    const from = jars.find((j) => j.id === defaultFromJarId) ?? jars[0];
    const to = jars.find((j) => j.id !== from?.id);
    setFromJarId(from?.id ?? '');
    setToJarId(to?.id ?? '');
    setAmountStr('');
    setDescription('');
    setDate(getTodayISO());
    setConfirmedNegative(false);
  }, [open, jars, defaultFromJarId]);

  const fromJar = useMemo(() => jars.find((j) => j.id === fromJarId), [jars, fromJarId]);
  const toJar = useMemo(() => jars.find((j) => j.id === toJarId), [jars, toJarId]);
  const parsedAmount = useMemo(() => {
    const val = parseAmountInput(amountStr);
    return Number.isFinite(val) && val > 0 ? val : 0;
  }, [amountStr]);

  const resultingFrom = fromJar ? roundCents(fromJar.balance - parsedAmount) : 0;
  const willGoNegative = Boolean(fromJar && parsedAmount > 0 && resultingFrom < 0);

  useEffect(() => {
    setConfirmedNegative(false);
  }, [parsedAmount, fromJarId]);

  const sameJar = Boolean(fromJarId && toJarId && fromJarId === toJarId);
  const canSubmit = Boolean(
    fromJar && toJar && !sameJar && parsedAmount > 0 && (!willGoNegative || confirmedNegative)
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || !fromJar || !toJar) return;
    onConfirm({
      fromJarId: fromJar.id,
      toJarId: toJar.id,
      amount: parsedAmount,
      description: description.trim() || `Transferencia a ${toJar.name}`,
      date: date || getTodayISO(),
    });
    onClose();
  };

  return (
    <SheetModal
      open={open}
      onClose={onClose}
      title="Transferir entre frascos"
      subtitle="Mové dinero sin alterar tu patrimonio total ni registrar un ingreso nuevo."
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
            form="transfer-form"
            disabled={!canSubmit}
            className="flex-[1.5] min-h-[46px] px-4 rounded-xl text-sm font-semibold text-[#06120D] bg-emerald-500 hover:bg-emerald-400 disabled:bg-white/10 disabled:text-[#687086] disabled:cursor-not-allowed transition-colors"
          >
            Confirmar transferencia
          </button>
        </div>
      }
    >
      {jars.length < 2 ? (
        <p className="py-6 text-sm text-center text-[#98A0B3]">
          Necesitás al menos dos frascos para realizar una transferencia.
        </p>
      ) : (
        <form id="transfer-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-end gap-2.5">
            <div>
              <label htmlFor="tx-from" className="block text-xs font-medium text-[#98A0B3] mb-1.5">
                Desde
              </label>
              <select
                id="tx-from"
                value={fromJarId}
                onChange={(e) => setFromJarId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#0D1018] border border-white/10 text-sm text-[#F2F4F8] focus:outline-none focus:border-emerald-500"
              >
                {jars.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.name} ({formatARS(j.balance, { showDecimals: false })})
                  </option>
                ))}
              </select>
            </div>
            <div className="hidden sm:flex items-center justify-center h-[44px] text-[#687086]">
              <ArrowRight className="w-4 h-4" />
            </div>
            <div>
              <label htmlFor="tx-to" className="block text-xs font-medium text-[#98A0B3] mb-1.5">
                Hacia
              </label>
              <select
                id="tx-to"
                value={toJarId}
                onChange={(e) => setToJarId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#0D1018] border border-white/10 text-sm text-[#F2F4F8] focus:outline-none focus:border-emerald-500"
              >
                {jars.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.name} ({formatARS(j.balance, { showDecimals: false })})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {sameJar && (
            <p className="text-xs text-rose-400">Elegí dos frascos distintos para transferir.</p>
          )}

          <div>
            <label htmlFor="tx-amount" className="block text-xs font-medium text-[#98A0B3] mb-1.5">
              Importe a transferir
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-lg font-medium text-emerald-400">$</span>
              <input
                id="tx-amount"
                type="text"
                inputMode="decimal"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value.replace(/[^\d.,]/g, ''))}
                placeholder="500,00"
                className="w-full min-h-[54px] pl-9 pr-4 rounded-xl bg-[#0D1018] border border-white/12 text-2xl font-semibold text-[#F2F4F8] placeholder:text-[#4B5368] font-mono tabular-nums focus:outline-none focus:border-emerald-500"
              />
            </div>
            {fromJar && fromJar.balance > 0 && (
              <button
                type="button"
                onClick={() => setAmountStr(String(fromJar.balance).replace('.', ','))}
                className="mt-1.5 text-xs text-emerald-400 hover:text-emerald-300 tabular-nums"
              >
                Usar saldo disponible ({formatARS(fromJar.balance)})
              </button>
            )}
          </div>

          {willGoNegative && fromJar && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 space-y-2">
              <div className="flex items-start gap-2.5 text-xs text-amber-200 leading-relaxed">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <p>
                  El frasco «{fromJar.name}» quedará con saldo negativo:{' '}
                  <strong className="font-mono text-amber-300">{formatARS(resultingFrom)}</strong>.
                </p>
              </div>
              <label className="flex items-center gap-2.5 pt-1.5 border-t border-amber-500/20 text-xs text-amber-100 cursor-pointer select-none min-h-[34px]">
                <input
                  type="checkbox"
                  checked={confirmedNegative}
                  onChange={(e) => setConfirmedNegative(e.target.checked)}
                  className="w-4 h-4 rounded accent-amber-500"
                />
                <span>Confirmo que deseo transferir igualmente</span>
              </label>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="tx-date" className="block text-xs font-medium text-[#98A0B3] mb-1.5">
                Fecha
              </label>
              <input
                id="tx-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#0D1018] border border-white/10 text-sm text-[#F2F4F8] focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label htmlFor="tx-desc" className="block text-xs font-medium text-[#98A0B3] mb-1.5">
                Nota (opcional)
              </label>
              <input
                id="tx-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ej.: Reajuste mensual"
                maxLength={80}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#0D1018] border border-white/10 text-sm text-[#F2F4F8] placeholder:text-[#5F6A64] focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        </form>
      )}
    </SheetModal>
  );
}
