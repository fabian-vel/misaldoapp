import { Text } from 'react-native';

import {
  formatearDinero,
  formatearGasto,
  formatearIngreso,
  type Dinero,
} from '@/domain/value-objects/dinero';
import { useNumeroAnimado } from '@/ui/hooks/use-animacion';

const TAMANOS = {
  hero: 'font-display text-[42px] tracking-[-1.5px]',
  total: 'font-display text-[36px] tracking-[-1px]',
  destacado: 'font-display text-[20px]',
  cuerpo: 'font-body-semibold text-[15px]',
};

type Props = {
  valor: Dinero;
  signo?: 'ingreso' | 'gasto';
  tamano?: keyof typeof TAMANOS;
  /** Color de la cifra, p. ej. `text-accent`. */
  className?: string;
  /** Si cambia el valor, la cifra pasa del anterior al nuevo (~400 ms). */
  animado?: boolean;
};

export function Amount({
  valor,
  signo,
  tamano = 'cuerpo',
  className = 'text-text',
  animado = false,
}: Props) {
  const enTransicion = useNumeroAnimado(valor);
  // El valor intermedio ya es un entero redondeado, como cualquier `Dinero`.
  const mostrado = animado ? (enTransicion as Dinero) : valor;
  const texto =
    signo === 'ingreso'
      ? formatearIngreso(mostrado)
      : signo === 'gasto'
        ? formatearGasto(mostrado)
        : formatearDinero(mostrado);
  return (
    <Text
      adjustsFontSizeToFit
      numberOfLines={1}
      className={`${TAMANOS[tamano]} ${className}`}
      style={{ fontVariant: ['tabular-nums'] }}
    >
      {texto}
    </Text>
  );
}
