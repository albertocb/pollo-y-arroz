# Publicar una versión (APK)

Pollo y Arroz se instala en el móvil desde GitHub Releases, no desde Play
Store. Cada versión es una etiqueta (`v0.1.0`) con un APK firmado. Mismo
método que EarnBurn, con **su propia clave**.

## Una vez: la clave de firma

Android solo instala una actualización si está firmada con la misma clave que
la versión instalada. Si se pierde la clave, la única salida es desinstalar,
y eso borra todo lo registrado. Guarda copia del archivo **y** de la
contraseña, y nunca los subas al repositorio: es público.

```bash
mkdir -p ~/.android-keys
```
```bash
/usr/lib/jvm/java-17-openjdk/bin/keytool -genkeypair -v -keystore ~/.android-keys/polloyarroz-release.jks -alias polloyarroz -keyalg RSA -keysize 4096 -validity 36500
```

En `~/.gradle/gradle.properties` (fuera del proyecto, `chmod 600`):

```properties
POLLOYARROZ_UPLOAD_STORE_FILE=~/.android-keys/polloyarroz-release.jks
POLLOYARROZ_UPLOAD_KEY_ALIAS=polloyarroz
POLLOYARROZ_UPLOAD_STORE_PASSWORD=la contraseña
POLLOYARROZ_UPLOAD_KEY_PASSWORD=la contraseña
```

## Cada versión

Desde `main` al día y sin cambios sin confirmar:

```bash
npm run release -- 0.1.0
```

`scripts/release.sh` comprueba la clave, el JDK 17, el SDK de Android y `gh`;
sube `version` y `android.versionCode` en `app.json`; pasa typecheck, lint y
las dos baterías de tests; genera `android/` y compila el APK para arm64;
comprueba paquete, versión y firma (la primera versión fija la huella de la
clave en `scripts/release-signing.sha256`); y crea el commit, la etiqueta y
la release en GitHub con el APK.

`npm run release -- --build-only` solo compila `dist/polloyarroz-<versión>.apk`
para probarlo. `ABIS=arm64-v8a,x86_64` también compila para el emulador.

## Cuándo publicar

Ver la sección "Git y publicación" de `AGENTS.md`: al cerrar cada hito de la
hoja de ruta y, entre hitos, cuando se acumulen arreglos útiles. Cada versión
anota sus cambios en `CHANGELOG.md`.
