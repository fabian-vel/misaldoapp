import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { escucharToquesDeAviso, iniciarAplicacion, refrescarSiCambioElDia } from '@/di/contenedor';

type EstadoInicio = 'cargando' | 'listo' | 'error';

export function useInicioApp() {
  const [estado, setEstado] = useState<EstadoInicio>('cargando');
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let activo = true;
    iniciarAplicacion().then(
      () => {
        if (activo) setEstado('listo');
      },
      (error: unknown) => {
        console.error('No se pudo iniciar la base de datos', error);
        if (activo) setEstado('error');
      },
    );
    return () => {
      activo = false;
    };
  }, [intento]);

  useEffect(() => {
    if (estado !== 'listo') return;
    const quitarAvisos = escucharToquesDeAviso((ruta) => router.push(ruta as Href));
    const suscripcion = AppState.addEventListener('change', (siguiente) => {
      if (siguiente === 'active') refrescarSiCambioElDia();
    });
    return () => {
      quitarAvisos();
      suscripcion.remove();
    };
  }, [estado]);

  const reintentar = () => {
    setEstado('cargando');
    setIntento((n) => n + 1);
  };

  return { estado, reintentar };
}
