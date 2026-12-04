import { Text, TextInput, View } from 'react-native';

import { crearDinero, formatearDinero } from '@/domain/value-objects/dinero';
import { colores } from '@/ui/theme/tokens';

const limpiar = (texto: string) => texto.replace(/\D/g, '').replace(/^0+/, '').slice(0, 10);

type Props = {
  etiqueta: string;
  /** Dígitos sin formato; vacío si no hay valor. */
  digitos: string;
  onChange: (digitos: string) => void;
};

export function CampoMonto({ etiqueta, digitos, onChange }: Props) {
  return (
    <View className="gap-1.5">
      <Text className="font-body text-[12px] text-text-muted">{etiqueta}</Text>
      <TextInput
        accessibilityLabel={etiqueta}
        keyboardType="number-pad"
        placeholder="$ 0"
        placeholderTextColor={colores.disabled}
        value={digitos ? formatearDinero(crearDinero(Number(digitos))) : ''}
        onChangeText={(texto) => onChange(limpiar(texto))}
        className="h-14 rounded-tile border border-border bg-surface px-4 font-display text-[20px] text-text"
        style={{ fontVariant: ['tabular-nums'] }}
      />
    </View>
  );
}
