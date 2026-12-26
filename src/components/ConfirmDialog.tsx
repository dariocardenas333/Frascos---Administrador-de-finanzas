import { AlertTriangle } from 'lucide-react';
import { SheetModal } from './SheetModal';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  variant?: 'danger' | 'warning' | 'emerald';
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancelar',
  variant = 'danger',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const buttonStyle =
    variant === 'danger'
      ? 'bg-rose-600 hover:bg-rose-500 text-white'
      : variant === 'warning'
      ? 'bg-amber-500 hover:bg-amber-400 text-[#0A0C0B]'
      : 'bg-emerald-500 hover:bg-emerald-400 text-[#06120D]';

  return (
    <SheetModal
      open={open}
      onClose={onCancel}
      title={title}
      maxWidthClass="sm:max-w-sm"
      footer={
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-medium text-[#D1D9D4] bg-white/6 hover:bg-white/10 transition-colors whitespace-nowrap"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`flex-1 min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap ${buttonStyle}`}
          >
            {confirmLabel}
          </button>
        </div>
      }
    >
      <div className="flex items-start gap-3">
        {(variant === 'danger' || variant === 'warning') && (
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              variant === 'danger' ? 'bg-rose-500/12 text-rose-400' : 'bg-amber-500/12 text-amber-400'
            }`}
          >
            <AlertTriangle className="w-5 h-5" />
          </div>
        )}
        <p className="text-sm text-[#C7D0CB] leading-relaxed">{description}</p>
      </div>
    </SheetModal>
  );
}
