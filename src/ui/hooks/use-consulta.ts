import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

/** Lee datos al montar y cada vez que la pantalla recupera el foco; `recargar` lee de nuevo. */
export function useConsulta<T>(leer: () => T): [T, () => void] {
  const [datos, setDatos] = useState(leer);
  const recargar = useCallback(() => setDatos(leer()), [leer]);
  useFocusEffect(recargar);
  return [datos, recargar];
}
