import { router } from 'expo-router';
import { Banknote, ChevronRight, Wallet } from 'lucide-react-native';

import { casos } from '@/di/contenedor';
import { formatearDinero } from '@/domain/value-objects/dinero';
import { Card } from '@/ui/components/Card';
import { ListRow } from '@/ui/components/ListRow';
import { Screen } from '@/ui/components/Screen';
import { useConsulta } from '@/ui/hooks/use-consulta';
import { colores } from '@/ui/theme/tokens';

const leerSueldo = () => casos().quincena.obtenerConfiguracionSueldo();
const flecha = <ChevronRight size={18} strokeWidth={1.8} color={colores['text-dim']} />;

export default function AjustesScreen() {
  const [{ montoQuincena, montoFinDeMes }] = useConsulta(leerSueldo);
  const resumen =
    montoQuincena && montoFinDeMes
      ? `${formatearDinero(montoQuincena)} y ${formatearDinero(montoFinDeMes)}`
      : 'Sin configurar';

  return (
    <Screen titulo="Ajustes">
      <Card className="mt-5 py-1">
        <ListRow
          titulo="Sueldo y días de pago"
          subtitulo={resumen}
          Icono={Banknote}
          derecha={flecha}
          onPress={() => router.push('/sueldo')}
        />
        <ListRow
          titulo="Cuentas y billeteras"
          subtitulo="Saldos, crear cuentas y transferir"
          Icono={Wallet}
          derecha={flecha}
          onPress={() => router.push('/cuentas')}
        />
      </Card>
    </Screen>
  );
}
