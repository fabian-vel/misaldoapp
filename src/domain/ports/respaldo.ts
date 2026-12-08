export type ResumenRespaldo = {
  readonly cuentas: number;
  readonly movimientos: number;
  readonly reglas: number;
  readonly deudas: number;
};

export interface AlmacenRespaldo {
  /** Todos los datos del usuario como JSON versionado. */
  exportar(exportadoEn: string): string;
  /** Valida el JSON y reemplaza todos los datos en una transacción; si algo falla, no cambia nada. */
  importar(texto: string): ResumenRespaldo;
  /** Deja la app como recién instalada (cuentas y categorías iniciales) en una transacción. */
  borrarTodo(ahora: string): void;
}
