import { casos } from '@/di/contenedor';
import { Screen } from '@/ui/components/Screen';
import { ResumenInicio } from '@/ui/features/inicio/ResumenInicio';
import { formatearFechaLarga } from '@/ui/formato';
import { useConsulta } from '@/ui/hooks/use-consulta';

const leerInicio = () => casos().consultas.obtenerInicio();

export default function InicioScreen() {
  const datos = useConsulta(leerInicio);
  return (
    <Screen titulo="Resumen" antetitulo={formatearFechaLarga(datos.hoy)}>
      <ResumenInicio datos={datos} />
    </Screen>
  );
}
