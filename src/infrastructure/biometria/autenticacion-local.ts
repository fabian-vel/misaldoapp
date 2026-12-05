import * as LocalAuthentication from 'expo-local-authentication';

/** El teléfono tiene huella, rostro o al menos PIN/patrón para desbloquear. */
export async function puedeBloquear(): Promise<boolean> {
  try {
    const nivel = await LocalAuthentication.getEnrolledLevelAsync();
    return nivel !== LocalAuthentication.SecurityLevel.NONE;
  } catch {
    return false;
  }
}

/** Pide huella o rostro; si falla, Android ofrece el PIN o patrón del teléfono. */
export async function autenticar(): Promise<boolean> {
  try {
    const resultado = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Desbloquea MiSaldo+',
      cancelLabel: 'Cancelar',
    });
    return resultado.success;
  } catch {
    return false;
  }
}
