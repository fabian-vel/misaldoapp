import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

/** Lee datos al montar y vuelve a leerlos cada vez que la pantalla recupera el foco. */
export function useConsulta<T>(leer: () => T): T {
  const [datos, setDatos] = useState(leer);
  useFocusEffect(useCallback(() => setDatos(leer()), [leer]));
  return datos;
}
