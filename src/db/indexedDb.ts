import { createClassicStarterJars } from '../constants/jars';
import type { BackupPayload, Jar, Transaction } from '../types';
import { roundCents } from '../utils/format';

const DB_NAME = 'frascos_finance_db';
const DB_VERSION = 1;
const STORE_JARS = 'jars';
const STORE_TRANSACTIONS = 'transactions';
const STORE_SETTINGS = 'settings';

interface SettingEntry {
  key: string;
  value: unknown;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_JARS)) {
        db.createObjectStore(STORE_JARS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_TRANSACTIONS)) {
        const txStore = db.createObjectStore(STORE_TRANSACTIONS, { keyPath: 'id' });
        txStore.createIndex('date', 'date', { unique: false });
        txStore.createIndex('type', 'type', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
        db.createObjectStore(STORE_SETTINGS, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('No se pudo abrir la base de datos local.'));
  });
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Error al guardar en IndexedDB.'));
    tx.onabort = () => reject(tx.error ?? new Error('Operación cancelada en IndexedDB.'));
  });
}

export async function loadInitialData(): Promise<{ jars: Jar[]; transactions: Transaction[] }> {
  const db = await openDatabase();
  const readTx = db.transaction([STORE_JARS, STORE_TRANSACTIONS, STORE_SETTINGS], 'readonly');
  const initialized = await reqToPromise<SettingEntry | undefined>(
    readTx.objectStore(STORE_SETTINGS).get('initialized')
  );
  let jars = await reqToPromise<Jar[]>(readTx.objectStore(STORE_JARS).getAll());
  const transactions = await reqToPromise<Transaction[]>(
    readTx.objectStore(STORE_TRANSACTIONS).getAll()
  );

  // Seed the classic 6 customizable jars ONLY on first ever launch (with $ 0,00 balances)
  if (!initialized && jars.length === 0) {
    jars = createClassicStarterJars();
    const writeTx = db.transaction([STORE_JARS, STORE_SETTINGS], 'readwrite');
    const jarStore = writeTx.objectStore(STORE_JARS);
    for (const jar of jars) {
      jarStore.put(jar);
    }
    writeTx.objectStore(STORE_SETTINGS).put({ key: 'initialized', value: true });
    await txDone(writeTx);
  }

  db.close();

  jars.sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
  transactions.sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.createdAt - a.createdAt;
  });

  return { jars, transactions };
}

export async function peekLocalData(): Promise<{ jars: Jar[]; transactions: Transaction[] }> {
  const db = await openDatabase();
  const readTx = db.transaction([STORE_JARS, STORE_TRANSACTIONS], 'readonly');
  const jars = await reqToPromise<Jar[]>(readTx.objectStore(STORE_JARS).getAll());
  const transactions = await reqToPromise<Transaction[]>(
    readTx.objectStore(STORE_TRANSACTIONS).getAll()
  );
  db.close();
  jars.sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
  transactions.sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.createdAt - a.createdAt;
  });
  return { jars, transactions };
}

export async function saveJar(jar: Jar): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORE_JARS], 'readwrite');
  tx.objectStore(STORE_JARS).put(jar);
  await txDone(tx);
  db.close();
}

export async function saveAllJars(jars: Jar[]): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORE_JARS], 'readwrite');
  const store = tx.objectStore(STORE_JARS);
  for (const jar of jars) {
    store.put(jar);
  }
  await txDone(tx);
  db.close();
}

export async function deleteJarById(jarId: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORE_JARS], 'readwrite');
  tx.objectStore(STORE_JARS).delete(jarId);
  await txDone(tx);
  db.close();
}

export async function commitTransactionAndJars(
  transaction: Transaction,
  updatedJars: Jar[]
): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORE_JARS, STORE_TRANSACTIONS], 'readwrite');
  tx.objectStore(STORE_TRANSACTIONS).put(transaction);
  const jarStore = tx.objectStore(STORE_JARS);
  for (const jar of updatedJars) {
    jarStore.put({ ...jar, balance: roundCents(jar.balance) });
  }
  await txDone(tx);
  db.close();
}

export async function removeTransactionAndRevertJars(
  transactionId: string,
  updatedJars: Jar[]
): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORE_JARS, STORE_TRANSACTIONS], 'readwrite');
  tx.objectStore(STORE_TRANSACTIONS).delete(transactionId);
  const jarStore = tx.objectStore(STORE_JARS);
  for (const jar of updatedJars) {
    jarStore.put({ ...jar, balance: roundCents(jar.balance) });
  }
  await txDone(tx);
  db.close();
}

export async function replaceAllData(jars: Jar[], transactions: Transaction[]): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORE_JARS, STORE_TRANSACTIONS, STORE_SETTINGS], 'readwrite');
  const jarStore = tx.objectStore(STORE_JARS);
  const txStore = tx.objectStore(STORE_TRANSACTIONS);

  jarStore.clear();
  txStore.clear();

  for (const jar of jars) {
    jarStore.put(jar);
  }
  for (const item of transactions) {
    txStore.put(item);
  }
  tx.objectStore(STORE_SETTINGS).put({ key: 'initialized', value: true });

  await txDone(tx);
  db.close();
}

export function validateBackupPayload(raw: unknown): BackupPayload {
  if (!raw || typeof raw !== 'object') {
    throw new Error('El archivo no contiene datos válidos.');
  }
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.jars) || !Array.isArray(obj.transactions)) {
    throw new Error('El respaldo debe incluir las listas "jars" y "transactions".');
  }

  const jars: Jar[] = obj.jars.map((j, idx) => {
    if (!j || typeof j !== 'object') {
      throw new Error(`Frasco inválido en la posición ${idx + 1}.`);
    }
    const item = j as Record<string, unknown>;
    if (typeof item.id !== 'string' || typeof item.name !== 'string') {
      throw new Error(`Frasco sin identificador o nombre válido en la posición ${idx + 1}.`);
    }
    const subcategories = Array.isArray(item.subcategories)
      ? item.subcategories
          .slice(0, 20)
          .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
          .map((s, sIdx) => ({
            id: typeof s.id === 'string' && s.id.trim() ? s.id.trim() : `sub_${idx}_${sIdx}`,
            name: typeof s.name === 'string' ? s.name.trim().slice(0, 32) : 'Subcategoría',
            percentage:
              typeof s.percentage === 'number' && Number.isFinite(s.percentage)
                ? Math.max(0, Math.min(100, s.percentage))
                : 0,
            ...(typeof s.balance === 'number' && Number.isFinite(s.balance)
              ? { balance: roundCents(s.balance) }
              : {}),
          }))
      : undefined;

    return {
      id: item.id,
      name: item.name,
      icon: (typeof item.icon === 'string' ? item.icon : 'wallet') as Jar['icon'],
      color: typeof item.color === 'string' ? item.color : '#10B981',
      percentage: typeof item.percentage === 'number' && Number.isFinite(item.percentage) ? item.percentage : 0,
      balance: typeof item.balance === 'number' && Number.isFinite(item.balance) ? roundCents(item.balance) : 0,
      createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now() + idx,
      order: typeof item.order === 'number' ? item.order : idx,
      ...(subcategories ? { subcategories } : {}),
    };
  });

  const transactions: Transaction[] = obj.transactions.map((t, idx) => {
    if (!t || typeof t !== 'object') {
      throw new Error(`Movimiento inválido en la posición ${idx + 1}.`);
    }
    const item = t as Record<string, unknown>;
    if (
      typeof item.id !== 'string' ||
      (item.type !== 'income' &&
        item.type !== 'expense' &&
        item.type !== 'transfer' &&
        item.type !== 'initial') ||
      typeof item.amount !== 'number' ||
      !Number.isFinite(item.amount) ||
      typeof item.date !== 'string'
    ) {
      throw new Error(`Movimiento con campos inválidos en la posición ${idx + 1}.`);
    }
    return {
      id: item.id,
      type: item.type,
      amount: roundCents(Math.abs(item.amount)),
      date: item.date,
      createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
      description: typeof item.description === 'string' ? item.description : '',
      category: typeof item.category === 'string' ? item.category : undefined,
      allocations: Array.isArray(item.allocations) ? item.allocations : undefined,
      jarId: typeof item.jarId === 'string' ? item.jarId : undefined,
      jarName: typeof item.jarName === 'string' ? item.jarName : undefined,
      subcategoryId: typeof item.subcategoryId === 'string' ? item.subcategoryId : undefined,
      subcategoryName: typeof item.subcategoryName === 'string' ? item.subcategoryName : undefined,
      fromJarId: typeof item.fromJarId === 'string' ? item.fromJarId : undefined,
      fromJarName: typeof item.fromJarName === 'string' ? item.fromJarName : undefined,
      fromSubcategoryId: typeof item.fromSubcategoryId === 'string' ? item.fromSubcategoryId : undefined,
      fromSubcategoryName: typeof item.fromSubcategoryName === 'string' ? item.fromSubcategoryName : undefined,
      toJarId: typeof item.toJarId === 'string' ? item.toJarId : undefined,
      toJarName: typeof item.toJarName === 'string' ? item.toJarName : undefined,
      toSubcategoryId: typeof item.toSubcategoryId === 'string' ? item.toSubcategoryId : undefined,
      toSubcategoryName: typeof item.toSubcategoryName === 'string' ? item.toSubcategoryName : undefined,
    };
  });

  return {
    version: typeof obj.version === 'number' ? obj.version : 1,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    app: 'Frascos',
    jars,
    transactions,
  };
}
