import { ArrowLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colores } from '@/ui/theme/tokens';

type Props = { titulo: string; alVolver?: () => void; children?: ReactNode };

export function Screen({ titulo, alVolver, children }: Props) {
  const { top } = useSafeAreaInsets();
  return (
    <View className="flex-1 bg-bg px-5" style={{ paddingTop: top + 16 }}>
      <View className="flex-row items-center gap-3">
        {alVolver ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Volver"
            onPress={alVolver}
            className="h-11 w-11 items-center justify-center rounded-full border border-border bg-surface"
          >
            <ArrowLeft size={20} strokeWidth={1.8} color={colores.text} />
          </Pressable>
        ) : null}
        <Text accessibilityRole="header" className="font-display text-[26px] text-text">
          {titulo}
        </Text>
      </View>
      {children}
    </View>
  );
}
