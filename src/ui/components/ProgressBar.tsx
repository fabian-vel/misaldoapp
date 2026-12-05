import { View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { useTransicion } from '@/ui/hooks/use-animacion';
import { colores } from '@/ui/theme/tokens';

// NativeWind no aplica `className` a las vistas de Reanimated: el relleno va con `style`.
const RELLENO = { height: '100%', borderRadius: 999, backgroundColor: colores.accent } as const;

type Props = {
  /** Progreso de 0 a 1; los valores fuera de rango se ajustan. */
  valor: number;
  alto?: 6 | 8;
};

export function ProgressBar({ valor, alto = 8 }: Props) {
  const porcentaje = Math.round(Math.min(Math.max(Number.isFinite(valor) ? valor : 0, 0), 1) * 100);
  const ancho = useTransicion(porcentaje);
  const relleno = useAnimatedStyle(() => ({ width: `${ancho.get()}%` }));
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: porcentaje }}
      className={`${alto === 6 ? 'h-1.5' : 'h-2'} overflow-hidden rounded-full bg-border`}
    >
      <Animated.View style={[RELLENO, relleno]} />
    </View>
  );
}
