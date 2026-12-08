import { Text } from 'react-native';

/** El logo es el nombre: "MiSaldo" en texto y el "+" en el acento. */
export function Logo({ tamano = 26 }: { tamano?: number }) {
  return (
    <Text
      accessibilityRole="header"
      accessibilityLabel="MiSaldo+"
      className="font-display text-text"
      style={{ fontSize: tamano, letterSpacing: -tamano * 0.04 }}
    >
      MiSaldo<Text className="text-accent">+</Text>
    </Text>
  );
}
