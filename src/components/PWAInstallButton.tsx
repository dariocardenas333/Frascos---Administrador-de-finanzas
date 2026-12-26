import { Download, Share, Smartphone } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { SheetModal } from './SheetModal';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (compact) return null;
    return (
      <div className="flex items-center gap-3 text-sm text-emerald-400">
        <Smartphone className="w-4 h-4 shrink-0" />
        <span>La aplicación ya está instalada en este dispositivo.</span>
      </div>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={
          compact
            ? 'inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 hover:bg-emerald-500/25 text-xs font-medium transition-colors whitespace-nowrap shrink-0'
            : 'w-full min-h-[46px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#06120D] text-sm font-semibold transition-colors whitespace-nowrap'
        }
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>{compact ? 'Instalar app' : 'Instalar en este dispositivo'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={
            compact
              ? 'inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-xl bg-white/6 text-[#D1D9D4] hover:bg-white/10 text-xs font-medium transition-colors whitespace-nowrap shrink-0'
              : 'w-full min-h-[46px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/8 hover:bg-white/12 text-[#F1F5F3] text-sm font-medium transition-colors whitespace-nowrap'
          }
        >
          <Share className="w-4 h-4 shrink-0" />
          <span>{compact ? 'Instalar' : 'Cómo instalar en iPhone / iPad'}</span>
        </button>

        <SheetModal
          open={showGuide}
          onClose={() => setShowGuide(false)}
          title="Instalar en iPhone o iPad"
          maxWidthClass="sm:max-w-sm"
          footer={
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 text-sm font-medium text-[#F1F5F3] transition-colors"
            >
              Entendido
            </button>
          }
        >
          <ol className="space-y-3 text-sm text-[#C7D0CB] leading-relaxed list-decimal list-inside">
            <li>Tocá el botón <strong className="text-[#F1F5F3]">Compartir</strong> en la barra de Safari.</li>
            <li>Desplazate hacia abajo y elegí <strong className="text-[#F1F5F3]">Agregar a inicio</strong>.</li>
            <li>Confirmá tocando <strong className="text-[#F1F5F3]">Agregar</strong> para abrir Frascos como app independiente.</li>
          </ol>
        </SheetModal>
      </>
    );
  }

  // On Android/Desktop when beforeinstallprompt hasn't fired yet (e.g. iframe preview), show instructions in Settings only
  if (compact) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="w-full min-h-[46px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/8 hover:bg-white/12 text-[#F1F5F3] text-sm font-medium transition-colors whitespace-nowrap"
      >
        <Smartphone className="w-4 h-4 shrink-0" />
        <span>Cómo instalar en Android</span>
      </button>

      <SheetModal
        open={showGuide}
        onClose={() => setShowGuide(false)}
        title="Instalar en Android"
        maxWidthClass="sm:max-w-sm"
        footer={
          <button
            type="button"
            onClick={() => setShowGuide(false)}
            className="w-full min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 text-sm font-medium text-[#F1F5F3] transition-colors"
          >
            Entendido
          </button>
        }
      >
        <ol className="space-y-3 text-sm text-[#C7D0CB] leading-relaxed list-decimal list-inside">
          <li>Abrí esta página directamente en <strong className="text-[#F1F5F3]">Google Chrome</strong> en tu teléfono.</li>
          <li>Tocá el menú <strong className="text-[#F1F5F3]">⋮</strong> (tres puntos) arriba a la derecha.</li>
          <li>Seleccioná <strong className="text-[#F1F5F3]">Instalar aplicación</strong> o <strong className="text-[#F1F5F3]">Agregar a la pantalla principal</strong>.</li>
        </ol>
      </SheetModal>
    </>
  );
}
