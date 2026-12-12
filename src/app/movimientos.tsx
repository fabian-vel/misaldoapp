import { router } from 'expo-router';

import { casos } from '@/di/contenedor';
import { Screen } from '@/ui/components/Screen';
import { confirmarEliminar } from '@/ui/features/movimientos/confirmar-eliminar';
import { MovimientosVista } from '@/ui/features/movimientos/MovimientosVista';
import { useConsulta } from '@/ui/hooks/use-consulta';

const leer = () => casos().consultas.obtenerMovimientos();

export default function MovimientosScreen() {
  const [datos, recargar] = useConsulta(leer);
  return (
    <Screen titulo="Movimientos" alVolver={() => router.back()}>
      <MovimientosVista
        datos={datos}
        onMovimiento={(m) => confirmarEliminar(m, datos.hoy, recargar)}
      />
    </Screen>
  );
}
