import { Lock } from 'lucide-react-native';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BotonPrincipal } from '@/ui/components/BotonPrincipal';
import { colores } from '@/ui/theme/tokens';

export function PantallaBloqueo({ onDesbloquear }: { onDesbloquear: () => void }) {
  return (
    <SafeAreaView className="flex-1 justify-between bg-bg px-5 pb-6">
      <View className="flex-1 items-center justify-center gap-3">
        <View className="h-16 w-16 items-center justify-center rounded-tile bg-surface-2">
          <Lock size={28} strokeWidth={1.8} color={colores.accent} />
        </View>
        <Text className="font-display text-[26px] text-text">MiSaldo+</Text>
        <Text className="font-body text-[15px] text-text-muted">Tus datos están protegidos</Text>
      </View>
      <BotonPrincipal etiqueta="Desbloquear" onPress={onDesbloquear} />
    </SafeAreaView>
  );
}
