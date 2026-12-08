import { router } from 'expo-router';
import { Alert } from 'react-native';

import type { MovimientoReciente } from '@/application/use-cases/consultas';
import { casos } from '@/di/contenedor';
import { ErrorDominio } from '@/domain/errors/error-dominio';
import { formatearDinero } from '@/domain/value-objects/dinero';
import { Screen } from '@/ui/components/Screen';
import { ResumenInicio } from '@/ui/features/inicio/ResumenInicio';
import { formatearFechaLarga, formatearFechaRelativa } from '@/ui/formato';
import { useConsulta } from '@/ui/hooks/use-consulta';

const leerInicio = () => casos().consultas.obtenerInicio();

export default function InicioScreen() {
  const [datos, recargar] = useConsulta(leerInicio);
  const eliminar = (m: MovimientoReciente) =>
    Alert.alert(
      '¿Eliminar este movimiento?',
      `${m.titulo} · ${formatearDinero(m.monto)} · ${formatearFechaRelativa(m.fecha, datos.hoy)}
Los saldos se ajustan solos.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => {
            try {
              casos().movimientos.eliminarMovimiento(m.id);
              recargar();
            } catch (error) {
              if (!(error instanceof ErrorDominio)) console.error(error);
              Alert.alert(
                'No se pudo eliminar',
                error instanceof ErrorDominio ? error.message : 'Intenta de nuevo.',
              );
            }
          },
        },
      ],
    );
  return (
    <Screen titulo="Resumen" antetitulo={formatearFechaLarga(datos.hoy)}>
      <ResumenInicio
        datos={datos}
        onConfirmar={() => router.push('/confirmar-sueldo')}
        onVerCuentas={() => router.push('/cuentas')}
        onMoverPlata={() => router.push('/transferir')}
        onConfigurarSueldo={() => router.push('/sueldo')}
        onVerGastos={() => router.push('/gastos')}
        onEmpezarQuincena={() => router.push('/empezar-quincena')}
        onMovimiento={eliminar}
        onGuardarNombre={(nombre) => {
          casos().perfil.guardarNombre(nombre);
          recargar();
        }}
      />
    </Screen>
  );
}
