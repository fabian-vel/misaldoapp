import { router } from 'expo-router';

import { casos } from '@/di/contenedor';
import { Screen } from '@/ui/components/Screen';
import { ListaDeudas } from '@/ui/features/deudas/ListaDeudas';
import { useConsulta } from '@/ui/hooks/use-consulta';

const leer = () => ({
  hoy: casos().consultas.obtenerOpcionesRegistro().hoy,
  ...casos().deudas.obtenerResumenDeudas(),
});

export default function DeudasScreen() {
  const [datos] = useConsulta(leer);
  const activas = datos.deudas.filter((d) => d.estado === 'ACTIVA').length;
  return (
    <Screen titulo="Deudas" antetitulo={activas === 1 ? '1 activa' : `${activas} activas`}>
      <ListaDeudas
        {...datos}
        onAbrir={(id) => router.push({ pathname: '/deudas/[id]', params: { id } })}
        onAgregar={() => router.push('/deudas/nueva')}
      />
    </Screen>
  );
}
