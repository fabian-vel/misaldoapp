import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { Notificador } from '../../domain/ports/notificador';
import type { Aviso } from '../../domain/services/avisos';

const CANAL = 'pagos';

// Con la app abierta el aviso también se muestra.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

async function asegurarCanal(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CANAL, {
    name: 'Pagos y quincena',
    // eslint-disable-next-line import/namespace -- llega por `export *`, que esta regla no sigue
    importance: Notifications.AndroidImportance.HIGH,
  });
}

export function crearExpoNotificador(): Notificador {
  // Una reprogramación a la vez: dos seguidas podrían duplicar avisos.
  let cola: Promise<void> = Promise.resolve();

  return {
    tienePermiso: async () => (await Notifications.getPermissionsAsync()).granted,

    pedirPermiso: async () => {
      await asegurarCanal();
      const actual = await Notifications.getPermissionsAsync();
      if (actual.granted || !actual.canAskAgain) return actual.granted;
      return (await Notifications.requestPermissionsAsync()).granted;
    },

    reemplazarAvisos: (avisos: readonly Aviso[]) => {
      const tarea = cola.then(async () => {
        await asegurarCanal();
        await Notifications.cancelAllScheduledNotificationsAsync();
        for (const aviso of avisos) {
          await Notifications.scheduleNotificationAsync({
            identifier: aviso.id,
            content: { title: aviso.titulo, body: aviso.cuerpo, data: { ruta: aviso.ruta } },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              date: new Date(aviso.disparaEn),
              channelId: CANAL,
            },
          });
        }
      });
      cola = tarea.catch(() => undefined);
      return tarea;
    },
  };
}

const RUTAS_VALIDAS = /^\/(deudas\/[\w-]+|confirmar-sueldo|quincena)?$/;

/** Llama a `abrir` con la pantalla del aviso tocado, también si abrió la app desde cero. */
export function escucharToquesDeAviso(abrir: (ruta: string) => void): () => void {
  const manejar = (respuesta: Notifications.NotificationResponse | null) => {
    const ruta = respuesta?.notification.request.content.data?.ruta;
    if (typeof ruta === 'string' && RUTAS_VALIDAS.test(ruta)) abrir(ruta);
  };
  void Notifications.getLastNotificationResponseAsync().then(manejar);
  const suscripcion = Notifications.addNotificationResponseReceivedListener(manejar);
  return () => suscripcion.remove();
}
