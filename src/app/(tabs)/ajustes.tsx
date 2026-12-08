import { router } from 'expo-router';
import {
  Banknote,
  ChevronRight,
  Download,
  Fingerprint,
  Repeat,
  Trash2,
  Upload,
  UserRound,
  Wallet,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import Constants from 'expo-constants';
import { Alert, ScrollView, Switch, Text, View } from 'react-native';

import { compartirTexto, elegirArchivoTexto } from '@/di/archivos';
import { autenticar, puedeBloquear } from '@/di/biometria';
import { activarAvisos, casos } from '@/di/contenedor';
import { ErrorDominio } from '@/domain/errors/error-dominio';
import { formatearDinero } from '@/domain/value-objects/dinero';
import { Card } from '@/ui/components/Card';
import { ListRow } from '@/ui/components/ListRow';
import { Logo } from '@/ui/components/Logo';
import { Screen } from '@/ui/components/Screen';
import { AjustesAvisos } from '@/ui/features/ajustes/AjustesAvisos';
import { BorrarDatos } from '@/ui/features/ajustes/BorrarDatos';
import { FormularioNombre } from '@/ui/features/perfil/FormularioNombre';
import { useConsulta } from '@/ui/hooks/use-consulta';
import { colores } from '@/ui/theme/tokens';

const leer = () => ({
  ...casos().quincena.obtenerConfiguracionSueldo(),
  hora: casos().avisos.obtenerHoraAvisos(),
  bloqueo: casos().seguridad.obtenerBloqueo(),
  nombre: casos().perfil.obtenerNombre(),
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
  const [{ montoQuincena, montoFinDeMes, hora, bloqueo, nombre }, recargar] = useConsulta(leer);
  const [permiso, setPermiso] = useState<boolean | null>(null);
  const [borrando, setBorrando] = useState(false);
  const [editandoNombre, setEditandoNombre] = useState(false);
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
  const cambiarBloqueo = async () => {
    if (!bloqueo && !(await puedeBloquear())) {
      Alert.alert(
        'Sin bloqueo en el teléfono',
        'Configura una huella, un PIN o un patrón en los ajustes de Android y vuelve a intentarlo.',
      );
      return;
    }
    // Se pide la huella para prenderlo (confirma que funciona) y para apagarlo.
    if (!(await autenticar())) return;
    casos().seguridad.configurarBloqueo(!bloqueo);
    recargar();
  };

  const borrarTodo = async () => {
    if (bloqueo && !(await autenticar())) return;
    try {
      casos().respaldo.borrarTodo();
    } catch (error) {
      mostrarError('No se pudo borrar', error);
      return;
    }
    setBorrando(false);
    recargar();
    router.replace('/');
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
        {editandoNombre ? (
          <View className="mt-5">
            <FormularioNombre
              titulo="Cambiar tu nombre"
              inicial={nombre ?? ''}
              etiquetaBoton="Guardar"
              onGuardar={(nuevo) => {
                casos().perfil.guardarNombre(nuevo);
                setEditandoNombre(false);
                recargar();
              }}
              onCancelar={() => setEditandoNombre(false)}
            />
          </View>
        ) : (
          <Card className="mt-5 py-1">
            <ListRow
              titulo={nombre ? `Hola, ${nombre}` : 'Tu nombre'}
              subtitulo="Toca para cambiar tu nombre"
              Icono={UserRound}
              derecha={flecha}
              onPress={() => setEditandoNombre(true)}
            />
          </Card>
        )}
        <Card className="mt-4 py-1">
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
          <ListRow
            titulo="Borrar todos los datos"
            subtitulo="Empieza de cero, como recién instalada"
            Icono={Trash2}
            onPress={() => setBorrando(true)}
          />
        </Card>
        {borrando ? (
          <BorrarDatos
            onExportar={exportar}
            onBorrar={borrarTodo}
            onCancelar={() => setBorrando(false)}
          />
        ) : null}
        <Card className="mt-4 py-1">
          <ListRow
            titulo="Bloqueo con huella"
            subtitulo="Pide huella, rostro o PIN al abrir la app"
            Icono={Fingerprint}
            onPress={cambiarBloqueo}
            derecha={
              <Switch
                accessibilityLabel="Bloqueo con huella"
                value={bloqueo}
                onValueChange={cambiarBloqueo}
                trackColor={{ false: colores.border, true: colores.accent }}
                thumbColor={colores.text}
              />
            }
          />
        </Card>
        <View className="mt-4">
          <AjustesAvisos hora={hora} permiso={permiso} onHora={cambiarHora} onActivar={activar} />
        </View>
        <Card className="mt-4 items-center gap-1 py-5">
          <Logo />
          <Text className="font-body text-[13px] text-text-muted">
            Versión {Constants.expoConfig?.version ?? '1.0.0'}
          </Text>
          <Text className="text-center font-body text-[12px] text-text-dim">
            Tus datos se guardan solo en este teléfono.
          </Text>
          <Text className="font-body text-[12px] text-text-dim">
            Hecho por Ing. Fabián Velásquez
          </Text>
        </Card>
      </ScrollView>
    </Screen>
  );
}
