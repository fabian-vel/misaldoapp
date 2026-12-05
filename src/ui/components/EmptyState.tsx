import { Text, View } from 'react-native';

import { BotonPrincipal } from './BotonPrincipal';

type Props = {
  titulo: string;
  descripcion: string;
  /** Primer paso sugerido, p. ej. "Configurar sueldo". */
  accion?: { etiqueta: string; onPress: () => void };
};

export function EmptyState({ titulo, descripcion, accion }: Props) {
  return (
    <View className="mt-4 gap-1 rounded-card border border-border-subtle bg-surface p-5">
      <Text className="font-body-semibold text-[15px] text-text">{titulo}</Text>
      <Text className="font-body text-[13px] text-text-muted">{descripcion}</Text>
      {accion ? (
        <View className="mt-3">
          <BotonPrincipal etiqueta={accion.etiqueta} onPress={accion.onPress} />
        </View>
      ) : null}
    </View>
  );
}
