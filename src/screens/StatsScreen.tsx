import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Jar, Transaction } from '../types';
import { formatARS, formatDateES, formatMonthYearES, formatPercent, roundCents } from '../utils/format';

interface StatsScreenProps {
  jars: Jar[];
  transactions: Transaction[];
}

type RangePeriod = '30d' | '90d' | 'all';

export function StatsScreen({ jars, transactions }: StatsScreenProps) {
  const [period, setPeriod] = useState<RangePeriod>('all');

  const { totalIncome, totalExpenses, totalBalance, retentionRate } = useMemo(() => {
    let inc = 0;
    let exp = 0;
    for (const tx of transactions) {
      if (tx.type === 'income') inc += tx.amount;
      if (tx.type === 'expense') exp += tx.amount;
    }
    const bal = jars.reduce((acc, j) => acc + j.balance, 0);
    const rate = inc > 0 ? Math.max(0, Math.min(100, ((inc - exp) / inc) * 100)) : 0;
    return {
      totalIncome: roundCents(inc),
      totalExpenses: roundCents(exp),
      totalBalance: roundCents(bal),
      retentionRate: rate,
    };
  }, [jars, transactions]);

  // Jar distribution donut data (positive balances only for pie geometry)
  const pieData = useMemo(() => {
    const positive = jars.filter((j) => j.balance > 0);
    const sumPositive = positive.reduce((acc, j) => acc + j.balance, 0);
    return positive
      .map((j) => ({
        id: j.id,
        name: j.name,
        value: roundCents(j.balance),
        color: j.color,
        share: sumPositive > 0 ? (j.balance / sumPositive) * 100 : 0,
      }))
      .sort((a, b) => b.value - a.value);
  }, [jars]);

  // Cumulative wealth evolution derived from real transaction history
  const evolutionData = useMemo(() => {
    const nonTransfers = [...transactions]
      .filter((t) => t.type === 'income' || t.type === 'initial' || t.type === 'expense')
      .sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return a.createdAt - b.createdAt;
      });

    if (nonTransfers.length === 0) return [];

    // Aggregate daily net change
    const byDate = new Map<string, number>();
    for (const tx of nonTransfers) {
      const delta = tx.type === 'expense' ? -tx.amount : tx.amount;
      byDate.set(tx.date, roundCents((byDate.get(tx.date) ?? 0) + delta));
    }

    const sortedDates = Array.from(byDate.keys()).sort();
    let running = 0;
    const allPoints = sortedDates.map((date) => {
      running = roundCents(running + (byDate.get(date) ?? 0));
      return {
        date,
        label: formatDateES(date),
        balance: running,
      };
    });

    if (period === 'all') return allPoints;

    const days = period === '30d' ? 30 : 90;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    const cutoffISO = `${cutoff.getFullYear()}-${String(cutoff.getMonth() + 1).padStart(2, '0')}-${String(
      cutoff.getDate()
    ).padStart(2, '0')}`;

    const filtered = allPoints.filter((p) => p.date >= cutoffISO);
    return filtered.length > 0 ? filtered : allPoints.slice(-1);
  }, [transactions, period]);

  // Monthly income vs expense bars
  const monthlyData = useMemo(() => {
    const map = new Map<string, { month: string; income: number; expense: number }>();
    for (const tx of transactions) {
      if (tx.type !== 'income' && tx.type !== 'expense') continue;
      const ym = tx.date.slice(0, 7);
      const entry = map.get(ym) ?? { month: ym, income: 0, expense: 0 };
      if (tx.type === 'income') entry.income = roundCents(entry.income + tx.amount);
      if (tx.type === 'expense') entry.expense = roundCents(entry.expense + tx.amount);
      map.set(ym, entry);
    }
    return Array.from(map.values())
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-6)
      .map((item) => ({
        ...item,
        label: formatMonthYearES(item.month),
      }));
  }, [transactions]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#F2F4F8] tracking-tight">Estadísticas</h1>
        <p className="text-xs text-[#98A0B3] mt-0.5">
          Resumen claro de tu dinero acumulado, ingresos y gastos.
        </p>
      </div>

      {/* KPI row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4">
          <p className="text-xs text-[#98A0B3]">Total ingresos</p>
          <p className="mt-1.5 text-lg sm:text-xl font-bold font-mono tabular-nums text-emerald-400 truncate">
            {formatARS(totalIncome)}
          </p>
        </div>
        <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4">
          <p className="text-xs text-[#98A0B3]">Total gastos</p>
          <p className="mt-1.5 text-lg sm:text-xl font-bold font-mono tabular-nums text-rose-400 truncate">
            {formatARS(totalExpenses)}
          </p>
        </div>
        <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4">
          <p className="text-xs text-[#98A0B3]">Dinero acumulado</p>
          <p
            className={`mt-1.5 text-lg sm:text-xl font-bold font-mono tabular-nums truncate ${
              totalBalance < 0 ? 'text-rose-400' : 'text-[#F2F4F8]'
            }`}
          >
            {formatARS(totalBalance)}
          </p>
        </div>
        <div className="rounded-2xl bg-[#12151E] border border-white/8 p-4">
          <p className="text-xs text-[#98A0B3]">Tasa de retención</p>
          <p className="mt-1.5 text-lg sm:text-xl font-bold font-mono tabular-nums text-[#F2F4F8] truncate">
            {totalIncome > 0 ? formatPercent(retentionRate) : '0%'}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Distribution donut */}
        <section className="rounded-2xl bg-[#12151E] border border-white/8 p-5">
          <h2 className="text-sm font-semibold text-[#F2F4F8]">Distribución actual</h2>
          <p className="text-xs text-[#98A0B3] mt-0.5 mb-4">
            Proporción real acumulada en cada frasco.
          </p>

          {pieData.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-center">
              <p className="text-xs text-[#7C849B] max-w-[220px]">
                Registrá un ingreso para visualizar cómo se distribuye tu dinero entre frascos.
              </p>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="w-full sm:w-48 h-48 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {pieData.map((entry) => (
                        <Cell key={entry.id} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#171B2A',
                        border: '1px solid rgba(255,255,255,0.12)',
                        borderRadius: '12px',
                        color: '#F2F4F8',
                        fontSize: '12px',
                      }}
                      itemStyle={{ color: '#F2F4F8' }}
                      formatter={(value) => formatARS(Number(value ?? 0))}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="w-full flex-1 space-y-2 min-w-0">
                {pieData.map((entry) => (
                  <div key={entry.id} className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: entry.color }}
                      />
                      <span className="text-[#D2D7E3] truncate">{entry.name}</span>
                    </div>
                    <span className="font-mono tabular-nums text-[#98A0B3] shrink-0">
                      {formatPercent(entry.share)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Wealth evolution */}
        <section className="rounded-2xl bg-[#12151E] border border-white/8 p-5">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#F2F4F8]">Evolución de los ahorros</h2>
              <p className="text-xs text-[#98A0B3] mt-0.5">Balance acumulado en el tiempo.</p>
            </div>

            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#0B0D14] border border-white/8 shrink-0">
              {(
                [
                  { id: '30d', label: '30d' },
                  { id: '90d', label: '90d' },
                  { id: 'all', label: 'Todo' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPeriod(opt.id)}
                  className={`min-h-[28px] px-2 rounded-md text-[11px] font-medium transition-colors ${
                    period === opt.id
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'text-[#7C849B] hover:text-[#F2F4F8]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {evolutionData.length === 0 ? (
            <div className="h-48 flex items-center justify-center text-center">
              <p className="text-xs text-[#7C849B] max-w-[220px]">
                Cuando registres ingresos o gastos vas a ver acá la curva de crecimiento.
              </p>
            </div>
          ) : (
            <div className="w-full h-48">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={evolutionData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="emeraldAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#7C849B', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#7C849B', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `$${Math.round(Number(v) / 1000)}k`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#171B2A',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '12px',
                      color: '#F2F4F8',
                      fontSize: '12px',
                    }}
                    labelStyle={{ color: '#98A0B3', marginBottom: 4 }}
                    formatter={(value) => [formatARS(Number(value ?? 0)), 'Acumulado']}
                  />
                  <Area
                    type="monotone"
                    dataKey="balance"
                    stroke="#10B981"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#emeraldAreaGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* Monthly Income vs Expenses */}
      {monthlyData.length > 0 && (
        <section className="rounded-2xl bg-[#12151E] border border-white/8 p-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-[#F2F4F8]">Ingresos vs. gastos por mes</h2>
            <p className="text-xs text-[#98A0B3] mt-0.5">Comparativa de los últimos meses registrados.</p>
          </div>

          <div className="w-full h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#7C849B', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#7C849B', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${Math.round(Number(v) / 1000)}k`}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                  contentStyle={{
                    backgroundColor: '#171B2A',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: '12px',
                    color: '#F2F4F8',
                    fontSize: '12px',
                  }}
                  formatter={(value, name) => [
                    formatARS(Number(value ?? 0)),
                    name === 'income' ? 'Ingresos' : 'Gastos',
                  ]}
                />
                <Bar dataKey="income" fill="#10B981" radius={[6, 6, 0, 0]} maxBarSize={36} />
                <Bar dataKey="expense" fill="#FB7185" radius={[6, 6, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}
    </div>
  );
}
