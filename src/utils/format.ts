import type { IncomeAllocation, Jar } from '../types';

/**
 * Formats a number in Argentine currency style: "$ 4.500,00"
 * Handles negative values cleanly as "-$ 4.500,00"
 */
export function formatARS(value: number, options?: { showDecimals?: boolean; signed?: boolean }): string {
  const showDecimals = options?.showDecimals ?? true;
  const signed = options?.signed ?? false;
  const rounded = roundCents(value);
  const isNeg = rounded < 0;
  const abs = Math.abs(rounded);

  const fixed = showDecimals ? abs.toFixed(2) : Math.round(abs).toString();
  const [intPart, decPart] = fixed.split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  const sign = isNeg ? '-' : signed && rounded > 0 ? '+' : '';
  return showDecimals ? `${sign}$ ${formattedInt},${decPart}` : `${sign}$ ${formattedInt}`;
}

export function formatPercent(value: number): string {
  const clean = Math.round(value * 100) / 100;
  return `${clean.toString().replace('.', ',')}%`;
}

/**
 * Parses user-typed monetary strings in Argentine or international formats.
 * Examples:
 *  "4500" -> 4500
 *  "4.500" -> 4500
 *  "4.500,50" -> 4500.5
 *  "4500,5" -> 4500.5
 *  "4500.50" -> 4500.5
 */
export function parseAmountInput(raw: string): number {
  const cleaned = raw.trim().replace(/[^\d.,-]/g, '');
  if (!cleaned) return NaN;

  const lastComma = cleaned.lastIndexOf(',');
  const lastDot = cleaned.lastIndexOf('.');

  let normalized = cleaned;
  if (lastComma > -1 && lastDot > -1) {
    if (lastComma > lastDot) {
      // Argentine format: 4.500,50
      normalized = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      // US format: 4,500.50
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (lastComma > -1) {
    // Only comma present -> decimal separator
    const parts = cleaned.split(',');
    if (parts.length === 2 && parts[1].length <= 2) {
      normalized = cleaned.replace(',', '.');
    } else {
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (lastDot > -1) {
    // Only dot present -> if 3 digits after dot, treat as thousands separator (Argentine)
    const parts = cleaned.split('.');
    if (parts.length > 2) {
      normalized = cleaned.replace(/\./g, '');
    } else if (parts[1].length === 3 && parts[0].length >= 1) {
      normalized = cleaned.replace(/\./g, '');
    }
  }

  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) ? roundCents(parsed) : NaN;
}

export function roundCents(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function roundPct(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Distributes an amount across percentages so that allocations sum EXACTLY
 * to the input amount down to the cent using the largest-remainder method.
 */
export function calculateAllocations(
  amount: number,
  jars: Jar[],
  percentages: Record<string, number>
): IncomeAllocation[] {
  const totalCents = Math.round(Math.max(0, amount) * 100);
  if (totalCents === 0 || jars.length === 0) {
    return jars.map((jar) => ({
      jarId: jar.id,
      jarName: jar.name,
      percentage: roundPct(percentages[jar.id] ?? 0),
      amount: 0,
    }));
  }

  const rawItems = jars.map((jar) => {
    const pct = Math.max(0, percentages[jar.id] ?? 0);
    const exactCents = (totalCents * pct) / 100;
    const baseCents = Math.floor(exactCents);
    return {
      jar,
      pct: roundPct(pct),
      baseCents,
      remainder: exactCents - baseCents,
    };
  });

  const pctSum = rawItems.reduce((acc, item) => acc + item.pct, 0);
  // Only apply exact remainder adjustment when percentages sum to ~100%
  if (Math.abs(pctSum - 100) < 0.01) {
    const currentSum = rawItems.reduce((acc, item) => acc + item.baseCents, 0);
    let diff = totalCents - currentSum;
    const sortedIndices = rawItems
      .map((item, idx) => ({ idx, remainder: item.remainder, pct: item.pct }))
      .filter((entry) => entry.pct > 0)
      .sort((a, b) => b.remainder - a.remainder);

    let cursor = 0;
    while (diff > 0 && sortedIndices.length > 0) {
      rawItems[sortedIndices[cursor % sortedIndices.length].idx].baseCents += 1;
      diff -= 1;
      cursor += 1;
    }
  }

  return rawItems.map((item) => ({
    jarId: item.jar.id,
    jarName: item.jar.name,
    percentage: item.pct,
    amount: item.baseCents / 100,
  }));
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const SHORT_MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export function formatDateES(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  if (!Number.isFinite(year) || monthIdx < 0 || monthIdx > 11 || !Number.isFinite(day)) {
    return isoDate;
  }
  const today = getTodayISO();
  if (isoDate === today) return 'Hoy';

  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yISO = `${yesterdayDate.getFullYear()}-${String(yesterdayDate.getMonth() + 1).padStart(2, '0')}-${String(
    yesterdayDate.getDate()
  ).padStart(2, '0')}`;
  if (isoDate === yISO) return 'Ayer';

  const currentYear = new Date().getFullYear();
  if (year === currentYear) {
    return `${day} ${SHORT_MONTHS[monthIdx]}`;
  }
  return `${day} ${SHORT_MONTHS[monthIdx]} ${year}`;
}

export function formatMonthYearES(yearMonth: string): string {
  const [y, m] = yearMonth.split('-');
  const idx = Number(m) - 1;
  if (idx < 0 || idx > 11) return yearMonth;
  return `${SHORT_MONTHS[idx]} ${y.slice(-2)}`;
}

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}
