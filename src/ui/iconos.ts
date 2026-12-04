import {
  ArrowLeftRight,
  Award,
  Banknote,
  CalendarX,
  CircleEllipsis,
  Clock,
  Coffee,
  Fuel,
  Gift,
  HeartPulse,
  House,
  Landmark,
  Plug,
  ShoppingCart,
  Stethoscope,
  Ticket,
  TreePalm,
  Wallet,
  type LucideIcon,
} from 'lucide-react-native';

// Nombres guardados en `categoria.icono` (ver semillas).
const ICONOS: Record<string, LucideIcon> = {
  'arrow-left-right': ArrowLeftRight,
  award: Award,
  banknote: Banknote,
  'calendar-x': CalendarX,
  clock: Clock,
  coffee: Coffee,
  fuel: Fuel,
  gift: Gift,
  'heart-pulse': HeartPulse,
  house: House,
  landmark: Landmark,
  palmtree: TreePalm,
  plug: Plug,
  'shopping-cart': ShoppingCart,
  stethoscope: Stethoscope,
  ticket: Ticket,
  wallet: Wallet,
};

export const iconoPorNombre = (nombre: string): LucideIcon => ICONOS[nombre] ?? CircleEllipsis;
