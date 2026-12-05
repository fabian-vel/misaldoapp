import { router } from 'expo-router';
import { Banknote, ChevronRight, Download, Repeat, Upload, Wallet } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';

import { compartirTexto, elegirArchivoTexto } from '@/di/archivos';
import { activarAvisos, casos } from '@/di/contenedor';
import { ErrorDominio } from '@/domain/errors/error-dominio';
import { formatearDinero } from '@/domain/value-objects/dinero';
import { Card } from '@/ui/components/Card';
import { ListRow } from '@/ui/components/ListRow';
import { Screen } from '@/ui/components/Screen';
import { AjustesAvisos } from '@/ui/features/ajustes/AjustesAvisos';
import { useConsulta } from '@/ui/hooks/use-consulta';
import { colores } from '@/ui/theme/tokens';

const leer = () => ({
  ...casos().quincena.obtenerConfiguracionSueldo(),
  hora: casos().avisos.obtenerHoraAvisos(),
});
const flecha = <ChevronRight size={18} strokeWidth={1.8} color={colores['text-dim']} />;

const mostrarError = (titulo: string, error: unknown) => {
  if (!(error instanceof ErrorDominio)) console.error(error);
  Alert.alert(titulo, error instanceof ErrorDominio ? error.message : 'Intenta de nuevo.');
};

async function exportar() {
  try {
    const { nombreArchivo, contenido } = casos().respaldo.exportarBackup();
    await compartirTexto(nombreArchivo, contenido);
  } catch (error) {
    mostrarError('No se pudo exportar', error);
  }
}

export default function AjustesScreen() {
  const [{ montoQuincena, montoFinDeMes, hora }, recargar] = useConsulta(leer);
  const [permiso, setPermiso] = useState<boolean | null>(null);
  useEffect(() => {
    void casos()
      .avisos.tienePermiso()
      .then(setPermiso, () => setPermiso(false));
  }, []);

  const cambiarHora = (nueva: string) => {
    try {
      casos().avisos.configurarHoraAvisos(nueva);
      void casos()
        .avisos.reprogramarAvisos()
        .catch(() => undefined);
      recargar();
    } catch (error) {
      mostrarError('No se pudo cambiar la hora', error);
    }
  };

  const activar = async () => {
    const concedido = await activarAvisos();
    setPermiso(concedido);
    if (!concedido) {
      Alert.alert(
        'Avisos desactivados',
        'Actívalos en los ajustes de Android: Aplicaciones → MiSaldo+ → Notificaciones.',
      );
    }
  };
  const resumen =
    montoQuincena && montoFinDeMes
      ? `${formatearDinero(montoQuincena)} y ${formatearDinero(montoFinDeMes)}`
      : 'Sin configurar';

  const importar = async () => {
    let texto: string | null;
    try {
      texto = await elegirArchivoTexto();
    } catch (error) {
      mostrarError('No se pudo leer el archivo', error);
      return;
    }
    if (texto === null) return;
    const contenido = texto;
    Alert.alert(
      '¿Reemplazar todos tus datos?',
      'Se borrarán los datos actuales de la app y se cargarán los del backup. Si quieres conservarlos, exporta un backup antes.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Reemplazar',
          style: 'destructive',
          onPress: () => {
            try {
              const r = casos().respaldo.importarBackup(contenido);
              recargar();
              Alert.alert(
                'Backup restaurado',
                `Se cargaron ${r.cuentas} cuentas, ${r.movimientos} movimientos y ${r.reglas} pagos programados.`,
              );
            } catch (error) {
              mostrarError('No se pudo restaurar', error);
            }
          },
        },
      ],
    );
  };

  return (
    <Screen titulo="Ajustes">
      <ScrollView contentContainerClassName="pb-8" showsVerticalScrollIndicator={false}>
        <Card className="mt-5 py-1">
          <ListRow
            titulo="Sueldo y días de pago"
            subtitulo={resumen}
            Icono={Banknote}
            derecha={flecha}
            onPress={() => router.push('/sueldo')}
          />
          <ListRow
            titulo="Cuentas y billeteras"
            subtitulo="Saldos, crear cuentas y transferir"
            Icono={Wallet}
            derecha={flecha}
            onPress={() => router.push('/cuentas')}
          />
          <ListRow
            titulo="Pagos recurrentes"
            subtitulo="Servicios y suscripciones de cada mes"
            Icono={Repeat}
            derecha={flecha}
            onPress={() => router.push('/pagos-programados')}
          />
        </Card>
        <Card className="mt-4 py-1">
          <ListRow
            titulo="Exportar backup"
            subtitulo="Guarda un archivo con todos tus datos"
            Icono={Download}
            onPress={exportar}
          />
          <ListRow
            titulo="Importar backup"
            subtitulo="Reemplaza tus datos por los del archivo"
            Icono={Upload}
            onPress={importar}
          />
        </Card>
        <View className="mt-4">
          <AjustesAvisos hora={hora} permiso={permiso} onHora={cambiarHora} onActivar={activar} />
        </View>
      </ScrollView>
    </Screen>
  );
}
