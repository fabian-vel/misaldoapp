import { ErrorDominio } from '../errors/error-dominio';
import { formatearDinero, type Dinero } from '../value-objects/dinero';
import { descomponerFecha, sumarDias, type Fecha } from '../value-objects/fecha';

/** Un pago pendiente con su configuración de recordatorio. */
export type ItemAviso = {
  readonly ocurrenciaId: string;
  readonly nombre: string;
  readonly fecha: Fecha;
  readonly monto: Dinero;
  readonly esSueldo: boolean;
  readonly deudaId: string | null;
  readonly diasAntes: number;
  /** `HH:MM` en hora de Bogotá. */
  readonly hora: string;
};

export type Aviso = {
  readonly id: string;
  readonly titulo: string;
  readonly cuerpo: string;
  /** Instante ISO UTC. */
  readonly disparaEn: string;
  /** Pantalla que abre al tocarlo. */
  readonly ruta: string;
};

// Colombia usa UTC−5 todo el año, sin horario de verano.
const DESFASE_HORAS_BOGOTA = 5;
// Android limita las alarmas por app; con este tope queda margen de sobra.
const MAXIMO_AVISOS = 60;
const DIAS_AVISO_FINAL = 55;
export const AVISO_FINAL = 'aviso-abrir-app';

export function validarHora(hora: string): string {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) {
    throw new ErrorDominio('REGLA_INVALIDA', `La hora ${hora} no es válida`);
  }
  return hora;
}

/** Instante UTC de una fecha y hora de Bogotá. */
export function instanteBogota(fecha: Fecha, hora: string): string {
  const { anio, mes, dia } = descomponerFecha(fecha);
  const [horas, minutos] = validarHora(hora).split(':').map(Number);
  return new Date(
    Date.UTC(anio, mes - 1, dia, horas + DESFASE_HORAS_BOGOTA, minutos),
  ).toISOString();
}

const cuando = (dias: number) => (dias === 0 ? 'Hoy' : dias === 1 ? 'Mañana' : `En ${dias} días`);

/**
 * Avisos a programar en orden. Omite pagos vencidos y avisos cuya hora ya pasó.
 * Si hay alguno, agrega al final un recordatorio para abrir la app y renovar la ventana.
 */
export function planificarAvisos(
  items: readonly ItemAviso[],
  ahora: string,
  hoy: Fecha,
  horaPorDefecto = '08:00',
): Aviso[] {
  const avisos = items
    .filter((item) => item.fecha >= hoy)
    .map((item): Aviso => {
      const monto = formatearDinero(item.monto);
      return {
        id: item.ocurrenciaId,
        titulo: item.esSueldo ? 'Tu quincena' : 'Pago próximo',
        cuerpo: item.esSueldo
          ? `${cuando(item.diasAntes)} te pagan la quincena · ${monto}`
          : `${cuando(item.diasAntes)} vence ${item.nombre} · ${monto}`,
        disparaEn: instanteBogota(sumarDias(item.fecha, -item.diasAntes), item.hora),
        ruta: item.esSueldo
          ? '/confirmar-sueldo'
          : item.deudaId
            ? `/deudas/${item.deudaId}`
            : '/quincena',
      };
    })
    .filter((aviso) => aviso.disparaEn > ahora)
    .sort((a, b) => a.disparaEn.localeCompare(b.disparaEn))
    .slice(0, MAXIMO_AVISOS - 1);

  if (avisos.length === 0) return [];
  return [
    ...avisos,
    {
      id: AVISO_FINAL,
      titulo: 'MiSaldo+',
      cuerpo: 'Abre MiSaldo+ para seguir recibiendo tus avisos',
      disparaEn: instanteBogota(sumarDias(hoy, DIAS_AVISO_FINAL), horaPorDefecto),
      ruta: '/',
    },
  ];
}
