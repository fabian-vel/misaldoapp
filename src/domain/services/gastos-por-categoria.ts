import type { Movimiento } from '../entities/movimiento';
import { crearDinero, type Dinero } from '../value-objects/dinero';
import type { Fecha } from '../value-objects/fecha';

export type GastoPorCategoria = { readonly categoriaId: string | null; readonly total: Dinero };

/**
 * Suma lo gastado por categoría entre `desde` y `hasta` (incluidos), de mayor a menor.
 * Cuenta gastos y compras a crédito; el pago de la tarjeta no, porque la compra ya se contó.
 */
export function gastosPorCategoria(
  movimientos: readonly Pick<Movimiento, 'tipo' | 'monto' | 'fecha' | 'categoriaId'>[],
  desde: Fecha,
  hasta: Fecha,
): GastoPorCategoria[] {
  const totales = new Map<string | null, number>();
  for (const m of movimientos) {
    if (m.tipo !== 'GASTO' && m.tipo !== 'COMPRA_CREDITO') continue;
    // Compras en curso: se hicieron antes de usar la app y no tienen categoría.
    if (m.tipo === 'COMPRA_CREDITO' && m.categoriaId === null) continue;
    if (m.fecha < desde || m.fecha > hasta) continue;
    totales.set(m.categoriaId, (totales.get(m.categoriaId) ?? 0) + m.monto);
  }
  return [...totales]
    .map(([categoriaId, total]) => ({ categoriaId, total: crearDinero(total) }))
    .sort((a, b) => b.total - a.total);
}
