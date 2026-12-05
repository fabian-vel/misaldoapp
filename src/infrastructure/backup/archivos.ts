import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/** Guarda el texto en un archivo temporal y abre el menú de compartir (Drive, WhatsApp, correo…). */
export async function compartirTexto(nombre: string, contenido: string): Promise<void> {
  const archivo = new File(Paths.cache, nombre);
  archivo.create({ overwrite: true });
  await archivo.write(contenido);
  await Sharing.shareAsync(archivo.uri, {
    mimeType: 'application/json',
    dialogTitle: 'Guardar backup de MiSaldo+',
  });
}

/** Deja elegir un archivo y devuelve su texto, o null si se canceló. */
export async function elegirArchivoTexto(): Promise<string | null> {
  const resultado = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', 'application/octet-stream'],
    copyToCacheDirectory: true,
  });
  if (resultado.canceled) return null;
  return new File(resultado.assets[0].uri).text();
}
