import {
  AlertTriangle,
  CheckCircle2,
  Download,
  RefreshCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { JarIcon } from '../components/JarIcon';
import { PWAInstallButton } from '../components/PWAInstallButton';
import type { BackupPayload, Jar } from '../types';
import { formatPercent, roundPct } from '../utils/format';

interface SettingsScreenProps {
  jars: Jar[];
  onSaveDistribution: (percentages: Record<string, number>) => void;
  onExportBackup: () => void;
  onImportBackupFile: (file: File) => Promise<BackupPayload | null>;
  onLoadClassicJars: () => void;
  onResetAllData: () => void;
  onCreateJar: () => void;
}

export function SettingsScreen({
  jars,
  onSaveDistribution,
  onExportBackup,
  onImportBackupFile,
  onLoadClassicJars,
  onResetAllData,
  onCreateJar,
}: SettingsScreenProps) {
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [importError, setImportError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const map: Record<string, string> = {};
    for (const jar of jars) {
      map[jar.id] = String(jar.percentage).replace('.', ',');
    }
    setInputs(map);
  }, [jars]);

  const numericMap = useMemo(() => {
    const out: Record<string, number> = {};
    for (const jar of jars) {
      const raw = (inputs[jar.id] ?? '').trim().replace(',', '.');
      const val = raw === '' ? 0 : Number.parseFloat(raw);
      out[jar.id] = Number.isFinite(val) && val >= 0 ? Math.min(100, roundPct(val)) : 0;
    }
    return out;
  }, [jars, inputs]);

  const totalPct = useMemo(
    () => roundPct(jars.reduce((acc, jar) => acc + (numericMap[jar.id] ?? 0), 0)),
    [jars, numericMap]
  );

  const diff = roundPct(100 - totalPct);
  const isValid = jars.length > 0 && Math.abs(diff) < 0.01;
  const hasChanges = jars.some(
    (jar) => Math.abs((numericMap[jar.id] ?? 0) - jar.percentage) > 0.001
  );

  const handleEqualize = () => {
    if (jars.length === 0) return;
    const base = Math.floor((10000 / jars.length)) / 100;
    const next: Record<string, string> = {};
    let sum = 0;
    jars.forEach((jar, idx) => {
      if (idx === jars.length - 1) {
        const rem = roundPct(100 - sum);
        next[jar.id] = String(rem).replace('.', ',');
      } else {
        sum = roundPct(sum + base);
        next[jar.id] = String(base).replace('.', ',');
      }
    });
    setInputs(next);
    setSavedFeedback(false);
  };

  const handleSave = () => {
    if (!isValid) return;
    onSaveDistribution(numericMap);
    setSavedFeedback(true);
    window.setTimeout(() => setSavedFeedback(false), 2600);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError('');
    try {
      await onImportBackupFile(file);
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'No se pudo leer el archivo de respaldo.'
      );
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-[#F2F4F8] tracking-tight">Configuración</h1>
        <p className="text-xs text-[#98A0B3] mt-0.5">
          Porcentajes habituales, copias de seguridad e instalación en tu dispositivo.
        </p>
      </div>

      {/* Distribución section */}
      <section className="rounded-2xl bg-[#12151E] border border-white/8 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#F2F4F8]">Distribución</h2>
            <p className="text-xs text-[#98A0B3] mt-0.5">
              Estos porcentajes se cargan automáticamente cada vez que añadís un ingreso.
            </p>
          </div>
          {jars.length > 0 && (
            <button
              type="button"
              onClick={handleEqualize}
              className="self-start sm:self-center min-h-[36px] px-3 rounded-lg bg-white/6 hover:bg-white/10 text-xs font-medium text-[#D2D7E3] transition-colors whitespace-nowrap"
            >
              Repartir igual
            </button>
          )}
        </div>

        {jars.length === 0 ? (
          <div className="py-6 text-center space-y-3 border border-dashed border-white/10 rounded-xl">
            <p className="text-sm text-[#98A0B3]">Todavía no hay frascos para configurar.</p>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={onCreateJar}
                className="min-h-[40px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#06120D] text-xs font-semibold transition-colors"
              >
                Crear frasco
              </button>
              <button
                type="button"
                onClick={onLoadClassicJars}
                className="min-h-[40px] px-4 rounded-xl bg-white/8 hover:bg-white/12 text-[#F2F4F8] text-xs font-medium transition-colors"
              >
                Cargar 6 frascos clásicos
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="divide-y divide-white/6 border border-white/8 rounded-xl bg-[#0E1119] overflow-hidden">
              {jars.map((jar) => {
                const numeric = numericMap[jar.id] ?? 0;
                return (
                  <div key={jar.id} className="p-3.5 space-y-2">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                        style={{ backgroundColor: `${jar.color}1F`, color: jar.color }}
                      >
                        <JarIcon icon={jar.icon} className="w-4 h-4" />
                      </div>
                      <span className="flex-1 text-sm font-medium text-[#F2F4F8] truncate">
                        {jar.name}
                      </span>
                      <div className="relative w-20 shrink-0">
                        <input
                          type="text"
                          inputMode="decimal"
                          aria-label={`Porcentaje habitual de ${jar.name}`}
                          value={inputs[jar.id] ?? ''}
                          onChange={(e) => {
                            const cleaned = e.target.value.replace(/[^\d.,]/g, '');
                            setInputs((prev) => ({ ...prev, [jar.id]: cleaned }));
                            setSavedFeedback(false);
                          }}
                          className="w-full min-h-[38px] pl-2.5 pr-6 rounded-lg bg-[#181D2B] border border-white/10 text-right text-sm font-mono tabular-nums text-[#F2F4F8] focus:outline-none focus:border-emerald-500"
                        />
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-[#7C849B]">%</span>
                      </div>
                    </div>

                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      aria-label={`Deslizador de porcentaje para ${jar.name}`}
                      value={Math.min(100, Math.round(numeric))}
                      onChange={(e) => {
                        setInputs((prev) => ({ ...prev, [jar.id]: e.target.value }));
                        setSavedFeedback(false);
                      }}
                      className="w-full h-1.5 rounded-lg appearance-none bg-white/10 accent-emerald-500 cursor-pointer"
                    />
                  </div>
                );
              })}
            </div>

            <div
              className={`flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-medium border ${
                isValid
                  ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                  : 'bg-amber-500/10 border-amber-500/25 text-amber-300'
              }`}
            >
              <span className="flex items-center gap-1.5 tabular-nums">
                {isValid ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                )}
                <span>Total: {formatPercent(totalPct)}</span>
              </span>
              {!isValid && (
                <span className="tabular-nums font-semibold">
                  {diff > 0 ? `Falta ${formatPercent(diff)}` : `Sobra ${formatPercent(Math.abs(diff))}`}
                </span>
              )}
              {isValid && savedFeedback && (
                <span className="text-emerald-200 font-semibold">Distribución guardada</span>
              )}
            </div>

            <button
              type="button"
              onClick={handleSave}
              disabled={!isValid || !hasChanges}
              className="w-full min-h-[46px] rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-white/10 disabled:text-[#687086] disabled:cursor-not-allowed text-[#06120D] text-sm font-semibold transition-colors"
            >
              Guardar distribución
            </button>
          </>
        )}
      </section>

      {/* PWA Installation */}
      <section className="rounded-2xl bg-[#12151E] border border-white/8 p-5 space-y-3">
        <div>
          <h2 className="text-base font-semibold text-[#F2F4F8]">Instalar aplicación</h2>
          <p className="text-xs text-[#98A0B3] mt-0.5 leading-relaxed">
            Instalala en la pantalla principal de Android para abrirla sin barra del navegador y registrar movimientos incluso sin conexión.
          </p>
        </div>
        <PWAInstallButton />
      </section>

      {/* Backups */}
      <section className="rounded-2xl bg-[#12151E] border border-white/8 p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[#F2F4F8]">Copias de seguridad</h2>
          <p className="text-xs text-[#98A0B3] mt-0.5 leading-relaxed">
            Tus datos se guardan exclusivamente en este dispositivo usando IndexedDB. Exportá un archivo JSON para resguardarlos o pasarlos a otro teléfono.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onExportBackup}
            className="min-h-[46px] inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-white/8 hover:bg-white/12 text-[#F2F4F8] text-sm font-medium transition-colors"
          >
            <Download className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Exportar JSON</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[46px] inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-white/8 hover:bg-white/12 text-[#F2F4F8] text-sm font-medium transition-colors"
          >
            <Upload className="w-4 h-4 text-sky-400 shrink-0" />
            <span>Importar JSON</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        {importError && (
          <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-xl px-3 py-2">
            {importError}
          </p>
        )}
      </section>

      {/* Data actions */}
      <section className="rounded-2xl bg-[#12151E] border border-white/8 p-5 space-y-3">
        <h2 className="text-base font-semibold text-[#F2F4F8]">Opciones de datos</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onLoadClassicJars}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 rounded-xl border border-white/10 bg-white/[0.03] hover:bg-white/8 text-xs font-medium text-[#D2D7E3] transition-colors"
          >
            <RefreshCcw className="w-3.5 h-3.5 shrink-0" />
            <span>Cargar 6 frascos clásicos</span>
          </button>
          <button
            type="button"
            onClick={onResetAllData}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 rounded-xl border border-rose-500/25 bg-rose-500/8 hover:bg-rose-500/15 text-xs font-medium text-rose-300 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5 shrink-0" />
            <span>Borrar todos los datos</span>
          </button>
        </div>
      </section>
    </div>
  );
}
