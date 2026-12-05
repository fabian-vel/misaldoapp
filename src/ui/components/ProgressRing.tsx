import type { ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedProps } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { useTransicion } from '@/ui/hooks/use-animacion';
import { colores } from '@/ui/theme/tokens';

const CirculoAnimado = Animated.createAnimatedComponent(Circle);

type Props = {
  /** Progreso de 0 a 1; los valores fuera de rango se ajustan. */
  valor: number;
  tamano?: number;
  grosor?: number;
  children?: ReactNode;
};

export function ProgressRing({ valor, tamano = 170, grosor = 14, children }: Props) {
  const fraccion = Math.min(Math.max(Number.isFinite(valor) ? valor : 0, 0), 1);
  const radio = (tamano - grosor) / 2;
  const circunferencia = 2 * Math.PI * radio;
  const animada = useTransicion(fraccion);
  const arco = useAnimatedProps(() => ({
    strokeDashoffset: circunferencia * (1 - animada.get()),
    // Con borde redondeado, un arco de 0 se vería como un punto.
    strokeOpacity: animada.get() > 0.001 ? 1 : 0,
  }));
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(fraccion * 100) }}
      style={{ width: tamano, height: tamano }}
    >
      <Svg width={tamano} height={tamano} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle
          cx={tamano / 2}
          cy={tamano / 2}
          r={radio}
          stroke={colores['surface-2']}
          strokeWidth={grosor}
          fill="none"
        />
        <CirculoAnimado
          cx={tamano / 2}
          cy={tamano / 2}
          r={radio}
          stroke={colores.accent}
          strokeWidth={grosor}
          strokeLinecap="round"
          strokeDasharray={`${circunferencia} ${circunferencia}`}
          animatedProps={arco}
          fill="none"
        />
      </Svg>
      <View className="absolute inset-0 items-center justify-center gap-0.5">{children}</View>
    </View>
  );
}
