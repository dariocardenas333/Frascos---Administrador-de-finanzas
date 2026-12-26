import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import type { Jar, Transaction } from '../types';
import { roundCents } from '../utils/format';
import { db, handleFirestoreError, OperationType } from './config';

const SAFE_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;
const SAFE_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;
const SAFE_ICON_REGEX = /^[a-z0-9\-]+$/;
const SAFE_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function sanitizeId(id: string): string {
  const trimmed = id.trim().slice(0, 128);
  return SAFE_ID_REGEX.test(trimmed) ? trimmed : `id_${Date.now()}`;
}

function clampStr(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

function sanitizeSubcategories(subcategories: Jar['subcategories']) {
  if (!Array.isArray(subcategories)) return undefined;
  return subcategories.slice(0, 20).map((sub, idx) => ({
    id: sanitizeId(sub.id || `sub_${Date.now()}_${idx}`),
    name: clampStr(sub.name, 32) || 'Subcategoría',
    percentage: Math.max(0, Math.min(100, Number.isFinite(sub.percentage) ? sub.percentage : 0)),
    ...(typeof sub.balance === 'number' && Number.isFinite(sub.balance)
      ? {
          balance: Math.max(
            -1_000_000_000_000,
            Math.min(1_000_000_000_000, roundCents(sub.balance))
          ),
        }
      : {}),
  }));
}

function toCloudJarCreatePayload(jar: Jar) {
  const id = sanitizeId(jar.id);
  const name = clampStr(jar.name, 40) || 'Frasco';
  const icon = SAFE_ICON_REGEX.test(jar.icon) ? jar.icon : 'wallet';
  const color = SAFE_COLOR_REGEX.test(jar.color) ? jar.color : '#10B981';
  const percentage = Math.max(0, Math.min(100, Number.isFinite(jar.percentage) ? jar.percentage : 0));
  const balance = Math.max(
    -1_000_000_000_000,
    Math.min(1_000_000_000_000, Number.isFinite(jar.balance) ? roundCents(jar.balance) : 0)
  );
  const order = Math.max(0, Math.min(100_000, Number.isFinite(jar.order) ? Math.floor(jar.order) : 0));
  const recordedAt = Number.isFinite(jar.createdAt) && jar.createdAt > 0 ? jar.createdAt : Date.now();
  const subcategories = sanitizeSubcategories(jar.subcategories);

  const payload: Record<string, unknown> = {
    id,
    name,
    icon,
    color,
    percentage,
    balance,
    order,
    recordedAt,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (subcategories !== undefined) {
    payload.subcategories = subcategories;
  }
  return payload;
}

function toCloudJarUpdatePayload(jar: Jar) {
  const name = clampStr(jar.name, 40) || 'Frasco';
  const icon = SAFE_ICON_REGEX.test(jar.icon) ? jar.icon : 'wallet';
  const color = SAFE_COLOR_REGEX.test(jar.color) ? jar.color : '#10B981';
  const percentage = Math.max(0, Math.min(100, Number.isFinite(jar.percentage) ? jar.percentage : 0));
  const balance = Math.max(
    -1_000_000_000_000,
    Math.min(1_000_000_000_000, Number.isFinite(jar.balance) ? roundCents(jar.balance) : 0)
  );
  const order = Math.max(0, Math.min(100_000, Number.isFinite(jar.order) ? Math.floor(jar.order) : 0));
  const subcategories = sanitizeSubcategories(jar.subcategories);

  const payload: Record<string, unknown> = {
    name,
    icon,
    color,
    percentage,
    balance,
    order,
    updatedAt: serverTimestamp(),
  };
  if (subcategories !== undefined) {
    payload.subcategories = subcategories;
  }
  return payload;
}

function toCloudTransactionPayload(tx: Transaction) {
  const id = sanitizeId(tx.id);
  const amount = Math.max(
    0.01,
    Math.min(1_000_000_000_000, Number.isFinite(tx.amount) ? roundCents(Math.abs(tx.amount)) : 0.01)
  );
  const date = SAFE_DATE_REGEX.test(tx.date) ? tx.date : new Date().toISOString().slice(0, 10);
  const recordedAt = Number.isFinite(tx.createdAt) && tx.createdAt > 0 ? tx.createdAt : Date.now();

  const payload: Record<string, unknown> = {
    id,
    type: tx.type,
    amount,
    date,
    description: clampStr(tx.description ?? '', 80),
    recordedAt,
    createdAt: serverTimestamp(),
  };

  if (tx.category) payload.category = clampStr(tx.category, 40);
  if (tx.jarId && SAFE_ID_REGEX.test(tx.jarId)) payload.jarId = tx.jarId;
  if (tx.jarName) payload.jarName = clampStr(tx.jarName, 40);
  if (tx.subcategoryId && SAFE_ID_REGEX.test(tx.subcategoryId)) payload.subcategoryId = tx.subcategoryId;
  if (tx.subcategoryName) payload.subcategoryName = clampStr(tx.subcategoryName, 32);
  if (tx.fromJarId && SAFE_ID_REGEX.test(tx.fromJarId)) payload.fromJarId = tx.fromJarId;
  if (tx.fromJarName) payload.fromJarName = clampStr(tx.fromJarName, 40);
  if (tx.fromSubcategoryId && SAFE_ID_REGEX.test(tx.fromSubcategoryId)) {
    payload.fromSubcategoryId = tx.fromSubcategoryId;
  }
  if (tx.fromSubcategoryName) payload.fromSubcategoryName = clampStr(tx.fromSubcategoryName, 32);
  if (tx.toJarId && SAFE_ID_REGEX.test(tx.toJarId)) payload.toJarId = tx.toJarId;
  if (tx.toJarName) payload.toJarName = clampStr(tx.toJarName, 40);
  if (tx.toSubcategoryId && SAFE_ID_REGEX.test(tx.toSubcategoryId)) {
    payload.toSubcategoryId = tx.toSubcategoryId;
  }
  if (tx.toSubcategoryName) payload.toSubcategoryName = clampStr(tx.toSubcategoryName, 32);
  if (Array.isArray(tx.allocations)) {
    payload.allocations = tx.allocations.slice(0, 50).map((a) => {
      const allocObj: Record<string, unknown> = {
        jarId: sanitizeId(a.jarId),
        jarName: clampStr(a.jarName, 40) || 'Frasco',
        percentage: Math.max(0, Math.min(100, Number.isFinite(a.percentage) ? a.percentage : 0)),
        amount: Math.max(0, Math.min(1_000_000_000_000, Number.isFinite(a.amount) ? roundCents(a.amount) : 0)),
      };
      if (Array.isArray(a.subcategoryAllocations) && a.subcategoryAllocations.length > 0) {
        allocObj.subcategoryAllocations = a.subcategoryAllocations.slice(0, 20).map((sa) => ({
          subcategoryId: sanitizeId(sa.subcategoryId),
          subcategoryName: clampStr(sa.subcategoryName, 32) || 'Subcategoría',
          percentage: Math.max(0, Math.min(100, Number.isFinite(sa.percentage) ? sa.percentage : 0)),
          amount: Math.max(
            0,
            Math.min(1_000_000_000_000, Number.isFinite(sa.amount) ? roundCents(sa.amount) : 0)
          ),
        }));
      }
      return allocObj;
    });
  }

  return payload;
}

export interface CloudAccountData {
  username: string;
  jars: Jar[];
  transactions: Transaction[];
}

export async function createCloudAccount(
  codeHash: string,
  username: string,
  initialJars: Jar[],
  initialTransactions: Transaction[]
): Promise<void> {
  const path = `accounts/${codeHash}`;
  const cleanName = clampStr(username, 30);
  if (cleanName.length < 2) {
    throw new Error('El nombre de usuario debe tener al menos 2 caracteres.');
  }

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'accounts', codeHash), {
      username: cleanName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Include up to 400 initial docs in the atomic creation batch
    const jarsToWrite = initialJars.slice(0, 100);
    for (const jar of jarsToWrite) {
      batch.set(doc(db, 'accounts', codeHash, 'jars', sanitizeId(jar.id)), toCloudJarCreatePayload(jar));
    }

    const txToWrite = initialTransactions.slice(0, 300);
    for (const tx of txToWrite) {
      batch.set(doc(db, 'accounts', codeHash, 'transactions', sanitizeId(tx.id)), toCloudTransactionPayload(tx));
    }

    await batch.commit();

    // If user had more than 300 local transactions, write remaining in chunked batches
    for (let i = 300; i < initialTransactions.length; i += 400) {
      const chunk = writeBatch(db);
      for (const tx of initialTransactions.slice(i, i + 400)) {
        chunk.set(doc(db, 'accounts', codeHash, 'transactions', sanitizeId(tx.id)), toCloudTransactionPayload(tx));
      }
      await chunk.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchCloudAccount(codeHash: string): Promise<CloudAccountData | null> {
  const accountPath = `accounts/${codeHash}`;
  try {
    const accountSnap = await getDoc(doc(db, 'accounts', codeHash));
    if (!accountSnap.exists()) return null;

    const accountData = accountSnap.data();
    const username = typeof accountData.username === 'string' ? accountData.username : 'Usuario';

    const jarsSnap = await getDocs(query(collection(db, accountPath, 'jars'), limit(200)));
    const jars: Jar[] = jarsSnap.docs.map((d) => {
      const data = d.data();
      const subcategories = Array.isArray(data.subcategories)
        ? data.subcategories
            .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
            .map((s, idx) => ({
              id: String(s.id ?? `sub_${idx}`),
              name: String(s.name ?? 'Subcategoría'),
              percentage: typeof s.percentage === 'number' ? s.percentage : 0,
              ...(typeof s.balance === 'number' && Number.isFinite(s.balance)
                ? { balance: roundCents(s.balance) }
                : {}),
            }))
        : undefined;
      return {
        id: String(data.id ?? d.id),
        name: String(data.name ?? 'Frasco'),
        icon: String(data.icon ?? 'wallet') as Jar['icon'],
        color: String(data.color ?? '#10B981'),
        percentage: typeof data.percentage === 'number' ? data.percentage : 0,
        balance: typeof data.balance === 'number' ? roundCents(data.balance) : 0,
        order: typeof data.order === 'number' ? data.order : 0,
        createdAt: typeof data.recordedAt === 'number' ? data.recordedAt : Date.now(),
        ...(subcategories ? { subcategories } : {}),
      };
    });

    const txSnap = await getDocs(query(collection(db, accountPath, 'transactions'), limit(500)));
    const transactions: Transaction[] = txSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
        type: data.type as Transaction['type'],
        amount: typeof data.amount === 'number' ? roundCents(data.amount) : 0,
        date: String(data.date ?? new Date().toISOString().slice(0, 10)),
        createdAt: typeof data.recordedAt === 'number' ? data.recordedAt : Date.now(),
        description: String(data.description ?? ''),
        category: typeof data.category === 'string' ? data.category : undefined,
        allocations: Array.isArray(data.allocations) ? (data.allocations as Transaction['allocations']) : undefined,
        jarId: typeof data.jarId === 'string' ? data.jarId : undefined,
        jarName: typeof data.jarName === 'string' ? data.jarName : undefined,
        subcategoryId: typeof data.subcategoryId === 'string' ? data.subcategoryId : undefined,
        subcategoryName: typeof data.subcategoryName === 'string' ? data.subcategoryName : undefined,
        fromJarId: typeof data.fromJarId === 'string' ? data.fromJarId : undefined,
        fromJarName: typeof data.fromJarName === 'string' ? data.fromJarName : undefined,
        fromSubcategoryId: typeof data.fromSubcategoryId === 'string' ? data.fromSubcategoryId : undefined,
        fromSubcategoryName: typeof data.fromSubcategoryName === 'string' ? data.fromSubcategoryName : undefined,
        toJarId: typeof data.toJarId === 'string' ? data.toJarId : undefined,
        toJarName: typeof data.toJarName === 'string' ? data.toJarName : undefined,
        toSubcategoryId: typeof data.toSubcategoryId === 'string' ? data.toSubcategoryId : undefined,
        toSubcategoryName: typeof data.toSubcategoryName === 'string' ? data.toSubcategoryName : undefined,
      };
    });

    jars.sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
    transactions.sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.createdAt - a.createdAt;
    });

    return { username, jars, transactions };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, accountPath);
  }
}

export async function syncSaveJar(codeHash: string, jar: Jar, isNew: boolean): Promise<void> {
  const path = `accounts/${codeHash}/jars/${jar.id}`;
  try {
    const ref = doc(db, 'accounts', codeHash, 'jars', sanitizeId(jar.id));
    if (isNew) {
      await setDoc(ref, toCloudJarCreatePayload(jar));
    } else {
      await updateDoc(ref, toCloudJarUpdatePayload(jar));
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function syncSaveAllJars(codeHash: string, jars: Jar[]): Promise<void> {
  const path = `accounts/${codeHash}/jars`;
  try {
    const batch = writeBatch(db);
    for (const jar of jars) {
      batch.update(doc(db, 'accounts', codeHash, 'jars', sanitizeId(jar.id)), toCloudJarUpdatePayload(jar));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncDeleteJar(codeHash: string, jarId: string): Promise<void> {
  const path = `accounts/${codeHash}/jars/${jarId}`;
  try {
    await deleteDoc(doc(db, 'accounts', codeHash, 'jars', sanitizeId(jarId)));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncCommitTransactionAndJars(
  codeHash: string,
  tx: Transaction,
  updatedJars: Jar[]
): Promise<void> {
  const path = `accounts/${codeHash}/transactions/${tx.id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'accounts', codeHash, 'transactions', sanitizeId(tx.id)), toCloudTransactionPayload(tx));
    for (const jar of updatedJars) {
      batch.update(doc(db, 'accounts', codeHash, 'jars', sanitizeId(jar.id)), toCloudJarUpdatePayload(jar));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncDeleteTransactionAndRevertJars(
  codeHash: string,
  txId: string,
  updatedJars: Jar[]
): Promise<void> {
  const path = `accounts/${codeHash}/transactions/${txId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'accounts', codeHash, 'transactions', sanitizeId(txId)));
    for (const jar of updatedJars) {
      batch.update(doc(db, 'accounts', codeHash, 'jars', sanitizeId(jar.id)), toCloudJarUpdatePayload(jar));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncUpdateUsername(codeHash: string, username: string): Promise<void> {
  const path = `accounts/${codeHash}`;
  const cleanName = clampStr(username, 30);
  if (cleanName.length < 2) return;
  try {
    await updateDoc(doc(db, 'accounts', codeHash), {
      username: cleanName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncReplaceAllData(
  codeHash: string,
  newJars: Jar[],
  newTransactions: Transaction[]
): Promise<void> {
  const accountPath = `accounts/${codeHash}`;
  try {
    const existingJars = await getDocs(query(collection(db, accountPath, 'jars'), limit(500)));
    const existingTxs = await getDocs(query(collection(db, accountPath, 'transactions'), limit(500)));

    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
    for (const d of existingJars.docs) {
      ops.push((b) => b.delete(d.ref));
    }
    for (const d of existingTxs.docs) {
      ops.push((b) => b.delete(d.ref));
    }
    for (const jar of newJars) {
      const ref = doc(db, accountPath, 'jars', sanitizeId(jar.id));
      const payload = toCloudJarCreatePayload(jar);
      ops.push((b) => b.set(ref, payload));
    }
    for (const tx of newTransactions) {
      const ref = doc(db, accountPath, 'transactions', sanitizeId(tx.id));
      const payload = toCloudTransactionPayload(tx);
      ops.push((b) => b.set(ref, payload));
    }

    for (let i = 0; i < ops.length; i += 400) {
      const batch = writeBatch(db);
      for (const apply of ops.slice(i, i + 400)) {
        apply(batch);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, accountPath);
  }
}
