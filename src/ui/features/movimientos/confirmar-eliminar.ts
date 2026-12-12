import { Alert } from 'react-native';

import type { MovimientoReciente } from '@/application/use-cases/consultas';
import { casos } from '@/di/contenedor';
import { ErrorDominio } from '@/domain/errors/error-dominio';
import { formatearDinero } from '@/domain/value-objects/dinero';
import type { Fecha } from '@/domain/value-objects/fecha';
import { formatearFechaRelativa } from '@/ui/formato';

/** Pide confirmación y elimina el movimiento; los saldos se recalculan solos. */
export function confirmarEliminar(m: MovimientoReciente, hoy: Fecha, alEliminar: () => void) {
  Alert.alert(
    '¿Eliminar este movimiento?',
    `${m.titulo} · ${formatearDinero(m.monto)} · ${formatearFechaRelativa(m.fecha, hoy)}
Los saldos se ajustan solos.`,
    [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: () => {
          try {
            casos().movimientos.eliminarMovimiento(m.id);
            alEliminar();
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
}
