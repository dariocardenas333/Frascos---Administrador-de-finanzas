import type { Jar, JarSubcategory, SubcategoryAllocation, Transaction } from '../types';
import { roundCents, roundPct } from './format';

/**
 * Returns the numeric independent balance of a subcategory envelope.
 */
export function getSubcategoryBalance(sub: JarSubcategory): number {
  return typeof sub.balance === 'number' && Number.isFinite(sub.balance) ? roundCents(sub.balance) : 0;
}

/**
 * Returns the sum of all independent subcategory balances in a jar.
 */
export function getSubcategoriesBalanceSum(jar: Jar): number {
  if (!jar.subcategories || jar.subcategories.length === 0) return 0;
  return roundCents(jar.subcategories.reduce((acc, sub) => acc + getSubcategoryBalance(sub), 0));
}

/**
 * Difference between the parent jar balance and the sum of its independent envelopes.
 * Non-zero only if the user explicitly left unassigned money outside subcategories
 * or deleted a subcategory without reassigning its balance.
 */
export function getUnassignedJarBalance(jar: Jar): number {
  if (!jar.subcategories || jar.subcategories.length === 0) return 0;
  return roundCents(jar.balance - getSubcategoriesBalanceSum(jar));
}

/**
 * Distributes an incoming amount strictly according to each subcategory's configured
 * income percentage using largest-remainder cent rounding.
 *
 * IMPORTANT: Never call this to recalculate existing balances after an expense or transfer.
 */
export function computeSubcategoryDistribution(
  amount: number,
  subcategories: JarSubcategory[]
): SubcategoryAllocation[] {
  const totalCents = Math.round(Math.max(0, amount) * 100);
  if (subcategories.length === 0) return [];
  if (totalCents === 0) {
    return subcategories.map((sub) => ({
      subcategoryId: sub.id,
      subcategoryName: sub.name,
      percentage: roundPct(sub.percentage),
      amount: 0,
    }));
  }

  const raw = subcategories.map((sub) => {
    const pct = Math.max(0, Number.isFinite(sub.percentage) ? sub.percentage : 0);
    const exactCents = (totalCents * pct) / 100;
    const baseCents = Math.floor(exactCents);
    return {
      sub,
      pct: roundPct(pct),
      baseCents,
      remainder: exactCents - baseCents,
    };
  });

  const pctSum = raw.reduce((acc, item) => acc + item.pct, 0);
  if (Math.abs(pctSum - 100) < 0.01) {
    const currentSum = raw.reduce((acc, item) => acc + item.baseCents, 0);
    let diff = totalCents - currentSum;
    const sortedIndices = raw
      .map((item, idx) => ({ idx, remainder: item.remainder, pct: item.pct }))
      .filter((entry) => entry.pct > 0)
      .sort((a, b) => b.remainder - a.remainder);

    let cursor = 0;
    while (diff > 0 && sortedIndices.length > 0) {
      raw[sortedIndices[cursor % sortedIndices.length].idx].baseCents += 1;
      diff -= 1;
      cursor += 1;
    }
  }

  return raw.map((item) => ({
    subcategoryId: item.sub.id,
    subcategoryName: item.sub.name,
    percentage: item.pct,
    amount: roundCents(item.baseCents / 100),
  }));
}

/**
 * One-time migration helper for legacy jars whose subcategories did not yet persist
 * an independent `balance`. If ALL subcategories already have a numeric balance,
 * returns the jar untouched with `migrated: false` — never recalculating balances.
 */
export function hydrateJarSubcategories(jar: Jar): { jar: Jar; migrated: boolean } {
  if (!jar.subcategories || jar.subcategories.length === 0) {
    return { jar, migrated: false };
  }

  const needsMigration = jar.subcategories.some(
    (s) => typeof s.balance !== 'number' || !Number.isFinite(s.balance)
  );
  if (!needsMigration) {
    return { jar, migrated: false };
  }

  // If all subcategories lack balance (standard legacy case), split current positive balance once.
  const allMissing = jar.subcategories.every(
    (s) => typeof s.balance !== 'number' || !Number.isFinite(s.balance)
  );

  if (allMissing) {
    const initialDist = computeSubcategoryDistribution(Math.max(0, jar.balance), jar.subcategories);
    const distMap = new Map(initialDist.map((d) => [d.subcategoryId, d.amount]));
    return {
      migrated: true,
      jar: {
        ...jar,
        subcategories: jar.subcategories.map((sub) => ({
          ...sub,
          balance: roundCents(distMap.get(sub.id) ?? 0),
        })),
      },
    };
  }

  // Mixed case: preserve existing numeric balances and default missing ones to 0.
  return {
    migrated: true,
    jar: {
      ...jar,
      subcategories: jar.subcategories.map((sub) => ({
        ...sub,
        balance: getSubcategoryBalance(sub),
      })),
    },
  };
}

/**
 * Hydrates a list of jars once and returns both the hydrated array and the subset
 * that needed migration so they can be persisted without touching already migrated jars.
 */
export function hydrateAllJars(jars: Jar[]): { jars: Jar[]; migratedJars: Jar[] } {
  const migratedJars: Jar[] = [];
  const next = jars.map((jar) => {
    const result = hydrateJarSubcategories(jar);
    if (result.migrated) migratedJars.push(result.jar);
    return result.jar;
  });
  return { jars: next, migratedJars };
}

/**
 * Distributes an incoming amount (new income or initial deposit) into a jar
 * and across its subcategories strictly according to each subcategory's percentage.
 */
export function applyIncomeToJar(
  jar: Jar,
  incomeAmount: number
): { updatedJar: Jar; subcategoryAllocations?: SubcategoryAllocation[] } {
  const cleanAmount = roundCents(Math.max(0, incomeAmount));
  const nextJarBalance = roundCents(jar.balance + cleanAmount);

  if (!jar.subcategories || jar.subcategories.length === 0) {
    return {
      updatedJar: { ...jar, balance: nextJarBalance },
    };
  }

  const hydrated = hydrateJarSubcategories(jar).jar;
  const subs = hydrated.subcategories ?? [];
  if (cleanAmount === 0) {
    return {
      updatedJar: { ...hydrated, balance: nextJarBalance },
      subcategoryAllocations: [],
    };
  }

  const allocations = computeSubcategoryDistribution(cleanAmount, subs);
  const allocMap = new Map(allocations.map((a) => [a.subcategoryId, a.amount]));

  const updatedSubs = subs.map((sub) => ({
    ...sub,
    balance: roundCents(getSubcategoryBalance(sub) + (allocMap.get(sub.id) ?? 0)),
  }));

  return {
    updatedJar: {
      ...hydrated,
      balance: nextJarBalance,
      subcategories: updatedSubs,
    },
    subcategoryAllocations: allocations,
  };
}

/**
 * Deducts an expense strictly from the parent jar and ONLY the selected subcategory.
 * Other subcategories are guaranteed to remain completely unchanged.
 */
export function applyExpenseToJar(
  jar: Jar,
  amount: number,
  subcategoryId?: string
): Jar {
  const cleanAmount = roundCents(Math.max(0, amount));
  const nextJarBalance = roundCents(jar.balance - cleanAmount);

  if (!jar.subcategories || jar.subcategories.length === 0 || !subcategoryId) {
    return { ...jar, balance: nextJarBalance };
  }

  const hydrated = hydrateJarSubcategories(jar).jar;
  const updatedSubs = (hydrated.subcategories ?? []).map((sub) => {
    if (sub.id !== subcategoryId) {
      // Explicitly preserve untouched balance without recalculation
      return { ...sub, balance: getSubcategoryBalance(sub) };
    }
    return {
      ...sub,
      balance: roundCents(getSubcategoryBalance(sub) - cleanAmount),
    };
  });

  return {
    ...hydrated,
    balance: nextJarBalance,
    subcategories: updatedSubs,
  };
}

/**
 * Transfers money manually between two distinct subcategories within the SAME jar.
 * Parent jar balance and all other subcategories remain completely unchanged.
 */
export function applySubcategoryTransfer(
  jar: Jar,
  fromSubcategoryId: string,
  toSubcategoryId: string,
  amount: number
): Jar {
  if (fromSubcategoryId === toSubcategoryId) return jar;
  const cleanAmount = roundCents(Math.max(0, amount));
  if (cleanAmount === 0) return jar;

  const hydrated = hydrateJarSubcategories(jar).jar;
  const subs = hydrated.subcategories ?? [];
  const hasFrom = subs.some((s) => s.id === fromSubcategoryId);
  const hasTo = subs.some((s) => s.id === toSubcategoryId);
  if (!hasFrom || !hasTo) return hydrated;

  const updatedSubs = subs.map((sub) => {
    if (sub.id === fromSubcategoryId) {
      return { ...sub, balance: roundCents(getSubcategoryBalance(sub) - cleanAmount) };
    }
    if (sub.id === toSubcategoryId) {
      return { ...sub, balance: roundCents(getSubcategoryBalance(sub) + cleanAmount) };
    }
    return { ...sub, balance: getSubcategoryBalance(sub) };
  });

  return {
    ...hydrated,
    subcategories: updatedSubs,
  };
}

/**
 * Transfers money between two different jars, updating only the optionally specified
 * source and destination subcategories without altering any other envelope.
 */
export function applyCrossJarTransfer(
  fromJar: Jar,
  toJar: Jar,
  amount: number,
  fromSubcategoryId?: string,
  toSubcategoryId?: string
): { updatedFrom: Jar; updatedTo: Jar } {
  const cleanAmount = roundCents(Math.max(0, amount));
  const hydratedFrom = hydrateJarSubcategories(fromJar).jar;
  const hydratedTo = hydrateJarSubcategories(toJar).jar;

  const updatedFrom: Jar = {
    ...hydratedFrom,
    balance: roundCents(hydratedFrom.balance - cleanAmount),
    ...(hydratedFrom.subcategories && fromSubcategoryId
      ? {
          subcategories: hydratedFrom.subcategories.map((sub) =>
            sub.id === fromSubcategoryId
              ? { ...sub, balance: roundCents(getSubcategoryBalance(sub) - cleanAmount) }
              : { ...sub, balance: getSubcategoryBalance(sub) }
          ),
        }
      : {}),
  };

  const updatedTo: Jar = {
    ...hydratedTo,
    balance: roundCents(hydratedTo.balance + cleanAmount),
    ...(hydratedTo.subcategories && toSubcategoryId
      ? {
          subcategories: hydratedTo.subcategories.map((sub) =>
            sub.id === toSubcategoryId
              ? { ...sub, balance: roundCents(getSubcategoryBalance(sub) + cleanAmount) }
              : { ...sub, balance: getSubcategoryBalance(sub) }
          ),
        }
      : {}),
  };

  return { updatedFrom, updatedTo };
}

/**
 * Reverts a deleted transaction on the affected jars and subcategories strictly
 * using the recorded amounts — never recalculating unrelated envelopes.
 */
export function revertTransactionOnJars(
  jars: Jar[],
  tx: Transaction
): { nextJars: Jar[]; touchedJars: Jar[] } {
  const touchedJars: Jar[] = [];
  const nextJars = jars.map((rawJar) => {
    const jar = hydrateJarSubcategories(rawJar).jar;

    if (tx.type === 'income' || tx.type === 'initial') {
      const alloc = tx.allocations?.find((a) => a.jarId === jar.id);
      if (!alloc) return rawJar;

      let updatedSubs = jar.subcategories;
      if (jar.subcategories && alloc.subcategoryAllocations && alloc.subcategoryAllocations.length > 0) {
        const subMap = new Map(alloc.subcategoryAllocations.map((s) => [s.subcategoryId, s.amount]));
        updatedSubs = jar.subcategories.map((sub) => ({
          ...sub,
          balance: roundCents(getSubcategoryBalance(sub) - (subMap.get(sub.id) ?? 0)),
        }));
      }

      const updated: Jar = {
        ...jar,
        balance: roundCents(jar.balance - alloc.amount),
        ...(updatedSubs ? { subcategories: updatedSubs } : {}),
      };
      touchedJars.push(updated);
      return updated;
    }

    if (tx.type === 'expense' && tx.jarId === jar.id) {
      let updatedSubs = jar.subcategories;
      if (jar.subcategories && tx.subcategoryId) {
        updatedSubs = jar.subcategories.map((sub) =>
          sub.id === tx.subcategoryId
            ? { ...sub, balance: roundCents(getSubcategoryBalance(sub) + tx.amount) }
            : { ...sub, balance: getSubcategoryBalance(sub) }
        );
      }
      const updated: Jar = {
        ...jar,
        balance: roundCents(jar.balance + tx.amount),
        ...(updatedSubs ? { subcategories: updatedSubs } : {}),
      };
      touchedJars.push(updated);
      return updated;
    }

    if (tx.type === 'transfer') {
      // Intra-jar subcategory transfer
      if (tx.fromJarId && tx.fromJarId === tx.toJarId && tx.fromJarId === jar.id) {
        if (jar.subcategories && tx.fromSubcategoryId && tx.toSubcategoryId) {
          const updated: Jar = {
            ...jar,
            subcategories: jar.subcategories.map((sub) => {
              if (sub.id === tx.fromSubcategoryId) {
                return { ...sub, balance: roundCents(getSubcategoryBalance(sub) + tx.amount) };
              }
              if (sub.id === tx.toSubcategoryId) {
                return { ...sub, balance: roundCents(getSubcategoryBalance(sub) - tx.amount) };
              }
              return { ...sub, balance: getSubcategoryBalance(sub) };
            }),
          };
          touchedJars.push(updated);
          return updated;
        }
        return rawJar;
      }

      // Cross-jar transfer
      if (tx.fromJarId === jar.id) {
        const updatedSubs =
          jar.subcategories && tx.fromSubcategoryId
            ? jar.subcategories.map((sub) =>
                sub.id === tx.fromSubcategoryId
                  ? { ...sub, balance: roundCents(getSubcategoryBalance(sub) + tx.amount) }
                  : { ...sub, balance: getSubcategoryBalance(sub) }
              )
            : jar.subcategories;
        const updated: Jar = {
          ...jar,
          balance: roundCents(jar.balance + tx.amount),
          ...(updatedSubs ? { subcategories: updatedSubs } : {}),
        };
        touchedJars.push(updated);
        return updated;
      }

      if (tx.toJarId === jar.id) {
        const updatedSubs =
          jar.subcategories && tx.toSubcategoryId
            ? jar.subcategories.map((sub) =>
                sub.id === tx.toSubcategoryId
                  ? { ...sub, balance: roundCents(getSubcategoryBalance(sub) - tx.amount) }
                  : { ...sub, balance: getSubcategoryBalance(sub) }
              )
            : jar.subcategories;
        const updated: Jar = {
          ...jar,
          balance: roundCents(jar.balance - tx.amount),
          ...(updatedSubs ? { subcategories: updatedSubs } : {}),
        };
        touchedJars.push(updated);
        return updated;
      }
    }

    return rawJar;
  });

  return { nextJars, touchedJars };
}

/**
 * Checks whether a transaction represents an intra-jar subcategory transfer.
 */
export function isSubcategoryTransfer(tx: Transaction): boolean {
  return (
    tx.type === 'transfer' &&
    Boolean(tx.fromJarId) &&
    tx.fromJarId === tx.toJarId &&
    Boolean(tx.fromSubcategoryId) &&
    Boolean(tx.toSubcategoryId)
  );
}
