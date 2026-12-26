import { AlertTriangle, ArrowRight } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { Jar } from '../types';
import { formatARS, getTodayISO, parseAmountInput, roundCents } from '../utils/format';
import { getSubcategoryBalance } from '../utils/subcategories';
import { SheetModal } from './SheetModal';

export interface TransferPayload {
  mode: 'jar' | 'subcategory';
  fromJarId: string;
  toJarId: string;
  fromSubcategoryId?: string;
  toSubcategoryId?: string;
  amount: number;
  description: string;
  date: string;
}

interface TransferModalProps {
  open: boolean;
  onClose: () => void;
  jars: Jar[];
  defaultFromJarId?: string;
  defaultMode?: 'jar' | 'subcategory';
  onConfirm: (payload: TransferPayload) => void;
}

export function TransferModal({
  open,
  onClose,
  jars,
  defaultFromJarId,
  defaultMode = 'jar',
  onConfirm,
}: TransferModalProps) {
  const jarsWithMultiSubs = useMemo(
    () => jars.filter((j) => (j.subcategories?.length ?? 0) >= 2),
    [jars]
  );
  const canDoSubTransfer = jarsWithMultiSubs.length > 0;
  const canDoJarTransfer = jars.length >= 2;

  const [mode, setMode] = useState<'jar' | 'subcategory'>('jar');
  const [fromJarId, setFromJarId] = useState('');
  const [toJarId, setToJarId] = useState('');
  const [fromSubId, setFromSubId] = useState('');
  const [toSubId, setToSubId] = useState('');
  const [subJarId, setSubJarId] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [confirmedInsufficient, setConfirmedInsufficient] = useState(false);
  const [confirmedSubTransfer, setConfirmedSubTransfer] = useState(false);

  useEffect(() => {
    if (!open) return;

    const initialMode: 'jar' | 'subcategory' =
      defaultMode === 'subcategory' && canDoSubTransfer
        ? 'subcategory'
        : canDoJarTransfer
        ? 'jar'
        : 'subcategory';
    setMode(initialMode);

    // Jar-to-jar defaults
    const from = jars.find((j) => j.id === defaultFromJarId) ?? jars[0];
    const to = jars.find((j) => j.id !== from?.id);
    setFromJarId(from?.id ?? '');
    setToJarId(to?.id ?? '');

    // Intra-jar subcategory defaults
    const defaultSubJar =
      jarsWithMultiSubs.find((j) => j.id === defaultFromJarId) ?? jarsWithMultiSubs[0];
    setSubJarId(defaultSubJar?.id ?? '');

    if (initialMode === 'subcategory' && defaultSubJar?.subcategories) {
      setFromSubId(defaultSubJar.subcategories[0]?.id ?? '');
      setToSubId(defaultSubJar.subcategories[1]?.id ?? '');
    } else {
      setFromSubId(from?.subcategories?.[0]?.id ?? '');
      setToSubId(to?.subcategories?.[0]?.id ?? '');
    }

    setAmountStr('');
    setDescription('');
    setDate(getTodayISO());
    setConfirmedInsufficient(false);
    setConfirmedSubTransfer(false);
  }, [open, jars, jarsWithMultiSubs, defaultFromJarId, defaultMode, canDoSubTransfer, canDoJarTransfer]);

  const handleModeChange = (nextMode: 'jar' | 'subcategory') => {
    setMode(nextMode);
    setConfirmedInsufficient(false);
    setConfirmedSubTransfer(false);
    if (nextMode === 'subcategory') {
      const targetJar = jarsWithMultiSubs.find((j) => j.id === subJarId) ?? jarsWithMultiSubs[0];
      setSubJarId(targetJar?.id ?? '');
      setFromSubId(targetJar?.subcategories?.[0]?.id ?? '');
      setToSubId(targetJar?.subcategories?.[1]?.id ?? '');
    } else {
      const fJar = jars.find((j) => j.id === fromJarId) ?? jars[0];
      const tJar = jars.find((j) => j.id !== fJar?.id);
      setFromJarId(fJar?.id ?? '');
      setToJarId(tJar?.id ?? '');
      setFromSubId(fJar?.subcategories?.[0]?.id ?? '');
      setToSubId(tJar?.subcategories?.[0]?.id ?? '');
    }
  };

  const fromJar = useMemo(() => jars.find((j) => j.id === fromJarId), [jars, fromJarId]);
  const toJar = useMemo(() => jars.find((j) => j.id === toJarId), [jars, toJarId]);
  const subJar = useMemo(
    () => jarsWithMultiSubs.find((j) => j.id === subJarId),
    [jarsWithMultiSubs, subJarId]
  );

  const parsedAmount = useMemo(() => {
    const val = parseAmountInput(amountStr);
    return Number.isFinite(val) && val > 0 ? val : 0;
  }, [amountStr]);

  // Active source/destination subcategory lookups
  const activeFromSub = useMemo(() => {
    const list = mode === 'subcategory' ? subJar?.subcategories ?? [] : fromJar?.subcategories ?? [];
    return fromSubId ? list.find((s) => s.id === fromSubId) : undefined;
  }, [mode, subJar, fromJar, fromSubId]);

  const activeToSub = useMemo(() => {
    const list = mode === 'subcategory' ? subJar?.subcategories ?? [] : toJar?.subcategories ?? [];
    return toSubId ? list.find((s) => s.id === toSubId) : undefined;
  }, [mode, subJar, toJar, toSubId]);

  const sourceBalance =
    mode === 'subcategory'
      ? activeFromSub
        ? getSubcategoryBalance(activeFromSub)
        : 0
      : activeFromSub
      ? getSubcategoryBalance(activeFromSub)
      : fromJar?.balance ?? 0;

  const resultingSource = roundCents(sourceBalance - parsedAmount);
  const shortfall = parsedAmount > 0 && resultingSource < 0 ? roundCents(Math.abs(resultingSource)) : 0;

  useEffect(() => {
    setConfirmedInsufficient(false);
    setConfirmedSubTransfer(false);
  }, [parsedAmount, fromJarId, toJarId, subJarId, fromSubId, toSubId, mode]);

  const sameJar = mode === 'jar' && Boolean(fromJarId && toJarId && fromJarId === toJarId);
  const sameSub = mode === 'subcategory' && Boolean(fromSubId && toSubId && fromSubId === toSubId);

  const canSubmit =
    mode === 'subcategory'
      ? Boolean(
          subJar &&
            activeFromSub &&
            activeToSub &&
            !sameSub &&
            parsedAmount > 0 &&
            confirmedSubTransfer &&
            (shortfall === 0 || confirmedInsufficient)
        )
      : Boolean(
          fromJar &&
            toJar &&
            !sameJar &&
            parsedAmount > 0 &&
            (shortfall === 0 || confirmedInsufficient)
        );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    if (mode === 'subcategory' && subJar && activeFromSub && activeToSub) {
      onConfirm({
        mode: 'subcategory',
        fromJarId: subJar.id,
        toJarId: subJar.id,
        fromSubcategoryId: activeFromSub.id,
        toSubcategoryId: activeToSub.id,
        amount: parsedAmount,
        description:
          description.trim() || `Transferencia: ${activeFromSub.name} → ${activeToSub.name}`,
        date: date || getTodayISO(),
      });
      onClose();
      return;
    }

    if (fromJar && toJar) {
      onConfirm({
        mode: 'jar',
        fromJarId: fromJar.id,
        toJarId: toJar.id,
        fromSubcategoryId: fromSubId || undefined,
        toSubcategoryId: toSubId || undefined,
        amount: parsedAmount,
        description: description.trim() || `Transferencia a ${toJar.name}`,
        date: date || getTodayISO(),
      });
      onClose();
    }
  };

  return (
    <SheetModal
      open={open}
      onClose={onClose}
      title={mode === 'subcategory' ? 'Transferir entre subcategorías' : 'Transferir entre frascos'}
      subtitle={
        mode === 'subcategory'
          ? 'Mové dinero manualmente entre dos sobres del mismo frasco.'
          : 'Mové dinero sin alterar tu patrimonio total ni registrar un ingreso nuevo.'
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
            form="transfer-form"
            disabled={!canSubmit}
            className="flex-[1.5] min-h-[46px] px-4 rounded-xl text-sm font-semibold text-[#06120D] bg-emerald-500 hover:bg-emerald-400 disabled:bg-white/10 disabled:text-[#687086] disabled:cursor-not-allowed transition-colors"
          >
            Confirmar transferencia
          </button>
        </div>
      }
    >
      {!canDoJarTransfer && !canDoSubTransfer ? (
        <p className="py-6 text-sm text-center text-[#98A0B3]">
          Necesitás al menos dos frascos (o dos subcategorías en un frasco) para transferir.
        </p>
      ) : (
        <form id="transfer-form" onSubmit={handleSubmit} className="space-y-4">
          {canDoJarTransfer && canDoSubTransfer && (
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0D1018] border border-white/8">
              <button
                type="button"
                onClick={() => handleModeChange('jar')}
                className={`min-h-[38px] px-2 rounded-lg text-xs font-medium transition-colors ${
                  mode === 'jar'
                    ? 'bg-emerald-500 text-[#06120D] font-semibold'
                    : 'text-[#98A0B3] hover:text-[#F2F4F8]'
                }`}
              >
                Entre frascos
              </button>
              <button
                type="button"
                onClick={() => handleModeChange('subcategory')}
                className={`min-h-[38px] px-2 rounded-lg text-xs font-medium transition-colors ${
                  mode === 'subcategory'
                    ? 'bg-indigo-500 text-white font-semibold'
                    : 'text-[#98A0B3] hover:text-[#F2F4F8]'
                }`}
              >
                Entre subcategorías
              </button>
            </div>
          )}

          {mode === 'subcategory' ? (
            <>
              <div>
                <label htmlFor="tx-parent-jar" className="block text-xs font-medium text-[#98A0B3] mb-1.5">
                  Frasco
                </label>
                <select
                  id="tx-parent-jar"
                  value={subJarId}
                  onChange={(e) => {
                    const nextJar = jarsWithMultiSubs.find((j) => j.id === e.target.value);
                    setSubJarId(e.target.value);
                    setFromSubId(nextJar?.subcategories?.[0]?.id ?? '');
                    setToSubId(nextJar?.subcategories?.[1]?.id ?? '');
                  }}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#0D1018] border border-white/10 text-sm text-[#F2F4F8] focus:outline-none focus:border-indigo-400"
                >
                  {jarsWithMultiSubs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.name} ({formatARS(j.balance, { showDecimals: false })})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-end gap-2.5">
                <div>
                  <label htmlFor="tx-from-sub" className="block text-xs font-medium text-[#98A0B3] mb-1.5">
                    Desde subcategoría
                  </label>
                  <select
                    id="tx-from-sub"
                    value={fromSubId}
                    onChange={(e) => setFromSubId(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#0D1018] border border-white/10 text-sm text-[#F2F4F8] focus:outline-none focus:border-indigo-400"
                  >
                    {(subJar?.subcategories ?? []).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({formatARS(getSubcategoryBalance(s), { showDecimals: false })})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="hidden sm:flex items-center justify-center h-[44px] text-[#687086]">
                  <ArrowRight className="w-4 h-4" />
                </div>
                <div>
                  <label htmlFor="tx-to-sub" className="block text-xs font-medium text-[#98A0B3] mb-1.5">
                    Hacia subcategoría
                  </label>
                  <select
                    id="tx-to-sub"
                    value={toSubId}
                    onChange={(e) => setToSubId(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#0D1018] border border-white/10 text-sm text-[#F2F4F8] focus:outline-none focus:border-indigo-400"
                  >
                    {(subJar?.subcategories ?? []).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({formatARS(getSubcategoryBalance(s), { showDecimals: false })})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {sameSub && (
                <p className="text-xs text-rose-400">Elegí dos subcategorías distintas para transferir.</p>
              )}
            </>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-end gap-2.5">
                <div>
                  <label htmlFor="tx-from" className="block text-xs font-medium text-[#98A0B3] mb-1.5">
                    Desde
                  </label>
                  <select
                    id="tx-from"
                    value={fromJarId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setFromJarId(nextId);
                      const nextJar = jars.find((j) => j.id === nextId);
                      setFromSubId(nextJar?.subcategories?.[0]?.id ?? '');
                    }}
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
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setToJarId(nextId);
                      const nextJar = jars.find((j) => j.id === nextId);
                      setToSubId(nextJar?.subcategories?.[0]?.id ?? '');
                    }}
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

              {((fromJar?.subcategories?.length ?? 0) > 0 || (toJar?.subcategories?.length ?? 0) > 0) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(fromJar?.subcategories?.length ?? 0) > 0 && (
                    <div>
                      <label htmlFor="tx-jar-from-sub" className="block text-[11px] text-[#98A0B3] mb-1">
                        Subcategoría origen
                      </label>
                      <select
                        id="tx-jar-from-sub"
                        value={fromSubId}
                        onChange={(e) => setFromSubId(e.target.value)}
                        className="w-full min-h-[40px] px-3 rounded-xl bg-[#0D1018] border border-white/10 text-xs text-[#F2F4F8] focus:outline-none focus:border-emerald-500"
                      >
                        <option value="">Saldo sin asignar</option>
                        {(fromJar?.subcategories ?? []).map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({formatARS(getSubcategoryBalance(s), { showDecimals: false })})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  {(toJar?.subcategories?.length ?? 0) > 0 && (
                    <div>
                      <label htmlFor="tx-jar-to-sub" className="block text-[11px] text-[#98A0B3] mb-1">
                        Subcategoría destino
                      </label>
                      <select
                        id="tx-jar-to-sub"
                        value={toSubId}
                        onChange={(e) => setToSubId(e.target.value)}
                        className="w-full min-h-[40px] px-3 rounded-xl bg-[#0D1018] border border-white/10 text-xs text-[#F2F4F8] focus:outline-none focus:border-emerald-500"
                      >
                        <option value="">Saldo sin asignar</option>
                        {(toJar?.subcategories ?? []).map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({formatARS(getSubcategoryBalance(s), { showDecimals: false })})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}

              {sameJar && (
                <p className="text-xs text-rose-400">Elegí dos frascos distintos para transferir.</p>
              )}
            </>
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
            {sourceBalance > 0 && (
              <button
                type="button"
                onClick={() => setAmountStr(String(sourceBalance).replace('.', ','))}
                className="mt-1.5 text-xs text-emerald-400 hover:text-emerald-300 tabular-nums"
              >
                Usar saldo disponible ({formatARS(sourceBalance)})
              </button>
            )}
          </div>

          {/* Before/After confirmation preview for intra-jar subcategory transfers */}
          {mode === 'subcategory' && activeFromSub && activeToSub && !sameSub && parsedAmount > 0 && (
            <div className="rounded-xl border border-indigo-400/25 bg-indigo-500/[0.07] p-3.5 space-y-2.5">
              <p className="text-[11px] font-semibold text-indigo-200">
                Solo se modificarán estas dos subcategorías:
              </p>
              <div className="space-y-1.5 text-xs tabular-nums">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#C5CBD9] truncate">{activeFromSub.name}</span>
                  <span className="font-mono shrink-0">
                    <span className="text-[#7C849B]">{formatARS(getSubcategoryBalance(activeFromSub))}</span>
                    <span className="mx-1.5 text-[#5B637A]">→</span>
                    <span className={resultingSource < 0 ? 'text-rose-400' : 'text-[#F2F4F8]'}>
                      {formatARS(resultingSource)}
                    </span>
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#C5CBD9] truncate">{activeToSub.name}</span>
                  <span className="font-mono shrink-0">
                    <span className="text-[#7C849B]">{formatARS(getSubcategoryBalance(activeToSub))}</span>
                    <span className="mx-1.5 text-[#5B637A]">→</span>
                    <span className="text-emerald-400">
                      {formatARS(roundCents(getSubcategoryBalance(activeToSub) + parsedAmount))}
                    </span>
                  </span>
                </div>
              </div>
              <label className="flex items-center gap-2.5 pt-2 border-t border-indigo-400/20 text-xs text-[#E3E7F2] cursor-pointer select-none min-h-[34px]">
                <input
                  type="checkbox"
                  checked={confirmedSubTransfer}
                  onChange={(e) => setConfirmedSubTransfer(e.target.checked)}
                  className="w-4 h-4 rounded accent-indigo-500"
                />
                <span>
                  Confirmo transferir {formatARS(parsedAmount)} de «{activeFromSub.name}» hacia «{activeToSub.name}»
                </span>
              </label>
            </div>
          )}

          {shortfall > 0 && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 space-y-2">
              <div className="flex items-start gap-2.5 text-xs text-amber-200 leading-relaxed">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <p>
                  {activeFromSub ? (
                    <>
                      Saldo insuficiente en «{activeFromSub.name}». Te faltan{' '}
                      <strong className="font-mono text-amber-300">{formatARS(shortfall)}</strong> (quedará en{' '}
                      <strong className="font-mono text-amber-300">{formatARS(resultingSource)}</strong>). No se descontará de otras subcategorías.
                    </>
                  ) : (
                    <>
                      Saldo insuficiente en «{fromJar?.name}». Te faltan{' '}
                      <strong className="font-mono text-amber-300">{formatARS(shortfall)}</strong> (quedará en{' '}
                      <strong className="font-mono text-amber-300">{formatARS(resultingSource)}</strong>).
                    </>
                  )}
                </p>
              </div>
              <label className="flex items-center gap-2.5 pt-1.5 border-t border-amber-500/20 text-xs text-amber-100 cursor-pointer select-none min-h-[34px]">
                <input
                  type="checkbox"
                  checked={confirmedInsufficient}
                  onChange={(e) => setConfirmedInsufficient(e.target.checked)}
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
