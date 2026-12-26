import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  ChevronDown,
  Pencil,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Jar, Transaction } from '../types';
import { formatARS, formatPercent, roundCents, roundPct } from '../utils/format';
import { AddJarVisual, JarVisual } from '../components/JarVisual';

interface HomeScreenProps {
  username?: string;
  jars: Jar[];
  transactions: Transaction[];
  onAddIncome: () => void;
  onAddInitialMoney: () => void;
  onAddExpense: () => void;
  onTransfer: () => void;
  onQuickAdd: () => void;
  onCreateJar: () => void;
  onEditJar: (jar: Jar) => void;
  onDeleteJar: (jar: Jar) => void;
  onOpenJar: (jar: Jar) => void;
  onGoToDistribution: () => void;
}

const MONTH_NAMES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

function getMonthLabel(yearMonth: string): string {
  const [, m] = yearMonth.split('-');
  const idx = Number(m) - 1;
  return MONTH_NAMES[idx] ?? yearMonth;
}

export function HomeScreen({
  username,
  jars,
  transactions,
  onAddIncome,
  onAddInitialMoney,
  onAddExpense,
  onTransfer,
  onQuickAdd,
  onCreateJar,
  onEditJar,
  onDeleteJar,
  onOpenJar,
  onGoToDistribution,
}: HomeScreenProps) {
  const now = new Date();
  const currentYearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const [selectedPeriod, setSelectedPeriod] = useState<string>('all');

  // Available months derived from real transactions + current month
  const availableMonths = useMemo(() => {
    const set = new Set<string>([currentYearMonth]);
    for (const tx of transactions) {
      if (tx.date.length >= 7) set.add(tx.date.slice(0, 7));
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [transactions, currentYearMonth]);

  // Period-filtered summary metrics
  const { periodIncome, periodExpense } = useMemo(() => {
    let inc = 0;
    let exp = 0;
    for (const tx of transactions) {
      if (selectedPeriod !== 'all' && tx.date.slice(0, 7) !== selectedPeriod) continue;
      if (tx.type === 'income') inc += tx.amount;
      if (tx.type === 'expense') exp += tx.amount;
    }
    return { periodIncome: roundCents(inc), periodExpense: roundCents(exp) };
  }, [transactions, selectedPeriod]);

  const totalBalance = useMemo(
    () => roundCents(jars.reduce((acc, jar) => acc + jar.balance, 0)),
    [jars]
  );

  const maxPositiveBalance = useMemo(
    () => Math.max(0, ...jars.map((j) => j.balance)),
    [jars]
  );

  const totalPercentage = useMemo(
    () => roundPct(jars.reduce((acc, jar) => acc + jar.percentage, 0)),
    [jars]
  );

  const isPctComplete = jars.length === 0 || Math.abs(totalPercentage - 100) < 0.01;
  const pctRingClamped = Math.max(0, Math.min(100, totalPercentage));

  // Ring geometry for SVG segmented donut
  const ringSize = 60;
  const strokeWidth = 6.5;
  const radius = (ringSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progressOffset = circumference - (pctRingClamped / 100) * circumference;

  const sortedByPct = useMemo(
    () => [...jars].filter((j) => j.percentage > 0),
    [jars]
  );

  return (
    <div className="space-y-5 relative">
      {/* Header Row matching mockup: greeting + "Mis Frascos" + Period selector */}
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          {username && (
            <p className="text-xs sm:text-sm font-medium text-[#98A0B3] truncate mb-0.5">
              Hola, {username}
            </p>
          )}
          <h1 className="text-2xl sm:text-[28px] font-bold text-[#F2F4F8] tracking-tight">
            Mis Frascos
          </h1>
        </div>

        <div className="relative shrink-0">
          <select
            aria-label="Filtrar resumen por mes"
            value={selectedPeriod}
            onChange={(e) => setSelectedPeriod(e.target.value)}
            className="appearance-none min-h-[38px] pl-3.5 pr-8 rounded-full bg-[#161A26] border border-white/10 text-xs font-medium text-[#E2E6F0] hover:border-white/20 focus:outline-none focus:border-indigo-400 cursor-pointer transition-colors"
          >
            <option value="all">Total</option>
            {availableMonths.map((ym) => (
              <option key={ym} value={ym}>
                {getMonthLabel(ym)}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-[#98A0B3] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </div>

      {/* Hero Balance Card matching attached mockup */}
      <section className="hero-balance-card rounded-2xl border border-indigo-400/20 p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
              <p
                className={`text-3xl sm:text-4xl font-bold tracking-tight tabular-nums font-mono ${
                  totalBalance < 0 ? 'text-rose-400' : 'text-[#F2F4F8]'
                }`}
              >
                {formatARS(totalBalance)}
              </p>
              <span className="text-sm font-medium text-[#98A0B3]">Saldo Total</span>
            </div>

            <p className="mt-1 text-xs text-[#98A0B3] tabular-nums">
              {selectedPeriod === 'all' ? 'Resumen total' : `Mes: ${getMonthLabel(selectedPeriod)}`}
              <span aria-hidden="true" className="mx-1.5 text-[#4B5368]">
                ·
              </span>
              <span className="text-emerald-400">+{formatARS(periodIncome, { showDecimals: false })}</span>
              <span aria-hidden="true" className="mx-1.5 text-[#4B5368]">
                /
              </span>
              <span className="text-rose-300">-{formatARS(periodExpense, { showDecimals: false })}</span>
            </p>
          </div>

          {/* Glowing Circular Distribution Ring */}
          <div className="relative shrink-0" style={{ width: ringSize, height: ringSize }} aria-hidden="true">
            <svg width={ringSize} height={ringSize} className="-rotate-90 overflow-visible">
              <defs>
                <linearGradient id="ringGlowGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor={isPctComplete ? '#E2E8F0' : '#F59E0B'} />
                  <stop offset="100%" stopColor={isPctComplete ? '#7C6DF0' : '#F97316'} />
                </linearGradient>
              </defs>
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.1)"
                strokeWidth={strokeWidth}
              />
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={radius}
                fill="none"
                stroke="url(#ringGlowGrad)"
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={progressOffset}
                className="transition-all duration-300"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-[11px] font-semibold font-mono tabular-nums text-[#E2E6F0]">
                {Math.round(totalPercentage)}%
              </span>
            </div>
          </div>
        </div>

        {/* Segmented horizontal distribution bar */}
        <div className="mt-4 h-2 w-full rounded-full bg-white/[0.08] overflow-hidden flex gap-[2px]">
          {sortedByPct.map((jar) => (
            <div
              key={jar.id}
              title={`${jar.name}: ${formatPercent(jar.percentage)}`}
              className="h-full first:rounded-l-full last:rounded-r-full transition-all duration-300"
              style={{
                width: `${Math.min(100, jar.percentage)}%`,
                backgroundColor: jar.color,
                opacity: 0.85,
              }}
            />
          ))}
        </div>

        {/* Bottom quiet metadata line */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#98A0B3] tabular-nums">
          <span>
            {formatPercent(totalPercentage)} Distribuido
            <span aria-hidden="true" className="mx-1.5 text-[#4B5368]">
              ·
            </span>
            {jars.length} {jars.length === 1 ? 'frasco activo' : 'frascos activos'}
          </span>

          {!isPctComplete && (
            <button
              type="button"
              onClick={onGoToDistribution}
              className="inline-flex items-center gap-1 text-amber-300 hover:text-amber-200 font-medium transition-colors"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Ajustar al 100%</span>
            </button>
          )}
        </div>
      </section>

      {/* Compact direct action buttons row adapted to all app functions */}
      <section className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={onAddIncome}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-[#05140E] text-xs sm:text-sm font-semibold transition-all whitespace-nowrap"
        >
          <ArrowDownLeft className="w-4 h-4 shrink-0" strokeWidth={2.4} />
          <span>Añadir ingreso</span>
        </button>

        <button
          type="button"
          onClick={onAddExpense}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#161A26] hover:bg-[#1E2333] border border-white/10 text-[#F2F4F8] text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
        >
          <ArrowUpRight className="w-4 h-4 shrink-0 text-rose-400" />
          <span>Registrar gasto</span>
        </button>

        <button
          type="button"
          onClick={onAddInitialMoney}
          className="col-span-2 sm:col-span-1 min-h-[42px] sm:min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-teal-500/12 hover:bg-teal-500/20 border border-teal-400/25 text-teal-300 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
        >
          <Wallet className="w-4 h-4 shrink-0" />
          <span>Añadir dinero actual</span>
        </button>

        {jars.length >= 2 && (
          <button
            type="button"
            onClick={onTransfer}
            title="Transferir entre frascos"
            className="hidden sm:inline-flex min-h-[44px] items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#161A26] hover:bg-[#1E2333] border border-white/10 text-[#C7CDD9] hover:text-[#F2F4F8] text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
          >
            <ArrowLeftRight className="w-4 h-4 shrink-0" />
            <span>Transferir</span>
          </button>
        )}
      </section>

      {/* Section: "Método de Frascos" + 2-column mobile glowing grid */}
      <section>
        <div className="flex items-center justify-between gap-3 mb-3.5">
          <h2 className="text-base sm:text-lg font-semibold text-[#F2F4F8] tracking-tight">
            Método de Frascos
          </h2>
          <button
            type="button"
            onClick={onGoToDistribution}
            className="text-xs font-medium text-indigo-300 hover:text-indigo-200 transition-colors whitespace-nowrap"
          >
            Distribución
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-3.5">
          {jars.map((jar) => {
            const fillRatio =
              jar.balance > 0 && maxPositiveBalance > 0 ? jar.balance / maxPositiveBalance : 0;

            return (
              <article
                key={jar.id}
                className="group relative rounded-2xl bg-[#12151E] border border-white/[0.08] hover:border-white/20 transition-colors overflow-hidden"
                style={{
                  backgroundImage: `radial-gradient(90% 70% at 50% 28%, ${jar.color}14 0%, rgba(18,21,30,0) 75%)`,
                }}
              >
                {/* Quick edit/delete actions in top-right */}
                <div className="absolute top-1.5 right-1.5 flex items-center gap-0.5 z-10 opacity-75 sm:opacity-60 sm:group-hover:opacity-100 transition-opacity">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEditJar(jar);
                    }}
                    aria-label={`Editar ${jar.name}`}
                    title="Editar frasco"
                    className="w-8 h-8 flex items-center justify-center rounded-lg text-[#98A0B3] hover:text-[#F2F4F8] hover:bg-white/10 transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteJar(jar);
                    }}
                    aria-label={`Eliminar ${jar.name}`}
                    title="Eliminar frasco"
                    className="w-8 h-8 flex items-center justify-center rounded-lg text-[#98A0B3] hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Clickable Jar Card Body */}
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenJar(jar)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenJar(jar);
                    }
                  }}
                  className="p-3.5 sm:p-4 pt-5 flex flex-col justify-between min-h-[188px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-400"
                >
                  {/* Centered Glowing Mason Jar */}
                  <div className="flex justify-center pt-1 pb-3">
                    <JarVisual
                      color={jar.color}
                      icon={jar.icon}
                      fillRatio={fillRatio}
                      size="md"
                      isNegative={jar.balance < 0}
                    />
                  </div>

                  {/* Bottom balance + % chip + jar name */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-1.5">
                      <p
                        className={`text-[15px] sm:text-lg font-bold font-mono tabular-nums truncate ${
                          jar.balance < 0 ? 'text-rose-400' : 'text-[#F2F4F8]'
                        }`}
                      >
                        {formatARS(jar.balance, { showDecimals: Math.abs(jar.balance) % 1 !== 0 })}
                      </p>
                      <span
                        className="px-2 py-0.5 rounded-full text-[11px] font-semibold font-mono tabular-nums shrink-0"
                        style={{
                          backgroundColor: `${jar.color}24`,
                          color: jar.color,
                        }}
                      >
                        {formatPercent(jar.percentage)}
                      </span>
                    </div>

                    <p className="text-[11px] sm:text-xs font-medium text-[#A6AEBF] truncate">
                      {jar.name}
                    </p>
                  </div>
                </div>
              </article>
            );
          })}

          {/* Dashed Create New Jar Card matching 2-col grid */}
          <button
            type="button"
            onClick={onCreateJar}
            className="min-h-[188px] rounded-2xl border border-dashed border-indigo-400/45 hover:border-indigo-300/75 bg-indigo-500/[0.04] hover:bg-indigo-500/[0.09] p-4 flex flex-col items-center justify-center gap-2 text-center transition-colors focus-visible:outline-2 focus-visible:outline-indigo-400"
          >
            <AddJarVisual />
            <span className="text-sm font-semibold text-indigo-200">Nuevo frasco</span>
            <span className="text-[11px] text-[#8E96AB] leading-tight">Personalizar icono y color</span>
          </button>
        </div>
      </section>

      {/* Floating bottom-right "+ Añadir movimiento" CTA matching mockup */}
      <button
        type="button"
        onClick={onQuickAdd}
        className="lg:hidden fixed bottom-[82px] right-4 z-20 flex items-center gap-2.5 pl-3.5 pr-4 py-2.5 rounded-2xl bg-[#6C5CE7] hover:bg-[#7A6BF0] active:scale-[0.97] text-white shadow-xl shadow-indigo-950/70 transition-all"
      >
        <Plus className="w-5 h-5 shrink-0" strokeWidth={2.5} />
        <div className="text-left leading-tight">
          <p className="text-xs font-bold whitespace-nowrap">Añadir movimiento</p>
          <p className="text-[10px] text-indigo-100/90 whitespace-nowrap">Repartir ingreso</p>
        </div>
      </button>
    </div>
  );
}
