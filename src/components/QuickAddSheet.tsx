import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Wallet } from 'lucide-react';
import { SheetModal } from './SheetModal';

interface QuickAddSheetProps {
  open: boolean;
  onClose: () => void;
  canTransfer: boolean;
  onAddIncome: () => void;
  onAddInitialMoney: () => void;
  onAddExpense: () => void;
  onTransfer: () => void;
}

export function QuickAddSheet({
  open,
  onClose,
  canTransfer,
  onAddIncome,
  onAddInitialMoney,
  onAddExpense,
  onTransfer,
}: QuickAddSheetProps) {
  const actions = [
    {
      id: 'income',
      title: 'Añadir ingreso',
      description: 'Repartí un nuevo ingreso automáticamente entre tus frascos.',
      icon: ArrowDownLeft,
      colorClass: 'bg-emerald-500/15 text-emerald-400',
      onClick: onAddIncome,
      disabled: false,
    },
    {
      id: 'initial',
      title: 'Añadir dinero actual',
      description: 'Distribuí el dinero con el que ya contás sin contarlo como ingreso nuevo.',
      icon: Wallet,
      colorClass: 'bg-teal-500/15 text-teal-300',
      onClick: onAddInitialMoney,
      disabled: false,
    },
    {
      id: 'expense',
      title: 'Registrar gasto',
      description: 'Descontá un gasto del frasco que elijas con aviso de saldo.',
      icon: ArrowUpRight,
      colorClass: 'bg-rose-500/15 text-rose-400',
      onClick: onAddExpense,
      disabled: false,
    },
    {
      id: 'transfer',
      title: 'Transferir entre frascos',
      description: 'Mové dinero entre frascos sin alterar tu patrimonio total.',
      icon: ArrowLeftRight,
      colorClass: 'bg-indigo-500/15 text-indigo-300',
      onClick: onTransfer,
      disabled: !canTransfer,
    },
  ];

  return (
    <SheetModal
      open={open}
      onClose={onClose}
      title="Añadir movimiento"
      subtitle="Elegí qué tipo de movimiento querés registrar."
      maxWidthClass="sm:max-w-md"
    >
      <div className="space-y-2.5">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.id}
              type="button"
              disabled={action.disabled}
              onClick={() => {
                onClose();
                action.onClick();
              }}
              className="w-full min-h-[64px] flex items-center gap-3.5 p-3.5 rounded-2xl bg-[#161A26] hover:bg-[#1C2130] border border-white/8 disabled:opacity-45 disabled:cursor-not-allowed text-left transition-colors"
            >
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${action.colorClass}`}>
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#F2F4F8]">{action.title}</p>
                <p className="text-xs text-[#98A0B3] mt-0.5 leading-snug">{action.description}</p>
              </div>
            </button>
          );
        })}
      </div>
    </SheetModal>
  );
}
