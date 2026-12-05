import { router } from 'expo-router';

import type { EntradaDeuda } from '@/application/use-cases/deudas';
import { activarAvisos, casos } from '@/di/contenedor';
import { Screen } from '@/ui/components/Screen';
import { FormularioDeuda } from '@/ui/features/deudas/FormularioDeuda';

export default function NuevaDeudaScreen() {
  const crear = (entrada: EntradaDeuda) => {
    const deuda = casos().deudas.crearDeuda(entrada);
    if (deuda.reglaId) void activarAvisos();
    router.replace({ pathname: '/deudas/[id]', params: { id: deuda.id } });
  };

  return (
    <Screen titulo="Agregar deuda" alVolver={() => router.back()}>
      <FormularioDeuda onCrear={crear} />
    </Screen>
  );
}
