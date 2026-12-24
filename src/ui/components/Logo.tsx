import { Text, View } from 'react-native';
import Svg, { Circle, G, Rect } from 'react-native-svg';

import { colores } from '@/ui/theme/tokens';

/**
 * Billetera clara con una tarjeta lima que sobresale. Misma figura que
 * prototipos/identidad/render-iconos.js (ícono de la app): si cambia una, cambia la otra.
 */
export function Billetera({ tamano }: { tamano: number }) {
  const { accent, text, bg } = colores;
  return (
    <Svg width={tamano} height={tamano} viewBox="0 0 100 100">
      <G rotation={-16} origin="56, 34">
        <Rect x={30} y={14} width={52} height={34} rx={5} fill={accent} />
        <Rect x={30} y={22} width={52} height={5} fill={bg} opacity={0.35} />
      </G>
      <Rect x={12} y={38} width={70} height={48} rx={9} fill={text} stroke={bg} strokeWidth={3} />
      <Rect x={62} y={52} width={27} height={20} rx={10} fill={text} stroke={bg} strokeWidth={4} />
      <Circle cx={72} cy={62} r={3.6} fill={bg} />
    </Svg>
  );
}

/** El logo: la billetera y el nombre "MiSaldo", con el "+" en el acento. */
export function Logo({ tamano = 26 }: { tamano?: number }) {
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel="MiSaldo+"
      className="flex-row items-center"
      style={{ gap: tamano * 0.2 }}
    >
      <Billetera tamano={tamano * 1.35} />
      <Text
        className="font-display text-text"
        style={{ fontSize: tamano, letterSpacing: -tamano * 0.04 }}
      >
        MiSaldo<Text className="text-accent">+</Text>
      </Text>
    </View>
  );
}
