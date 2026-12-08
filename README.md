# MiSaldo+

App Android personal para llevar las finanzas de la quincena: sueldo del 15 y fin de mes, gastos, deudas y tarjetas de crédito, cuentas y billeteras, avisos de pago y backup. Todo se guarda solo en el teléfono (SQLite), sin servidor.

Hecha con Expo SDK 58, React Native, TypeScript, expo-router, Drizzle ORM y NativeWind.

## Desarrollo

Requiere Node 20 o superior.

```bash
npm install
npx expo start        # QR para abrir en Expo Go
npm test              # pruebas (Jest)
npx tsc --noEmit      # tipos
npx expo lint         # lint
```

La lógica de negocio vive en `src/domain` y `src/application` y se prueba sin celular. `src/infrastructure` tiene la base de datos, los avisos y el backup; `src/ui` y `src/app` tienen las pantallas.

## Generar la APK

Se compila en la nube con EAS (plan gratis):

```bash
npx eas-cli login                                   # solo la primera vez
npx eas-cli build -p android --profile preview      # APK instalable
```

Al terminar, EAS muestra el enlace de descarga. También queda en expo.dev → proyecto → Builds.

## Versiones y ramas

- `develop`: trabajo diario. `master`: versiones publicadas, cada una con su tag `vX.Y.Z`.
- Para una versión nueva: sube `version` en `app.json` y `package.json`, suma 1 a `android.versionCode`, anota los cambios en `CHANGELOG.md`, pasa `develop` a `master` y crea el tag.
- Los cambios de cada versión están en [CHANGELOG.md](CHANGELOG.md).
