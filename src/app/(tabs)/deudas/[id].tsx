import { router, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { Alert } from 'react-native';

import type { MovimientoDeuda } from '@/application/use-cases/deudas';
import { casos } from '@/di/contenedor';
import { ErrorDominio } from '@/domain/errors/error-dominio';
import { formatearDinero } from '@/domain/value-objects/dinero';
import { Screen } from '@/ui/components/Screen';
import { DetalleDeudaVista } from '@/ui/features/deudas/DetalleDeudaVista';
import { formatearFechaCorta } from '@/ui/formato';
import { useConsulta } from '@/ui/hooks/use-consulta';

const TIPO: Record<string, string> = {
  PRESTAMO: 'Préstamo',
  TARJETA_CREDITO: 'Tarjeta de crédito',
  OTRA: 'Deuda',
};

const mostrarError = (error: unknown) => {
  if (!(error instanceof ErrorDominio)) console.error(error);
  Alert.alert(
    'No se pudo guardar',
    error instanceof ErrorDominio ? error.message : 'Intenta de nuevo.',
  );
};

export default function DetalleDeudaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const leer = useCallback(
    () => ({
      hoy: casos().consultas.obtenerOpcionesRegistro().hoy,
      detalle: casos().deudas.obtenerDetalleDeuda(id),
    }),
    [id],
  );
  const [{ hoy, detalle }, recargar] = useConsulta(leer);

  const ejecutar = (accion: () => unknown) => {
    try {
      accion();
      recargar();
    } catch (error) {
      mostrarError(error);
    }
  };

  const deshacer = (m: MovimientoDeuda) =>
    Alert.alert(
      '¿Deshacer este movimiento?',
      `Se borra el movimiento de ${formatearDinero(m.monto)} del ${formatearFechaCorta(m.fecha)} y el saldo se recalcula.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Deshacer',
          style: 'destructive',
          onPress: () => ejecutar(() => casos().deudas.eliminarMovimientoDeuda(m.id)),
        },
      ],
    );

  const quitar = (archivar: boolean) =>
    Alert.alert(
      archivar ? '¿Archivar esta deuda?' : '¿Eliminar esta deuda?',
      archivar
        ? 'Se oculta de tus deudas y se apagan sus avisos. Su historial se conserva.'
        : 'Se borra con su cuota programada. No tiene movimientos.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: archivar ? 'Archivar' : 'Eliminar',
          style: 'destructive',
          onPress: () => {
            try {
              if (archivar) casos().deudas.archivarDeuda(detalle.id);
              else casos().deudas.eliminarDeuda(detalle.id);
              router.back();
            } catch (error) {
              mostrarError(error);
            }
          },
        },
      ],
    );

  return (
    <Screen
      titulo={detalle.nombre}
      antetitulo={[detalle.acreedor, TIPO[detalle.tipo]].filter(Boolean).join(' · ')}
      alVolver={() => router.back()}
    >
      <DetalleDeudaVista
        detalle={detalle}
        hoy={hoy}
        onRecordatorio={(cambios) =>
          ejecutar(() => casos().deudas.configurarRecordatorio(detalle.id, cambios))
        }
        onAjustar={(saldo) => ejecutar(() => casos().deudas.ajustarSaldo(detalle.id, saldo))}
        onDeshacer={deshacer}
        onPagar={() => router.push({ pathname: '/registro', params: { pagar: detalle.id } })}
        onComprar={() => router.push({ pathname: '/registro', params: { tarjeta: detalle.id } })}
        onEditar={(cambios) => ejecutar(() => casos().deudas.editarDeuda(detalle.id, cambios))}
        onEliminar={() => quitar(false)}
        onCompraEnCurso={(entrada) =>
          ejecutar(() => casos().deudas.registrarCompraEnCurso({ ...entrada, deudaId: detalle.id }))
        }
        onArchivar={() => quitar(true)}
      />
    </Screen>
  );
}
