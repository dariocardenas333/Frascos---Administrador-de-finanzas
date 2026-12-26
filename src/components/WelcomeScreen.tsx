import {
  AlertTriangle,
  ArrowRight,
  Check,
  Copy,
  Download,
  KeyRound,
  Loader2,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useState } from 'react';
import { normalizeRecoveryCode } from '../utils/recoveryCode';
import { JarVisual } from './JarVisual';
import { PWAInstallButton } from './PWAInstallButton';

interface CreatedAccountInfo {
  username: string;
  code: string;
}

interface WelcomeScreenProps {
  existingLocalCount: number;
  onCreateAccount: (username: string, migrateLocal: boolean) => Promise<CreatedAccountInfo>;
  onRecoverAccount: (normalizedCode: string) => Promise<void>;
  onEnterApp: () => void;
}

export function WelcomeScreen({
  existingLocalCount,
  onCreateAccount,
  onRecoverAccount,
  onEnterApp,
}: WelcomeScreenProps) {
  const [mode, setMode] = useState<'create' | 'recover'>('create');
  const [username, setUsername] = useState('');
  const [migrateLocal, setMigrateLocal] = useState(existingLocalCount > 0);
  const [codeInput, setCodeInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Revealed newly-created account code state
  const [createdInfo, setCreatedInfo] = useState<CreatedAccountInfo | null>(null);
  const [copied, setCopied] = useState(false);
  const [savedConfirmed, setSavedConfirmed] = useState(false);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = username.trim();
    if (trimmed.length < 2) {
      setError('Ingresá un nombre de usuario de al menos 2 caracteres.');
      return;
    }
    if (trimmed.length > 30) {
      setError('El nombre de usuario puede tener hasta 30 caracteres.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const info = await onCreateAccount(trimmed, migrateLocal && existingLocalCount > 0);
      setCreatedInfo(info);
    } catch (err) {
      setError(
        err instanceof Error && err.message.includes('offline')
          ? 'Necesitás conexión a internet para crear tu cuenta en la nube.'
          : 'No pudimos crear tu cuenta en este momento. Verificá tu conexión e intentá nuevamente.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRecoverSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeRecoveryCode(codeInput);
    if (!normalized) {
      setError('El código no tiene un formato válido (ej.: FRAS-8K4M-P2XW-9Q7R-6N3T).');
      return;
    }
    setError('');
    setBusy(true);
    try {
      await onRecoverAccount(normalized);
    } catch (err) {
      if (err instanceof Error && err.message === 'ACCOUNT_NOT_FOUND') {
        setError('No encontramos ninguna cuenta asociada a ese código. Revisá que esté bien escrito.');
      } else if (err instanceof Error && err.message.includes('offline')) {
        setError('Necesitás conexión a internet para recuperar tu cuenta.');
      } else {
        setError('No pudimos verificar el código en este momento. Intentá nuevamente.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCopyCode = async () => {
    if (!createdInfo) return;
    try {
      await navigator.clipboard.writeText(createdInfo.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadTxt = () => {
    if (!createdInfo) return;
    const text = [
      'Frascos — Comprobante de cuenta',
      '================================',
      `Usuario: ${createdInfo.username}`,
      `Código de recuperación: ${createdInfo.code}`,
      '',
      'Guardá este código en un lugar seguro.',
      'Es la única llave para recuperar tu cuenta si cerrás sesión o cambiás de dispositivo.',
    ].join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `frascos-codigo-${createdInfo.username.toLowerCase().replace(/\s+/g, '-')}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  // --- Step 2: Code reveal confirmation screen ---
  if (createdInfo) {
    return (
      <div className="min-h-dvh bg-[#0B0D14] text-[#F2F4F8] flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center space-y-2">
            <div className="flex justify-center">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-400/25 flex items-center justify-center text-emerald-400">
                <ShieldCheck className="w-7 h-7" />
              </div>
            </div>
            <h1 className="text-2xl font-bold tracking-tight">Tu cuenta está lista, {createdInfo.username}</h1>
            <p className="text-sm text-[#98A0B3]">
              Este es tu código único de recuperación. Guardalo ahora para poder abrir tus frascos desde cualquier dispositivo.
            </p>
          </div>

          <div className="hero-balance-card rounded-2xl border border-indigo-400/25 p-5 space-y-4">
            <p className="text-[11px] font-medium text-[#98A0B3] text-center">
              Código de recuperación
            </p>
            <div className="rounded-xl bg-[#0B0D14]/90 border border-white/10 px-4 py-3.5 text-center select-all">
              <p className="text-base sm:text-lg font-mono font-bold tracking-wider text-emerald-300 break-all">
                {createdInfo.code}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => void handleCopyCode()}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-3 rounded-xl bg-white/8 hover:bg-white/14 text-xs font-semibold text-[#F2F4F8] transition-colors"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400" />
                    <span className="text-emerald-300">Copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Copiar código</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleDownloadTxt}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-3 rounded-xl bg-white/8 hover:bg-white/14 text-xs font-semibold text-[#F2F4F8] transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Guardar archivo</span>
              </button>
            </div>

            <div className="flex items-start gap-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 p-3 text-xs text-amber-200 leading-relaxed">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                No compartas este código con nadie. Si lo perdés, no podremos recuperar tu cuenta porque no usamos correo ni contraseña.
              </span>
            </div>
          </div>

          <div className="space-y-3">
            <label className="flex items-center gap-3 px-2 py-1 text-xs text-[#C5CBD9] cursor-pointer select-none min-h-[40px]">
              <input
                type="checkbox"
                checked={savedConfirmed}
                onChange={(e) => setSavedConfirmed(e.target.checked)}
                className="w-4 h-4 rounded accent-emerald-500 shrink-0"
              />
              <span>Ya guardé mi código de recuperación en un lugar seguro</span>
            </label>

            <button
              type="button"
              disabled={!savedConfirmed}
              onClick={onEnterApp}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-white/10 disabled:text-[#687086] disabled:cursor-not-allowed text-[#05140E] text-sm font-semibold transition-colors"
            >
              <span>Entrar a mis frascos</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- Step 1: Welcome / Create or Recover ---
  return (
    <div className="min-h-dvh bg-[#0B0D14] text-[#F2F4F8] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md space-y-6">
        {/* Glowing brand header */}
        <div className="text-center space-y-3">
          <div className="flex justify-center">
            <JarVisual color="#10B981" icon="piggy-bank" fillRatio={0.68} size="md" />
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-[#F2F4F8]">Frascos</h1>
            <p className="text-sm text-[#98A0B3] mt-1 leading-relaxed">
              Organizá tu dinero con el método de los frascos y accedé desde cualquier dispositivo con tu código personal.
            </p>
          </div>
        </div>

        {/* Mode switcher: Create account vs Tengo un código */}
        <div className="rounded-2xl bg-[#12151E] border border-white/10 p-5 space-y-5 shadow-2xl shadow-black/40">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0B0D14] border border-white/8">
            <button
              type="button"
              onClick={() => {
                setMode('create');
                setError('');
              }}
              className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'create'
                  ? 'bg-[#6C5CE7] text-white'
                  : 'text-[#98A0B3] hover:text-[#F2F4F8]'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5 shrink-0" />
              <span>Crear cuenta</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMode('recover');
                setError('');
              }}
              className={`min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                mode === 'recover'
                  ? 'bg-[#6C5CE7] text-white'
                  : 'text-[#98A0B3] hover:text-[#F2F4F8]'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5 shrink-0" />
              <span>Tengo un código</span>
            </button>
          </div>

          {mode === 'create' ? (
            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div>
                <label htmlFor="welcome-username" className="block text-xs font-medium text-[#98A0B3] mb-1.5">
                  Elegí tu nombre de usuario
                </label>
                <input
                  id="welcome-username"
                  type="text"
                  autoFocus
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Ej.: Diego, Camila..."
                  maxLength={30}
                  className="w-full min-h-[48px] px-3.5 rounded-xl bg-[#0D1018] border border-white/12 text-sm text-[#F2F4F8] placeholder:text-[#5B637A] focus:outline-none focus:border-indigo-400 transition-colors"
                />
                <p className="text-[11px] text-[#7C849B] mt-1.5">
                  Sin correo ni contraseña. La app te generará un código único para recuperar tu cuenta cuando lo necesites.
                </p>
              </div>

              {existingLocalCount > 0 && (
                <label className="flex items-start gap-2.5 rounded-xl bg-emerald-500/8 border border-emerald-500/20 p-3 text-xs text-emerald-200 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={migrateLocal}
                    onChange={(e) => setMigrateLocal(e.target.checked)}
                    className="w-4 h-4 mt-0.5 rounded accent-emerald-500 shrink-0"
                  />
                  <span>
                    Incluir mis frascos y movimientos actuales ({existingLocalCount}{' '}
                    {existingLocalCount === 1 ? 'registro' : 'registros'}) en esta nueva cuenta.
                  </span>
                </label>
              )}

              {error && (
                <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl px-3 py-2.5">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-[#05140E] text-sm font-semibold transition-colors"
              >
                {busy ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Creando cuenta...</span>
                  </>
                ) : (
                  <>
                    <span>Crear cuenta y generar código</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRecoverSubmit} className="space-y-4">
              <div>
                <label htmlFor="recover-code" className="block text-xs font-medium text-[#98A0B3] mb-1.5">
                  Código de recuperación
                </label>
                <input
                  id="recover-code"
                  type="text"
                  autoFocus
                  value={codeInput}
                  onChange={(e) => {
                    setCodeInput(e.target.value.toUpperCase());
                    if (error) setError('');
                  }}
                  placeholder="FRAS-8K4M-P2XW-9Q7R-6N3T"
                  className="w-full min-h-[48px] px-3.5 rounded-xl bg-[#0D1018] border border-white/12 text-sm font-mono tracking-wider text-[#F2F4F8] placeholder:text-[#4B5368] focus:outline-none focus:border-indigo-400 transition-colors"
                />
                <p className="text-[11px] text-[#7C849B] mt-1.5">
                  Pegá o escribí el código que guardaste al crear tu cuenta para recuperar todos tus frascos y movimientos.
                </p>
              </div>

              {error && (
                <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl px-3 py-2.5">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 rounded-xl bg-[#6C5CE7] hover:bg-[#7B6CF0] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
              >
                {busy ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Buscando cuenta...</span>
                  </>
                ) : (
                  <>
                    <KeyRound className="w-4 h-4" />
                    <span>Recuperar cuenta</span>
                  </>
                )}
              </button>
            </form>
          )}
        </div>

        {/* Subtle PWA install trigger right on welcome screen */}
        <div className="flex justify-center">
          <PWAInstallButton compact />
        </div>
      </div>
    </div>
  );
}
