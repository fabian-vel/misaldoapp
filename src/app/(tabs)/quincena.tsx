import { router } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { casos } from '@/di/contenedor';
import { ErrorDominio } from '@/domain/errors/error-dominio';
import { Screen } from '@/ui/components/Screen';
import { VistaQuincena } from '@/ui/features/quincena/VistaQuincena';
import { formatearFechaCorta } from '@/ui/formato';
import { vibrarAlGuardar } from '@/ui/haptico';
import { useConsulta } from '@/ui/hooks/use-consulta';

const leerQuincena = () => casos().consultas.obtenerQuincena();

export default function QuincenaScreen() {
  const [datos, recargar] = useConsulta(leerQuincena);
  const [seleccion, setSeleccion] = useState<string | null>(null);
  const corte = seleccion ? casos().quincena.obtenerCorte(seleccion) : null;

  const deshacer = () => {
    const ultimo = datos.ultimoSueldo;
    if (!ultimo) return;
    Alert.alert(
      '¿Deshacer la confirmación?',
      `Se borra el sueldo del ${formatearFechaCorta(ultimo.fechaReal)} con sus novedades y se reabre la quincena anterior.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Deshacer',
          style: 'destructive',
          onPress: () => {
            try {
              casos().quincena.deshacerConfirmacionSueldo(ultimo.ocurrenciaId);
              setSeleccion(null);
              recargar();
            } catch (error) {
              if (!(error instanceof ErrorDominio)) console.error(error);
              Alert.alert(
                'No se pudo deshacer',
                error instanceof ErrorDominio ? error.message : 'Intenta de nuevo.',
              );
            }
          },
        },
      ],
    );
  };

  const ejecutar = (accion: () => unknown) => {
    try {
      accion();
      recargar();
    } catch (error) {
      if (!(error instanceof ErrorDominio)) console.error(error);
      Alert.alert(
        'No se pudo guardar',
        error instanceof ErrorDominio ? error.message : 'Intenta de nuevo.',
      );
    }
  };

  return (
    <Screen titulo="Quincena">
      <VistaQuincena
        datos={datos}
        seleccion={seleccion}
        corte={corte}
        onSeleccionar={setSeleccion}
        onPasarSobrante={() => router.push('/transferir')}
        onConfirmar={() => router.push('/confirmar-sueldo')}
        onDeshacer={deshacer}
        onMarcar={(id, monto, cuentaId) =>
          ejecutar(() => {
            casos().pagosProgramados.marcarOcurrenciaPagada(id, monto, cuentaId);
            vibrarAlGuardar();
          })
        }
        onDesmarcar={(id) => ejecutar(() => casos().pagosProgramados.desmarcarOcurrencia(id))}
      />
    </Screen>
  );
}
