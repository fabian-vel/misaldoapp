import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { colores } from '@/ui/theme/tokens';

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
        {fraccion > 0 ? (
          <Circle
            cx={tamano / 2}
            cy={tamano / 2}
            r={radio}
            stroke={colores.accent}
            strokeWidth={grosor}
            strokeLinecap="round"
            strokeDasharray={`${circunferencia * fraccion} ${circunferencia}`}
            fill="none"
          />
        ) : null}
      </Svg>
      <View className="absolute inset-0 items-center justify-center gap-0.5">{children}</View>
    </View>
  );
}
