import { Pressable, Text } from 'react-native';

type Props = { etiqueta: string; onPress: () => void; deshabilitado?: boolean };

export function BotonPrincipal({ etiqueta, onPress, deshabilitado = false }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: deshabilitado }}
      disabled={deshabilitado}
      onPress={onPress}
      className={`h-14 items-center justify-center rounded-tile ${
        deshabilitado ? 'bg-surface-2' : 'bg-accent'
      }`}
    >
      <Text
        className={`font-body-semibold text-[16px] ${
          deshabilitado ? 'text-text-dim' : 'text-on-accent'
        }`}
      >
        {etiqueta}
      </Text>
    </Pressable>
  );
}
