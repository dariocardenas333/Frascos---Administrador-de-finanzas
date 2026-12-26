import { X } from 'lucide-react';
import { useEffect } from 'react';

interface SheetModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClass?: string;
}

export function SheetModal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidthClass = 'sm:max-w-lg',
}: SheetModalProps) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidthClass} max-h-[92dvh] flex flex-col bg-[#12151E] border border-white/10 rounded-t-3xl sm:rounded-2xl shadow-2xl shadow-black/70 animate-sheet-up overflow-hidden`}
      >
        {/* Mobile drag handle affordance */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <div className="w-10 h-1 rounded-full bg-white/20" />
        </div>

        <div className="flex items-start justify-between gap-4 px-5 pt-3 sm:pt-5 pb-3.5 border-b border-white/8 shrink-0">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-[#F2F4F8] tracking-tight truncate">{title}</h2>
            {subtitle && <p className="text-xs text-[#98A0B3] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="min-w-[40px] min-h-[40px] -mr-1.5 -mt-1 flex items-center justify-center rounded-xl text-[#98A0B3] hover:text-[#F2F4F8] hover:bg-white/6 transition-colors focus-visible:outline-2 focus-visible:outline-indigo-400"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {footer && (
          <div className="px-5 py-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom,0px))] border-t border-white/8 bg-[#0E1119] shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
