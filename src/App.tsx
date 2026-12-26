import {
  ArrowLeftRight,
  BarChart3,
  Plus,
  PlusCircle,
  Settings,
  Wallet,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ExpenseModal } from './components/ExpenseModal';
import { IncomeModal } from './components/IncomeModal';
import { JarFormModal } from './components/JarFormModal';
import { OfflineBanner } from './components/OfflineBanner';
import { PWAInstallButton } from './components/PWAInstallButton';
import { QuickAddSheet } from './components/QuickAddSheet';
import { TransferModal, type TransferPayload } from './components/TransferModal';
import { WelcomeScreen } from './components/WelcomeScreen';
import { createClassicStarterJars } from './constants/jars';
import {
  commitTransactionAndJars,
  deleteJarById,
  peekLocalData,
  removeTransactionAndRevertJars,
  replaceAllData,
  saveAllJars,
  saveJar,
  validateBackupPayload,
} from './db/indexedDb';
import {
  createCloudAccount,
  fetchCloudAccount,
  syncCommitTransactionAndJars,
  syncDeleteJar,
  syncDeleteTransactionAndRevertJars,
  syncReplaceAllData,
  syncSaveAllJars,
  syncSaveJar,
} from './firebase/cloudSync';
import { HistoryScreen } from './screens/HistoryScreen';
import { HomeScreen } from './screens/HomeScreen';
import { JarDetailScreen } from './screens/JarDetailScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { StatsScreen } from './screens/StatsScreen';
import type {
  AppTab,
  BackupPayload,
  IncomeAllocation,
  Jar,
  JarIconId,
  JarSubcategory,
  Transaction,
} from './types';
import { createId, getTodayISO, roundCents } from './utils/format';
import {
  applyCrossJarTransfer,
  applyExpenseToJar,
  applyIncomeToJar,
  applySubcategoryTransfer,
  hydrateAllJars,
  revertTransactionOnJars,
} from './utils/subcategories';
import {
  type AccountSession,
  clearSession,
  generateRecoveryCode,
  hashRecoveryCode,
  loadSavedSession,
  saveSession,
} from './utils/recoveryCode';

function sortTransactions(list: Transaction[]): Transaction[] {
  return [...list].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.createdAt - a.createdAt;
  });
}

function sortJars(list: Jar[]): Jar[] {
  return [...list].sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
}

function JarNavIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M8 4h8" />
      <path d="M9 4v2.5c-2 .8-3 2.5-3 4.8V17a4 4 0 0 0 4 4h4a4 4 0 0 0 4-4v-5.7c0-2.3-1-4-3-4.8V4" />
      <path d="M7.5 14h9" />
    </svg>
  );
}

const NAV_ITEMS: { id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Frascos', icon: JarNavIcon },
  { id: 'history', label: 'Movimientos', icon: ArrowLeftRight },
  { id: 'stats', label: 'Estadísticas', icon: BarChart3 },
  { id: 'settings', label: 'Ajustes', icon: Settings },
];

export default function App() {
  const [session, setSession] = useState<AccountSession | null>(() => loadSavedSession());
  const [awaitingCodeAck, setAwaitingCodeAck] = useState(false);
  const [existingLocalCount, setExistingLocalCount] = useState(0);
  const [syncing, setSyncing] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [jars, setJars] = useState<Jar[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [selectedJarId, setSelectedJarId] = useState<string | null>(null);

  // Toast feedback
  const [toast, setToast] = useState<string | null>(null);

  // Modals
  const [jarModalOpen, setJarModalOpen] = useState(false);
  const [editingJar, setEditingJar] = useState<Jar | null>(null);
  const [incomeModalOpen, setIncomeModalOpen] = useState(false);
  const [incomeModalMode, setIncomeModalMode] = useState<'income' | 'initial'>('income');
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [expenseDefaultJarId, setExpenseDefaultJarId] = useState<string | undefined>(undefined);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [transferDefaultFromId, setTransferDefaultFromId] = useState<string | undefined>(undefined);
  const [transferDefaultMode, setTransferDefaultMode] = useState<'jar' | 'subcategory'>('jar');

  // Confirmations
  const [jarToDelete, setJarToDelete] = useState<Jar | null>(null);
  const [txToDelete, setTxToDelete] = useState<Transaction | null>(null);
  const [pendingBackup, setPendingBackup] = useState<BackupPayload | null>(null);
  const [confirmLoadClassic, setConfirmLoadClassic] = useState(false);
  const [confirmResetAll, setConfirmResetAll] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2800);
  };

  // Initial boot: inspect local IndexedDB, and if a session is active, refresh from Firestore
  useEffect(() => {
    let active = true;

    async function boot() {
      try {
        const local = await peekLocalData();
        if (!active) return;
        setExistingLocalCount(local.jars.length + local.transactions.length);

        if (!session) {
          setLoading(false);
          return;
        }

        // One-time non-destructive migration for legacy subcategories missing independent `balance`
        const localHydrated = hydrateAllJars(local.jars);
        if (localHydrated.migratedJars.length > 0) {
          await saveAllJars(localHydrated.migratedJars);
        }

        // Paint instantly from local IndexedDB cache
        setJars(localHydrated.jars);
        setTransactions(local.transactions);
        setLoading(false);

        // Background pull from Firestore if online
        if (navigator.onLine) {
          setSyncing(true);
          try {
            const remote = await fetchCloudAccount(session.codeHash);
            if (!active) return;
            if (remote) {
              const remoteHydrated = hydrateAllJars(remote.jars);
              setJars(remoteHydrated.jars);
              setTransactions(remote.transactions);
              await replaceAllData(remoteHydrated.jars, remote.transactions);
              if (remoteHydrated.migratedJars.length > 0) {
                await syncSaveAllJars(session.codeHash, remoteHydrated.migratedJars);
              }
              if (remote.username !== session.username) {
                const updatedSession = { ...session, username: remote.username };
                saveSession(updatedSession);
                setSession(updatedSession);
              }
            }
          } catch {
            // Silently fall back to local cache when temporarily unreachable
          } finally {
            if (active) setSyncing(false);
          }
        }
      } catch (err) {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Error al cargar los datos.');
        setLoading(false);
      }
    }

    void boot();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const syncInBackground = async (task: Promise<void>) => {
    if (!session) return;
    setSyncing(true);
    try {
      await task;
    } catch {
      showToast('Guardado localmente. Se sincronizará cuando vuelva la conexión.');
    } finally {
      setSyncing(false);
    }
  };

  // --- Account onboarding & recovery ---
  const handleCreateAccount = async (username: string, migrateLocal: boolean) => {
    const code = generateRecoveryCode();
    const codeHash = await hashRecoveryCode(code);

    let initialJars: Jar[] = [];
    let initialTransactions: Transaction[] = [];

    if (migrateLocal) {
      const local = await peekLocalData();
      initialJars = local.jars.length > 0 ? local.jars : createClassicStarterJars();
      initialTransactions = local.transactions;
    } else {
      initialJars = createClassicStarterJars();
      initialTransactions = [];
    }

    await createCloudAccount(codeHash, username, initialJars, initialTransactions);
    await replaceAllData(initialJars, initialTransactions);

    const nextSession: AccountSession = { username, code, codeHash };
    saveSession(nextSession);
    setSession(nextSession);
    setJars(sortJars(initialJars));
    setTransactions(sortTransactions(initialTransactions));
    setAwaitingCodeAck(true);

    return { username, code };
  };

  const handleRecoverAccount = async (normalizedCode: string) => {
    const codeHash = await hashRecoveryCode(normalizedCode);
    const remote = await fetchCloudAccount(codeHash);
    if (!remote) {
      throw new Error('ACCOUNT_NOT_FOUND');
    }

    const remoteHydrated = hydrateAllJars(remote.jars);
    await replaceAllData(remoteHydrated.jars, remote.transactions);
    if (remoteHydrated.migratedJars.length > 0) {
      void syncInBackground(syncSaveAllJars(codeHash, remoteHydrated.migratedJars));
    }
    const recoveredSession: AccountSession = {
      username: remote.username,
      code: normalizedCode,
      codeHash,
    };
    saveSession(recoveredSession);
    setSession(recoveredSession);
    setJars(remoteHydrated.jars);
    setTransactions(remote.transactions);
    setActiveTab('home');
    setSelectedJarId(null);
    setAwaitingCodeAck(false);
    showToast(`¡Bienvenido de nuevo, ${remote.username}!`);
  };

  const handleSyncNow = async () => {
    if (!session) return;
    setSyncing(true);
    try {
      const remote = await fetchCloudAccount(session.codeHash);
      if (remote) {
        const remoteHydrated = hydrateAllJars(remote.jars);
        setJars(remoteHydrated.jars);
        setTransactions(remote.transactions);
        await replaceAllData(remoteHydrated.jars, remote.transactions);
        if (remoteHydrated.migratedJars.length > 0) {
          await syncSaveAllJars(session.codeHash, remoteHydrated.migratedJars);
        }
        showToast('Cuenta sincronizada con la nube.');
      } else {
        showToast('No se encontró la cuenta en la nube.');
      }
    } catch {
      showToast('No se pudo sincronizar. Verificá tu conexión.');
    } finally {
      setSyncing(false);
    }
  };

  const handleConfirmSignOut = async () => {
    clearSession();
    await replaceAllData([], []);
    setSession(null);
    setAwaitingCodeAck(false);
    setExistingLocalCount(0);
    setJars([]);
    setTransactions([]);
    setSelectedJarId(null);
    setActiveTab('home');
    setConfirmSignOut(false);
    showToast('Sesión cerrada.');
  };

  const selectedJar = useMemo(
    () => (selectedJarId ? jars.find((j) => j.id === selectedJarId) ?? null : null),
    [jars, selectedJarId]
  );

  const maxPositiveBalance = useMemo(
    () => Math.max(0, ...jars.map((j) => j.balance)),
    [jars]
  );

  // --- Jar handlers ---
  const handleSaveJar = async (
    data: { name: string; icon: JarIconId; color: string; percentage: number },
    existingId?: string
  ) => {
    if (existingId) {
      const target = jars.find((j) => j.id === existingId);
      if (!target) return;
      const updated: Jar = { ...target, ...data };
      await saveJar(updated);
      setJars((prev) => sortJars(prev.map((j) => (j.id === existingId ? updated : j))));
      if (session) void syncInBackground(syncSaveJar(session.codeHash, updated, false));
      showToast(`Frasco «${data.name}» actualizado.`);
    } else {
      const maxOrder = jars.reduce((acc, j) => Math.max(acc, j.order), -1);
      const created: Jar = {
        id: createId('jar'),
        name: data.name,
        icon: data.icon,
        color: data.color,
        percentage: data.percentage,
        balance: 0,
        createdAt: Date.now(),
        order: maxOrder + 1,
      };
      await saveJar(created);
      setJars((prev) => sortJars([...prev, created]));
      if (session) void syncInBackground(syncSaveJar(session.codeHash, created, true));
      showToast(`Frasco «${data.name}» creado.`);
    }
  };

  const handleSaveSubcategories = async (jarId: string, subcategories: JarSubcategory[]) => {
    const target = jars.find((j) => j.id === jarId);
    if (!target) return;
    const updated: Jar = { ...target, subcategories };
    await saveJar(updated);
    setJars((prev) => sortJars(prev.map((j) => (j.id === jarId ? updated : j))));
    if (session) void syncInBackground(syncSaveJar(session.codeHash, updated, false));
    showToast(
      subcategories.length > 0
        ? `Subcategorías de «${target.name}» guardadas.`
        : `Subcategorías eliminadas de «${target.name}».`
    );
  };

  const handleConfirmDeleteJar = async () => {
    if (!jarToDelete) return;
    const deletedId = jarToDelete.id;
    const deletedName = jarToDelete.name;
    await deleteJarById(deletedId);
    setJars((prev) => prev.filter((j) => j.id !== deletedId));
    if (selectedJarId === deletedId) setSelectedJarId(null);
    if (session) void syncInBackground(syncDeleteJar(session.codeHash, deletedId));
    showToast(`Frasco «${deletedName}» eliminado.`);
    setJarToDelete(null);
  };

  // --- Income / Initial balance handler ---
  const handleConfirmIncome = async (payload: {
    mode: 'income' | 'initial';
    amount: number;
    description: string;
    date: string;
    category?: string;
    allocations: IncomeAllocation[];
    saveAsDefault: boolean;
  }) => {
    const allocMap = new Map(payload.allocations.map((a) => [a.jarId, a]));
    const enrichedAllocations: IncomeAllocation[] = [];

    const updatedJars = jars.map((jar) => {
      const alloc = allocMap.get(jar.id);
      if (!alloc) return jar;
      const { updatedJar, subcategoryAllocations } = applyIncomeToJar(jar, alloc.amount);
      enrichedAllocations.push({
        ...alloc,
        ...(subcategoryAllocations && subcategoryAllocations.length > 0
          ? { subcategoryAllocations }
          : {}),
      });
      return {
        ...updatedJar,
        percentage: payload.saveAsDefault ? alloc.percentage : jar.percentage,
      };
    });

    const tx: Transaction = {
      id: createId('tx'),
      type: payload.mode,
      amount: roundCents(payload.amount),
      date: payload.date,
      createdAt: Date.now(),
      description: payload.description,
      category: payload.category,
      allocations: enrichedAllocations,
    };

    await commitTransactionAndJars(tx, updatedJars);
    setJars(sortJars(updatedJars));
    setTransactions((prev) => sortTransactions([tx, ...prev]));
    if (session) void syncInBackground(syncCommitTransactionAndJars(session.codeHash, tx, updatedJars));
    showToast(
      payload.mode === 'initial'
        ? 'Dinero actual distribuido entre tus frascos.'
        : 'Ingreso registrado y distribuido.'
    );
  };

  // --- Expense handler (strictly deducts ONLY from selected jar and subcategory) ---
  const handleConfirmExpense = async (payload: {
    jarId: string;
    subcategoryId?: string;
    amount: number;
    description: string;
    date: string;
    category?: string;
  }) => {
    const targetJar = jars.find((j) => j.id === payload.jarId);
    if (!targetJar) return;

    const selectedSub = payload.subcategoryId
      ? targetJar.subcategories?.find((s) => s.id === payload.subcategoryId)
      : undefined;

    const updatedJar = applyExpenseToJar(targetJar, payload.amount, selectedSub?.id);
    const updatedJars = jars.map((j) => (j.id === targetJar.id ? updatedJar : j));

    const tx: Transaction = {
      id: createId('tx'),
      type: 'expense',
      amount: roundCents(payload.amount),
      date: payload.date,
      createdAt: Date.now(),
      description: payload.description,
      category: payload.category,
      jarId: targetJar.id,
      jarName: targetJar.name,
      ...(selectedSub ? { subcategoryId: selectedSub.id, subcategoryName: selectedSub.name } : {}),
    };

    await commitTransactionAndJars(tx, [updatedJar]);
    setJars(sortJars(updatedJars));
    setTransactions((prev) => sortTransactions([tx, ...prev]));
    if (session) void syncInBackground(syncCommitTransactionAndJars(session.codeHash, tx, [updatedJar]));
    showToast(
      selectedSub
        ? `Gasto descontado de «${selectedSub.name}».`
        : `Gasto descontado de «${targetJar.name}».`
    );
  };

  // --- Transfer handler (supports manual intra-jar subcategory transfers & cross-jar transfers) ---
  const handleConfirmTransfer = async (payload: TransferPayload) => {
    if (payload.mode === 'subcategory' && payload.fromSubcategoryId && payload.toSubcategoryId) {
      const parentJar = jars.find((j) => j.id === payload.fromJarId);
      if (!parentJar) return;
      const fromSub = parentJar.subcategories?.find((s) => s.id === payload.fromSubcategoryId);
      const toSub = parentJar.subcategories?.find((s) => s.id === payload.toSubcategoryId);
      if (!fromSub || !toSub) return;

      const updatedJar = applySubcategoryTransfer(
        parentJar,
        fromSub.id,
        toSub.id,
        payload.amount
      );
      const updatedJars = jars.map((j) => (j.id === updatedJar.id ? updatedJar : j));

      const tx: Transaction = {
        id: createId('tx'),
        type: 'transfer',
        amount: roundCents(payload.amount),
        date: payload.date,
        createdAt: Date.now(),
        description: payload.description,
        fromJarId: parentJar.id,
        fromJarName: parentJar.name,
        toJarId: parentJar.id,
        toJarName: parentJar.name,
        fromSubcategoryId: fromSub.id,
        fromSubcategoryName: fromSub.name,
        toSubcategoryId: toSub.id,
        toSubcategoryName: toSub.name,
      };

      await commitTransactionAndJars(tx, [updatedJar]);
      setJars(sortJars(updatedJars));
      setTransactions((prev) => sortTransactions([tx, ...prev]));
      if (session) {
        void syncInBackground(syncCommitTransactionAndJars(session.codeHash, tx, [updatedJar]));
      }
      showToast(`Transferido de «${fromSub.name}» a «${toSub.name}».`);
      return;
    }

    const fromJar = jars.find((j) => j.id === payload.fromJarId);
    const toJar = jars.find((j) => j.id === payload.toJarId);
    if (!fromJar || !toJar) return;

    const fromSub = payload.fromSubcategoryId
      ? fromJar.subcategories?.find((s) => s.id === payload.fromSubcategoryId)
      : undefined;
    const toSub = payload.toSubcategoryId
      ? toJar.subcategories?.find((s) => s.id === payload.toSubcategoryId)
      : undefined;

    const { updatedFrom, updatedTo } = applyCrossJarTransfer(
      fromJar,
      toJar,
      payload.amount,
      fromSub?.id,
      toSub?.id
    );
    const updatedJars = jars.map((j) =>
      j.id === updatedFrom.id ? updatedFrom : j.id === updatedTo.id ? updatedTo : j
    );

    const tx: Transaction = {
      id: createId('tx'),
      type: 'transfer',
      amount: roundCents(payload.amount),
      date: payload.date,
      createdAt: Date.now(),
      description: payload.description,
      fromJarId: fromJar.id,
      fromJarName: fromJar.name,
      toJarId: toJar.id,
      toJarName: toJar.name,
      ...(fromSub ? { fromSubcategoryId: fromSub.id, fromSubcategoryName: fromSub.name } : {}),
      ...(toSub ? { toSubcategoryId: toSub.id, toSubcategoryName: toSub.name } : {}),
    };

    await commitTransactionAndJars(tx, [updatedFrom, updatedTo]);
    setJars(sortJars(updatedJars));
    setTransactions((prev) => sortTransactions([tx, ...prev]));
    if (session) {
      void syncInBackground(syncCommitTransactionAndJars(session.codeHash, tx, [updatedFrom, updatedTo]));
    }
    showToast('Transferencia realizada.');
  };

  // --- Delete transaction & revert balances strictly ---
  const handleConfirmDeleteTransaction = async () => {
    if (!txToDelete) return;
    const { nextJars, touchedJars } = revertTransactionOnJars(jars, txToDelete);

    const deletedId = txToDelete.id;
    await removeTransactionAndRevertJars(deletedId, touchedJars);
    setJars(sortJars(nextJars));
    setTransactions((prev) => prev.filter((t) => t.id !== deletedId));
    if (session) {
      void syncInBackground(syncDeleteTransactionAndRevertJars(session.codeHash, deletedId, touchedJars));
    }
    showToast('Movimiento eliminado y saldos actualizados.');
    setTxToDelete(null);
  };

  // --- Distribution settings handler ---
  const handleSaveDistribution = async (percentages: Record<string, number>) => {
    const updatedJars = jars.map((jar) => ({
      ...jar,
      percentage: percentages[jar.id] ?? jar.percentage,
    }));
    await saveAllJars(updatedJars);
    setJars(sortJars(updatedJars));
    if (session) void syncInBackground(syncSaveAllJars(session.codeHash, updatedJars));
    showToast('Distribución habitual actualizada.');
  };

  // --- Backup export/import ---
  const handleExportBackup = () => {
    const payload: BackupPayload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      app: 'Frascos',
      jars,
      transactions,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `frascos-respaldo-${getTodayISO()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast('Respaldo JSON descargado.');
  };

  const handleImportBackupFile = async (file: File): Promise<BackupPayload | null> => {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const validated = validateBackupPayload(parsed);
    setPendingBackup(validated);
    return validated;
  };

  const handleConfirmImportBackup = async () => {
    if (!pendingBackup) return;
    const hydrated = hydrateAllJars(sortJars(pendingBackup.jars));
    const sortedTx = sortTransactions(pendingBackup.transactions);
    await replaceAllData(hydrated.jars, sortedTx);
    setJars(hydrated.jars);
    setTransactions(sortedTx);
    if (session) void syncInBackground(syncReplaceAllData(session.codeHash, hydrated.jars, sortedTx));
    setSelectedJarId(null);
    setPendingBackup(null);
    setActiveTab('home');
    showToast('Respaldo importado correctamente.');
  };

  const handleConfirmLoadClassic = async () => {
    const classic = createClassicStarterJars();
    await replaceAllData(classic, []);
    setJars(classic);
    setTransactions([]);
    if (session) void syncInBackground(syncReplaceAllData(session.codeHash, classic, []));
    setSelectedJarId(null);
    setConfirmLoadClassic(false);
    setActiveTab('home');
    showToast('Se cargaron los 6 frascos clásicos.');
  };

  const handleConfirmResetAll = async () => {
    await replaceAllData([], []);
    setJars([]);
    setTransactions([]);
    if (session) void syncInBackground(syncReplaceAllData(session.codeHash, [], []));
    setSelectedJarId(null);
    setConfirmResetAll(false);
    setActiveTab('home');
    showToast('Todos los datos fueron borrados.');
  };

  const navigateTab = (tab: AppTab) => {
    setActiveTab(tab);
    setSelectedJarId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Show Welcome / Start Screen when signed out OR waiting for user to acknowledge their new recovery code
  if (!loading && (!session || awaitingCodeAck)) {
    return (
      <>
        <OfflineBanner />
        <WelcomeScreen
          existingLocalCount={existingLocalCount}
          onCreateAccount={handleCreateAccount}
          onRecoverAccount={handleRecoverAccount}
          onEnterApp={() => {
            setAwaitingCodeAck(false);
            setActiveTab('home');
            setSelectedJarId(null);
          }}
        />
      </>
    );
  }

  return (
    <div className="min-h-dvh bg-[#0B0D14] text-[#F2F4F8] flex flex-col lg:flex-row">
      <OfflineBanner />

      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-[#0F121B] border-r border-white/8 px-4 py-6 z-30">
        <button
          type="button"
          onClick={() => navigateTab('home')}
          className="flex items-center gap-3 px-2 mb-8 text-left focus-visible:outline-2 focus-visible:outline-indigo-400 rounded-xl"
        >
          <img src="/icon.svg" alt="" className="w-9 h-9 rounded-xl shrink-0" />
          <span className="text-xl font-bold tracking-tight text-[#F2F4F8]">Frascos</span>
        </button>

        <nav aria-label="Navegación principal" className="space-y-1 flex-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTab(item.id)}
                className={`w-full min-h-[44px] flex items-center gap-3 px-3 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-indigo-500/18 text-indigo-200'
                    : 'text-[#98A0B3] hover:text-[#F2F4F8] hover:bg-white/5'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="space-y-2.5 pt-4 border-t border-white/8">
          <button
            type="button"
            onClick={() => setQuickAddOpen(true)}
            className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 rounded-xl bg-[#6C5CE7] hover:bg-[#7B6CF0] text-white text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" strokeWidth={2.5} />
            <span>Añadir movimiento</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIncomeModalMode('initial');
              setIncomeModalOpen(true);
            }}
            className="w-full min-h-[40px] flex items-center justify-center gap-2 px-3 rounded-xl bg-teal-500/10 hover:bg-teal-500/18 border border-teal-400/20 text-teal-300 text-xs font-medium transition-colors whitespace-nowrap"
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>Añadir dinero actual</span>
          </button>
          <PWAInstallButton compact />
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-dvh">
        {/* Compact Mobile Header */}
        <header className="lg:hidden sticky top-0 z-20 flex items-center justify-between gap-3 px-4 h-14 pt-safe bg-[#0B0D14]/88 backdrop-blur-md border-b border-white/[0.06]">
          <button
            type="button"
            onClick={() => navigateTab('home')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <img src="/icon.svg" alt="" className="w-7 h-7 rounded-lg" />
            <span className="text-base font-bold tracking-tight text-[#F2F4F8]">Frascos</span>
          </button>
          <PWAInstallButton compact />
        </header>

        <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 pb-36 lg:pb-10">
          {loading ? (
            <div className="space-y-4 animate-pulse">
              <div className="h-36 rounded-2xl bg-white/[0.04]" />
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5">
                <div className="h-44 rounded-2xl bg-white/[0.04]" />
                <div className="h-44 rounded-2xl bg-white/[0.04]" />
                <div className="h-44 rounded-2xl bg-white/[0.04]" />
              </div>
            </div>
          ) : loadError ? (
            <div className="rounded-2xl bg-rose-500/10 border border-rose-500/25 p-6 text-center">
              <p className="text-sm font-medium text-rose-300">{loadError}</p>
            </div>
          ) : activeTab === 'home' && selectedJar ? (
            <JarDetailScreen
              jar={selectedJar}
              transactions={transactions}
              allJarsTotalPositive={maxPositiveBalance}
              canTransfer={jars.length >= 2}
              onBack={() => setSelectedJarId(null)}
              onEdit={() => {
                setEditingJar(selectedJar);
                setJarModalOpen(true);
              }}
              onDelete={() => setJarToDelete(selectedJar)}
              onAddExpense={() => {
                setExpenseDefaultJarId(selectedJar.id);
                setExpenseModalOpen(true);
              }}
              onTransfer={() => {
                setTransferDefaultFromId(selectedJar.id);
                setTransferDefaultMode('jar');
                setTransferModalOpen(true);
              }}
              onTransferSubcategories={() => {
                setTransferDefaultFromId(selectedJar.id);
                setTransferDefaultMode('subcategory');
                setTransferModalOpen(true);
              }}
              onDeleteTransaction={(tx) => setTxToDelete(tx)}
              onSaveSubcategories={(subs) => void handleSaveSubcategories(selectedJar.id, subs)}
            />
          ) : activeTab === 'home' ? (
            <HomeScreen
              username={session?.username}
              jars={jars}
              transactions={transactions}
              onAddIncome={() => {
                setIncomeModalMode('income');
                setIncomeModalOpen(true);
              }}
              onAddInitialMoney={() => {
                setIncomeModalMode('initial');
                setIncomeModalOpen(true);
              }}
              onAddExpense={() => {
                setExpenseDefaultJarId(undefined);
                setExpenseModalOpen(true);
              }}
              onTransfer={() => {
                setTransferDefaultFromId(undefined);
                setTransferDefaultMode('jar');
                setTransferModalOpen(true);
              }}
              onQuickAdd={() => setQuickAddOpen(true)}
              onCreateJar={() => {
                setEditingJar(null);
                setJarModalOpen(true);
              }}
              onEditJar={(jar) => {
                setEditingJar(jar);
                setJarModalOpen(true);
              }}
              onDeleteJar={(jar) => setJarToDelete(jar)}
              onOpenJar={(jar) => {
                setSelectedJarId(jar.id);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onGoToDistribution={() => navigateTab('settings')}
            />
          ) : activeTab === 'history' ? (
            <HistoryScreen
              transactions={transactions}
              onDeleteTransaction={(tx) => setTxToDelete(tx)}
              onAddIncome={() => {
                setIncomeModalMode('income');
                setIncomeModalOpen(true);
              }}
            />
          ) : activeTab === 'stats' ? (
            <StatsScreen jars={jars} transactions={transactions} />
          ) : (
            <SettingsScreen
              session={session}
              syncing={syncing}
              onSyncNow={() => void handleSyncNow()}
              onSignOut={() => setConfirmSignOut(true)}
              jars={jars}
              onSaveDistribution={handleSaveDistribution}
              onExportBackup={handleExportBackup}
              onImportBackupFile={handleImportBackupFile}
              onLoadClassicJars={() => {
                if (jars.length === 0 && transactions.length === 0) {
                  void handleConfirmLoadClassic();
                } else {
                  setConfirmLoadClassic(true);
                }
              }}
              onResetAllData={() => setConfirmResetAll(true)}
              onCreateJar={() => {
                setEditingJar(null);
                setJarModalOpen(true);
              }}
            />
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar matching attached mockup */}
      <nav
        aria-label="Navegación inferior"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#0F121B]/95 backdrop-blur-md border-t border-white/8 pb-safe"
      >
        <div className="grid grid-cols-5 h-16 items-center px-1">
          {[NAV_ITEMS[0], NAV_ITEMS[1]].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors ${
                  active ? 'text-[#F2F4F8]' : 'text-[#7D8599] hover:text-[#D2D7E3]'
                }`}
              >
                <span
                  className={`px-3.5 py-1 rounded-full transition-colors ${
                    active ? 'bg-indigo-400/20 text-[#F2F4F8]' : ''
                  }`}
                >
                  <Icon className="w-[19px] h-[19px]" />
                </span>
                <span className="text-[10px] font-medium tracking-tight truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setQuickAddOpen(true)}
            aria-label="Añadir movimiento"
            className="flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[#B8C0D4] hover:text-white transition-colors"
          >
            <span className="px-2 py-0.5">
              <PlusCircle className="w-[22px] h-[22px]" />
            </span>
            <span className="text-[10px] font-medium tracking-tight">Añadir</span>
          </button>

          {[NAV_ITEMS[2], NAV_ITEMS[3]].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors ${
                  active ? 'text-[#F2F4F8]' : 'text-[#7D8599] hover:text-[#D2D7E3]'
                }`}
              >
                <span
                  className={`px-3.5 py-1 rounded-full transition-colors ${
                    active ? 'bg-indigo-400/20 text-[#F2F4F8]' : ''
                  }`}
                >
                  <Icon className="w-[19px] h-[19px]" />
                </span>
                <span className="text-[10px] font-medium tracking-tight truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Quick Add Sheet */}
      <QuickAddSheet
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        canTransfer={jars.length >= 2 || jars.some((j) => (j.subcategories?.length ?? 0) >= 2)}
        onAddIncome={() => {
          setIncomeModalMode('income');
          setIncomeModalOpen(true);
        }}
        onAddInitialMoney={() => {
          setIncomeModalMode('initial');
          setIncomeModalOpen(true);
        }}
        onAddExpense={() => {
          setExpenseDefaultJarId(undefined);
          setExpenseModalOpen(true);
        }}
        onTransfer={() => {
          setTransferDefaultFromId(undefined);
          setTransferDefaultMode(jars.length >= 2 ? 'jar' : 'subcategory');
          setTransferModalOpen(true);
        }}
      />

      {/* Modals */}
      <JarFormModal
        open={jarModalOpen}
        onClose={() => {
          setJarModalOpen(false);
          setEditingJar(null);
        }}
        editingJar={editingJar}
        onSave={handleSaveJar}
      />

      <IncomeModal
        open={incomeModalOpen}
        onClose={() => setIncomeModalOpen(false)}
        jars={jars}
        mode={incomeModalMode}
        onConfirm={handleConfirmIncome}
        onCreateFirstJar={() => {
          setEditingJar(null);
          setJarModalOpen(true);
        }}
      />

      <ExpenseModal
        open={expenseModalOpen}
        onClose={() => setExpenseModalOpen(false)}
        jars={jars}
        defaultJarId={expenseDefaultJarId}
        onConfirm={handleConfirmExpense}
      />

      <TransferModal
        open={transferModalOpen}
        onClose={() => setTransferModalOpen(false)}
        jars={jars}
        defaultFromJarId={transferDefaultFromId}
        defaultMode={transferDefaultMode}
        onConfirm={handleConfirmTransfer}
      />

      {/* Confirmations */}
      <ConfirmDialog
        open={Boolean(jarToDelete)}
        title="Eliminar frasco"
        description={
          jarToDelete
            ? `¿Seguro que querés eliminar «${jarToDelete.name}»? El historial de movimientos previos se conservará, pero el saldo actual del frasco dejará de figurar en tus frascos.`
            : ''
        }
        confirmLabel="Eliminar"
        variant="danger"
        onConfirm={() => void handleConfirmDeleteJar()}
        onCancel={() => setJarToDelete(null)}
      />

      <ConfirmDialog
        open={Boolean(txToDelete)}
        title="Eliminar movimiento"
        description="Si eliminás este movimiento, los saldos de los frascos involucrados se revertirán automáticamente."
        confirmLabel="Eliminar"
        variant="danger"
        onConfirm={() => void handleConfirmDeleteTransaction()}
        onCancel={() => setTxToDelete(null)}
      />

      <ConfirmDialog
        open={Boolean(pendingBackup)}
        title="Importar respaldo JSON"
        description={
          pendingBackup
            ? `El archivo contiene ${pendingBackup.jars.length} ${
                pendingBackup.jars.length === 1 ? 'frasco' : 'frascos'
              } y ${pendingBackup.transactions.length} ${
                pendingBackup.transactions.length === 1 ? 'movimiento' : 'movimientos'
              }. Al confirmar se reemplazarán los datos actuales.`
            : ''
        }
        confirmLabel="Importar"
        variant="warning"
        onConfirm={() => void handleConfirmImportBackup()}
        onCancel={() => setPendingBackup(null)}
      />

      <ConfirmDialog
        open={confirmLoadClassic}
        title="Cargar 6 frascos clásicos"
        description="Se reemplazarán los frascos y movimientos actuales por la estructura clásica de 6 frascos con saldo $ 0,00."
        confirmLabel="Cargar"
        variant="warning"
        onConfirm={() => void handleConfirmLoadClassic()}
        onCancel={() => setConfirmLoadClassic(false)}
      />

      <ConfirmDialog
        open={confirmResetAll}
        title="Borrar todos los datos"
        description="Esta acción eliminará todos tus frascos, saldos e historial de esta cuenta. Te recomendamos exportar un respaldo JSON antes."
        confirmLabel="Borrar todo"
        variant="danger"
        onConfirm={() => void handleConfirmResetAll()}
        onCancel={() => setConfirmResetAll(false)}
      />

      <ConfirmDialog
        open={confirmSignOut}
        title="Cerrar sesión"
        description="Antes de salir, asegurate de haber guardado tu código de recuperación. Lo vas a necesitar en «Tengo un código» para volver a abrir tu cuenta desde este u otro dispositivo."
        confirmLabel="Cerrar sesión"
        variant="warning"
        onConfirm={() => void handleConfirmSignOut()}
        onCancel={() => setConfirmSignOut(false)}
      />

      {/* Transient toast notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#171B2A] border border-indigo-400/30 text-sm font-medium text-[#F2F4F8] shadow-xl shadow-black/50 whitespace-nowrap animate-fade-in"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
