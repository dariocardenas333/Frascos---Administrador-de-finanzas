import { Check } from 'lucide-react';
import { useEffect, useState } from 'react';
import { JAR_COLORS, JAR_ICON_OPTIONS } from '../constants/jars';
import type { Jar, JarIconId } from '../types';
import { roundPct } from '../utils/format';
import { JarIcon } from './JarIcon';
import { JarVisual } from './JarVisual';
import { SheetModal } from './SheetModal';

interface JarFormModalProps {
  open: boolean;
  onClose: () => void;
  editingJar?: Jar | null;
  onSave: (data: { name: string; icon: JarIconId; color: string; percentage: number }, existingId?: string) => void;
}

export function JarFormModal({ open, onClose, editingJar, onSave }: JarFormModalProps) {
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<JarIconId>('target');
  const [color, setColor] = useState<string>(JAR_COLORS[0].hex);
  const [percentageStr, setPercentageStr] = useState('0');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingJar) {
      setName(editingJar.name);
      setIcon(editingJar.icon);
      setColor(editingJar.color);
      setPercentageStr(String(editingJar.percentage).replace('.', ','));
    } else {
      setName('');
      setIcon('target');
      setColor(JAR_COLORS[0].hex);
      setPercentageStr('0');
    }
    setError('');
  }, [open, editingJar]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Ingresá un nombre para el frasco.');
      return;
    }
    const normalizedPct = percentageStr.trim().replace(',', '.');
    const pct = normalizedPct === '' ? 0 : Number.parseFloat(normalizedPct);
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      setError('El porcentaje debe estar entre 0 y 100.');
      return;
    }
    onSave(
      {
        name: trimmed,
        icon,
        color,
        percentage: roundPct(pct),
      },
      editingJar?.id
    );
    onClose();
  };

  return (
    <SheetModal
      open={open}
      onClose={onClose}
      title={editingJar ? 'Editar frasco' : 'Nuevo frasco'}
      subtitle={
        editingJar
          ? 'Actualizá el nombre, icono, color o porcentaje habitual.'
          : 'Creá un frasco personalizado para organizar tu dinero.'
      }
      footer={
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[46px] px-4 rounded-xl text-sm font-medium text-[#D2D7E3] bg-white/6 hover:bg-white/10 transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="jar-form"
            className="flex-1 min-h-[46px] px-4 rounded-xl text-sm font-semibold text-[#06120D] bg-emerald-500 hover:bg-emerald-400 transition-colors"
          >
            {editingJar ? 'Guardar cambios' : 'Crear frasco'}
          </button>
        </div>
      }
    >
      <form id="jar-form" onSubmit={handleSubmit} className="space-y-5">
        {/* Live Jar Preview */}
        <div className="flex items-center gap-4 py-2 px-3 rounded-xl bg-white/[0.03] border border-white/6">
          <JarVisual color={color} icon={icon} fillRatio={0.62} size="md" />
          <div className="min-w-0">
            <p className="text-base font-semibold text-[#F2F4F8] truncate">
              {name.trim() || 'Nombre del frasco'}
            </p>
            <p className="text-xs text-[#98A0B3] mt-0.5 tabular-nums">
              Distribución habitual: {percentageStr.trim() || '0'}%
            </p>
          </div>
        </div>

        {/* Name */}
        <div>
          <label htmlFor="jar-name" className="block text-xs font-medium text-[#98A0B3] mb-1.5">
            Nombre del frasco
          </label>
          <input
            id="jar-name"
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError('');
            }}
            placeholder="Ej.: Moto y trabajo, PlayStation 3, Reserva..."
            maxLength={40}
            className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#0D1018] border border-white/10 text-sm text-[#F2F4F8] placeholder:text-[#5F6A64] focus:outline-none focus:border-emerald-500 transition-colors"
          />
        </div>

        {/* Habitual percentage */}
        <div>
          <label htmlFor="jar-pct" className="block text-xs font-medium text-[#98A0B3] mb-1.5">
            Porcentaje habitual de ingreso (opcional)
          </label>
          <div className="relative">
            <input
              id="jar-pct"
              type="text"
              inputMode="decimal"
              value={percentageStr}
              onChange={(e) => {
                setPercentageStr(e.target.value.replace(/[^\d.,]/g, ''));
                if (error) setError('');
              }}
              placeholder="0"
              className="w-full min-h-[46px] px-3.5 pr-10 rounded-xl bg-[#0D1018] border border-white/10 text-sm text-[#F2F4F8] font-mono tabular-nums focus:outline-none focus:border-emerald-500 transition-colors"
            />
            <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-sm text-[#98A0B3]">%</span>
          </div>
          <p className="text-[11px] text-[#7C849B] mt-1">
            Podés ajustar los porcentajes de todos tus frascos juntos desde Configuración → Distribución.
          </p>
        </div>

        {/* Color picker */}
        <div>
          <span className="block text-xs font-medium text-[#98A0B3] mb-2">Color identificador</span>
          <div className="grid grid-cols-5 gap-2">
            {JAR_COLORS.map((opt) => {
              const selected = color.toLowerCase() === opt.hex.toLowerCase();
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setColor(opt.hex)}
                  aria-label={opt.label}
                  aria-pressed={selected}
                  className={`min-h-[44px] rounded-xl flex items-center justify-center border transition-all ${
                    selected
                      ? 'border-white/70 bg-white/10 scale-[1.03]'
                      : 'border-white/8 bg-white/[0.02] hover:bg-white/6'
                  }`}
                >
                  <span
                    className="w-6 h-6 rounded-full flex items-center justify-center"
                    style={{ backgroundColor: opt.hex }}
                  >
                    {selected && <Check className="w-3.5 h-3.5 text-[#06120D]" strokeWidth={3} />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Icon picker */}
        <div>
          <span className="block text-xs font-medium text-[#98A0B3] mb-2">Icono</span>
          <div className="grid grid-cols-5 gap-2">
            {JAR_ICON_OPTIONS.map((opt) => {
              const selected = icon === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setIcon(opt.id)}
                  title={opt.label}
                  aria-label={opt.label}
                  aria-pressed={selected}
                  className={`min-h-[44px] rounded-xl flex flex-col items-center justify-center border transition-colors ${
                    selected
                      ? 'border-emerald-500/70 bg-emerald-500/15 text-emerald-300'
                      : 'border-white/8 bg-white/[0.02] text-[#98A0B3] hover:text-[#F2F4F8] hover:bg-white/6'
                  }`}
                >
                  <JarIcon icon={opt.id} className="w-5 h-5" style={selected ? { color } : undefined} />
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-xl px-3 py-2">
            {error}
          </p>
        )}
      </form>
    </SheetModal>
  );
}
