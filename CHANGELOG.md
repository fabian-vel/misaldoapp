# Cambios

## 1.2.3 — 2026-12-23

Se instala encima de la 1.2.2 sin borrar datos.

- Nuevo ícono y logo: billetera blanca con una tarjeta lima que sobresale, en el ícono, la pantalla de arranque, la bienvenida, el bloqueo y "Acerca de".
- Al marcar un pago programado o una cuota en Quincena se elige de dónde sale la plata (Efectivo, Nequi u otra cuenta). Desde una cuenta que no es de la quincena, el disponible no baja.

## 1.2.2 — 2026-12-19

Se instala encima de la 1.2.1 sin borrar datos.

- Corrige el cierre de la app al tocar "Ver todos" en Inicio (error de la 1.2.1).
- Tocar un próximo pago en Inicio abre Quincena, donde se marca como pagado aunque todavía no haya vencido.

## 1.2.1 — 2026-12-17

Se instala encima de la 1.2.0 sin borrar datos.

- Confirmar quincena: se puede elegir cualquier día hasta hoy en una fila que se desliza, y viene marcado hoy. Antes, si el pago se retrasaba, ese día quedaba fuera de la pantalla.
- El corte se hace en el momento de confirmar: lo registrado ese mismo día antes de confirmar sale de la quincena que termina y lo de después, de la nueva. El filtro por quincena de Movimientos usa la misma división.

## 1.2.0 — 2026-12-12

Se instala encima de la 1.1.0 sin borrar datos.

- Pantalla Movimientos ("Ver todos" en Inicio): todos los movimientos por día, con la hora de registro y la nota, filtros por periodo, tipo y cuenta, y el total del tipo elegido. Tocar uno lo elimina.
- Cuadrar con lo real: en Cuentas, "¿Cuánto tienes de verdad hoy?" registra la diferencia como gasto o ingreso "Descuadre" de hoy, también en la cuenta del sueldo.
- Al marcar un pago programado se pregunta "¿Cuánto pagaste?"; el valor real cambia solo ese pago.

## 1.1.0 — 2026-12-09

La plata en efectivo ahora es parte de la quincena. Al instalar, usa "Borrar todos los datos" y empieza de cero: los datos de la 1.0.0 no se migran.

- Sueldo: "¿Dónde te llega?" (cuenta bancaria, billetera digital o efectivo) y nombre de la cuenta del sueldo en el mismo formulario. Sale Consignación.
- La quincena se puede confirmar hasta 3 días antes del pago.
- Registro: filas visibles para elegir de qué cuenta sale (o a cuál entra) la plata y cómo se pagó; en efectivo no pregunta el medio.
- Cuentas de la quincena: el Efectivo y las cuentas marcadas como "plata de la quincena" suman al disponible, al corte y al sobrante. Un retiro entre ellas no cambia el disponible.
- "¿Cuánto tienes hoy?" en cada cuenta, y al empezar la quincena se pregunta también el efectivo.
- Botón "Retirar o mover plata" en Inicio.

## 1.0.0 — 2026-12-08

Primera versión para uso real.

- Quincena de pago a pago: confirmar el sueldo ("Ya me pagaron"), novedades, corte con reparto del sobrante y quincenas anteriores.
- Empezar con la quincena en curso y el saldo de hoy.
- Registro rápido de gastos, ingresos, descuentos, pagos de deuda y compras con tarjeta, con fecha elegible dentro de la quincena abierta.
- Cuentas y billeteras, transferencias y "Pasar sobrante".
- Deudas: crear, editar, refinanciar, archivar, pagar una o varias cuotas o todo el saldo, y pagar con tarjeta.
- Tarjeta de crédito con cupo, día de corte, compras a cuotas y compras en curso; el cupo libre se ve en Inicio.
- Pagos recurrentes y calendario de pagos.
- Avisos locales de cuotas y sueldo, con días antes y hora configurables.
- Backup en JSON (exportar e importar) y "Borrar todos los datos".
- Bloqueo con huella, gráfica de gastos por categoría, nombre de quien usa la app y logo MiSaldo+.
