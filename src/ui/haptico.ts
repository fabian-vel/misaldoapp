import * as Haptics from 'expo-haptics';

/** Vibración corta al guardar; si el teléfono no la soporta, no pasa nada. */
export function vibrarAlGuardar(): void {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
}
