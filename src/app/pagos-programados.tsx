import { router } from 'expo-router';
import { Alert } from 'react-native';

import type {
  EntradaPagoProgramado,
  PagoProgramadoResumen,
} from '@/application/use-cases/pagos-programados';
import { activarAvisos, casos } from '@/di/contenedor';
import { ErrorDominio } from '@/domain/errors/error-dominio';
import { Screen } from '@/ui/components/Screen';
import { PagosProgramados } from '@/ui/features/ajustes/PagosProgramados';
import { useConsulta } from '@/ui/hooks/use-consulta';

const leer = () => ({
  pagos: casos().pagosProgramados.listarPagosProgramados(),
  categorias: casos().consultas.obtenerOpcionesRegistro().categorias.GASTO,
});

export default function PagosProgramadosScreen() {
  const [{ pagos, categorias }, recargar] = useConsulta(leer);

  const crear = (entrada: EntradaPagoProgramado) => {
    casos().pagosProgramados.crearPagoProgramado(entrada);
    void activarAvisos();
    recargar();
  };

  const quitar = (pago: PagoProgramadoResumen) =>
    Alert.alert(
      `¿Quitar ${pago.nombre}?`,
      'Deja de repetirse y desaparecen sus pagos pendientes. Lo que ya pagaste se conserva.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Quitar',
          style: 'destructive',
          onPress: () => {
            try {
              casos().pagosProgramados.desactivarPagoProgramado(pago.id);
              recargar();
            } catch (error) {
              if (!(error instanceof ErrorDominio)) console.error(error);
              Alert.alert(
                'No se pudo quitar',
                error instanceof ErrorDominio ? error.message : 'Intenta de nuevo.',
              );
            }
          },
        },
      ],
    );

  return (
    <Screen titulo="Pagos recurrentes" alVolver={() => router.back()}>
      <PagosProgramados pagos={pagos} categorias={categorias} onCrear={crear} onQuitar={quitar} />
    </Screen>
  );
}
