import {
  planificarAvisos,
  validarHora,
  type Aviso,
  type ItemAviso,
} from '../../domain/services/avisos';
import { CLAVE_HORA_AVISOS, horaAvisos, type Dependencias } from './dependencias';

export function crearCasosAvisos({ unidad, reloj, notificador }: Dependencias) {
  const planificar = (): Aviso[] =>
    unidad.ejecutar((r) => {
      const reglas = new Map(r.reglas.listarActivas().map((regla) => [regla.id, regla]));
      const items = r.ocurrencias.listarPendientes().flatMap((o): ItemAviso[] => {
        const regla = reglas.get(o.reglaId);
        if (!regla?.recordatorioActivo) return [];
        return [
          {
            ocurrenciaId: o.id,
            nombre: regla.nombre,
            fecha: o.fecha,
            monto: o.monto,
            esSueldo: regla.esSueldo,
            deudaId: regla.deudaId,
            diasAntes: regla.recordatorioDiasAntes,
            hora: regla.recordatorioHora,
          },
        ];
      });
      return planificarAvisos(items, reloj.ahora(), reloj.hoy(), horaAvisos(r));
    });

  const reprogramarAvisos = async (): Promise<number> => {
    if (!(await notificador.tienePermiso())) return 0;
    const avisos = planificar();
    await notificador.reemplazarAvisos(avisos);
    return avisos.length;
  };

  return {
    planificarAvisos: planificar,
    reprogramarAvisos,
    tienePermiso: () => notificador.tienePermiso(),

    /** Pide el permiso en un momento con contexto (al crear un pago) y programa los avisos. */
    activarAvisos: async (): Promise<boolean> => {
      const concedido = await notificador.pedirPermiso();
      if (concedido) await reprogramarAvisos();
      return concedido;
    },

    obtenerHoraAvisos: (): string => unidad.ejecutar(horaAvisos),

    /** Cambia la hora de todos los avisos y la de los que se creen después. */
    configurarHoraAvisos: (hora: string): void =>
      unidad.ejecutar((r) => {
        validarHora(hora);
        r.ajustes.guardar(CLAVE_HORA_AVISOS, hora);
        const ahora = reloj.ahora();
        for (const regla of r.reglas.listarActivas()) {
          r.reglas.guardar({ ...regla, recordatorioHora: hora, actualizadoEn: ahora });
        }
      }),
  };
}
