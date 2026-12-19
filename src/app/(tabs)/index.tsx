import { router } from 'expo-router';

import { casos } from '@/di/contenedor';
import { Screen } from '@/ui/components/Screen';
import { ResumenInicio } from '@/ui/features/inicio/ResumenInicio';
import { confirmarEliminar } from '@/ui/features/movimientos/confirmar-eliminar';
import { formatearFechaLarga } from '@/ui/formato';
import { useConsulta } from '@/ui/hooks/use-consulta';

const leerInicio = () => casos().consultas.obtenerInicio();

export default function InicioScreen() {
  const [datos, recargar] = useConsulta(leerInicio);
  return (
    <Screen titulo="Resumen" antetitulo={formatearFechaLarga(datos.hoy)}>
      <ResumenInicio
        datos={datos}
        onConfirmar={() => router.push('/confirmar-sueldo')}
        onVerCuentas={() => router.push('/cuentas')}
        onMoverPlata={() => router.push('/transferir')}
        onConfigurarSueldo={() => router.push('/sueldo')}
        onVerGastos={() => router.push('/gastos')}
        onVerMovimientos={() => router.push('/movimientos')}
        onEmpezarQuincena={() => router.push('/empezar-quincena')}
        onVerPagos={() => router.navigate('/quincena')}
        onMovimiento={(m) => confirmarEliminar(m, datos.hoy, recargar)}
        onGuardarNombre={(nombre) => {
          casos().perfil.guardarNombre(nombre);
          recargar();
        }}
      />
    </Screen>
  );
}
