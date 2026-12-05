import { useEffect, useState } from 'react';
import {
  Easing,
  useAnimatedReaction,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

// Con "reducir movimiento" activo, Reanimated salta directo al valor final.
const TRANSICION = { duration: 400, easing: Easing.out(Easing.cubic) };

/** Valor animado que sigue a `valor`; arranca ya en `valor`, sin animar la primera vez. */
export function useTransicion(valor: number): SharedValue<number> {
  const animado = useSharedValue(valor);
  useEffect(() => {
    animado.set(withTiming(valor, TRANSICION));
  }, [valor, animado]);
  return animado;
}

/** Número entero que pasa del valor anterior al nuevo, para cifras en texto. */
export function useNumeroAnimado(valor: number): number {
  const [mostrado, setMostrado] = useState(valor);
  const animado = useTransicion(valor);
  useAnimatedReaction(
    () => Math.round(animado.get()),
    (actual, previo) => {
      if (actual !== previo) scheduleOnRN(setMostrado, actual);
    },
  );
  return mostrado;
}
