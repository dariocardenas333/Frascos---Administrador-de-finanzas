import type { Jar, JarIconId } from '../types';
import { createId } from '../utils/format';

export interface JarColorOption {
  id: string;
  label: string;
  hex: string;
}

export const JAR_COLORS: JarColorOption[] = [
  { id: 'emerald', label: 'Esmeralda', hex: '#10B981' },
  { id: 'teal', label: 'Verde agua', hex: '#14B8A6' },
  { id: 'sky', label: 'Celeste', hex: '#38BDF8' },
  { id: 'indigo', label: 'Índigo', hex: '#818CF8' },
  { id: 'amber', label: 'Ámbar', hex: '#F59E0B' },
  { id: 'rose', label: 'Coral', hex: '#FB7185' },
  { id: 'violet', label: 'Violeta', hex: '#A78BFA' },
  { id: 'lime', label: 'Lima', hex: '#84CC16' },
  { id: 'orange', label: 'Naranja', hex: '#FB923C' },
  { id: 'slate', label: 'Grafito', hex: '#94A3B8' },
];

export const JAR_ICON_OPTIONS: { id: JarIconId; label: string }[] = [
  { id: 'home', label: 'Hogar' },
  { id: 'piggy-bank', label: 'Ahorro' },
  { id: 'target', label: 'Objetivo' },
  { id: 'graduation-cap', label: 'Educación' },
  { id: 'bike', label: 'Moto' },
  { id: 'car', label: 'Auto' },
  { id: 'briefcase', label: 'Trabajo' },
  { id: 'wrench', label: 'Mantenimiento' },
  { id: 'gamepad-2', label: 'Ocio' },
  { id: 'dumbbell', label: 'Físico' },
  { id: 'heart', label: 'Salud' },
  { id: 'gift', label: 'Regalos' },
  { id: 'plane', label: 'Viajes' },
  { id: 'shopping-bag', label: 'Compras' },
  { id: 'laptop', label: 'Tecnología' },
  { id: 'coins', label: 'Inversión' },
  { id: 'coffee', label: 'Salidas' },
  { id: 'shield', label: 'Reserva' },
  { id: 'book-open', label: 'Libros' },
  { id: 'wallet', label: 'General' },
];

export const INCOME_CATEGORIES = [
  'Sueldo',
  'Trabajo independiente',
  'Venta',
  'Reintegro',
  'Regalo',
  'Inversión',
  'Otro',
];

export const EXPENSE_CATEGORIES = [
  'Alquiler y servicios',
  'Comida',
  'Transporte',
  'Salud',
  'Educación',
  'Entretenimiento',
  'Compras',
  'Reparación',
  'Otro',
];

export function createClassicStarterJars(): Jar[] {
  const now = Date.now();
  return [
    {
      id: createId('jar'),
      name: 'Necesidades',
      icon: 'home',
      color: '#10B981',
      percentage: 55,
      balance: 0,
      createdAt: now,
      order: 0,
    },
    {
      id: createId('jar'),
      name: 'Libertad financiera',
      icon: 'coins',
      color: '#14B8A6',
      percentage: 10,
      balance: 0,
      createdAt: now + 1,
      order: 1,
    },
    {
      id: createId('jar'),
      name: 'Ahorro a largo plazo',
      icon: 'piggy-bank',
      color: '#38BDF8',
      percentage: 10,
      balance: 0,
      createdAt: now + 2,
      order: 2,
    },
    {
      id: createId('jar'),
      name: 'Educación',
      icon: 'graduation-cap',
      color: '#818CF8',
      percentage: 10,
      balance: 0,
      createdAt: now + 3,
      order: 3,
    },
    {
      id: createId('jar'),
      name: 'Ocio y disfrute',
      icon: 'gamepad-2',
      color: '#F59E0B',
      percentage: 10,
      balance: 0,
      createdAt: now + 4,
      order: 4,
    },
    {
      id: createId('jar'),
      name: 'Donaciones',
      icon: 'gift',
      color: '#FB7185',
      percentage: 5,
      balance: 0,
      createdAt: now + 5,
      order: 5,
    },
  ];
}
