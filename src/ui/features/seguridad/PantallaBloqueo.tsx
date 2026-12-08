import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BotonPrincipal } from '@/ui/components/BotonPrincipal';
import { Logo } from '@/ui/components/Logo';

export function PantallaBloqueo({ onDesbloquear }: { onDesbloquear: () => void }) {
  return (
    <SafeAreaView className="flex-1 justify-between bg-bg px-5 pb-6">
      <View className="flex-1 items-center justify-center gap-2">
        <Logo tamano={42} />
        <Text className="font-body text-[15px] text-text-muted">Tus datos están protegidos</Text>
      </View>
      <BotonPrincipal etiqueta="Desbloquear" onPress={onDesbloquear} />
    </SafeAreaView>
  );
}
