import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { autenticar, puedeBloquear } from '@/di/biometria';
import { casos } from '@/di/contenedor';

// Abrir el selector de archivos o compartir un backup no debe pedir la huella otra vez.
const GRACIA_MS = 60_000;

/** Bloquea la app al abrirla y al volver tras un rato, si el usuario activó el bloqueo. */
export function useBloqueo(listo: boolean) {
  const [desbloqueado, setDesbloqueado] = useState(false);
  const enFondoDesde = useRef<number | null>(null);
  const bloqueado = listo && !desbloqueado && casos().seguridad.obtenerBloqueo();

  const desbloquear = useCallback(async () => {
    // Si el teléfono ya no tiene huella ni PIN, no hay cómo autenticar: se deja entrar.
    if (!(await puedeBloquear()) || (await autenticar())) setDesbloqueado(true);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- el estado cambia tras la huella, no aquí
    if (bloqueado) void desbloquear();
  }, [bloqueado, desbloquear]);

  useEffect(() => {
    const suscripcion = AppState.addEventListener('change', (estado) => {
      if (estado === 'background') enFondoDesde.current = Date.now();
      if (estado === 'active' && enFondoDesde.current !== null) {
        if (Date.now() - enFondoDesde.current > GRACIA_MS) setDesbloqueado(false);
        enFondoDesde.current = null;
      }
    });
    return () => suscripcion.remove();
  }, []);

  return { bloqueado, desbloquear };
}
