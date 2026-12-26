import {
  Bike,
  BookOpen,
  Briefcase,
  Car,
  Coffee,
  Coins,
  Dumbbell,
  Gamepad2,
  Gift,
  GraduationCap,
  Heart,
  Home,
  Laptop,
  PiggyBank,
  Plane,
  Shield,
  ShoppingBag,
  Target,
  Wallet,
  Wrench,
} from 'lucide-react';
import type { JarIconId } from '../types';

interface JarIconProps {
  icon: JarIconId;
  className?: string;
  style?: React.CSSProperties;
}

export function JarIcon({ icon, className = 'w-5 h-5', style }: JarIconProps) {
  switch (icon) {
    case 'home':
      return <Home className={className} style={style} />;
    case 'bike':
      return <Bike className={className} style={style} />;
    case 'piggy-bank':
      return <PiggyBank className={className} style={style} />;
    case 'graduation-cap':
      return <GraduationCap className={className} style={style} />;
    case 'gamepad-2':
      return <Gamepad2 className={className} style={style} />;
    case 'target':
      return <Target className={className} style={style} />;
    case 'briefcase':
      return <Briefcase className={className} style={style} />;
    case 'heart':
      return <Heart className={className} style={style} />;
    case 'plane':
      return <Plane className={className} style={style} />;
    case 'shopping-bag':
      return <ShoppingBag className={className} style={style} />;
    case 'laptop':
      return <Laptop className={className} style={style} />;
    case 'gift':
      return <Gift className={className} style={style} />;
    case 'coins':
      return <Coins className={className} style={style} />;
    case 'coffee':
      return <Coffee className={className} style={style} />;
    case 'dumbbell':
      return <Dumbbell className={className} style={style} />;
    case 'car':
      return <Car className={className} style={style} />;
    case 'shield':
      return <Shield className={className} style={style} />;
    case 'wrench':
      return <Wrench className={className} style={style} />;
    case 'book-open':
      return <BookOpen className={className} style={style} />;
    case 'wallet':
    default:
      return <Wallet className={className} style={style} />;
  }
}
