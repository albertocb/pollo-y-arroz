# AGENTS.md — Pollo y Arroz

Normas para cualquier agente (Claude, Codex, Gemini…) o persona que trabaje
en este repositorio. `CLAUDE.md` solo importa este archivo.

## Qué es

App móvil de seguimiento nutricional **basada en evidencia** para gente que
entrena con cargas buscando hipertrofia, cocina por lotes y alterna fases de
volumen, mantenimiento y definición. Sin esteroides ni GLP-1. Detalle en
[docs/PRODUCTO.md](docs/PRODUCTO.md); cifras y fuentes en
[docs/EVIDENCIA.md](docs/EVIDENCIA.md). App hermana: EarnBurn (entrenamiento).

## Reglas de dominio (no negociables)

1. **Toda cifra nutricional sale de `docs/EVIDENCIA.md`** con su fuente. Si
   añades o cambias una (ritmos, proteína, superávit, déficit, avisos),
   actualiza ese documento en el mismo cambio. Si la evidencia es débil,
   dilo en el texto de la app.
2. Los objetivos se expresan como **ritmo de cambio de peso (% por semana)**;
   las kcal se derivan del gasto estimado, nunca se fijan a mano en el código.
3. El gasto energético se estima con los datos del usuario (ingesta +
   **tendencia** de peso). Las fórmulas solo arrancan.
4. Nutrientes por 100 g y con estado **crudo o cocinado**. Nunca mezclar un
   peso cocinado con un valor crudo. Lo que se mide en volumen (`foods.density`)
   se guarda igual, en gramos, y se muestra en ml y por 100 ml (`liquid.ts`).
5. Lotes: suma de ingredientes en crudo + peso total cocinado; las raciones
   se calculan por proporción de peso.
6. Mostrar rangos y redondeos honestos (kcal a 10), no falsa precisión.
7. Alérgenos: los 14 de la UE (Reglamento 1169/2011), con reglas fijas en
   `src/domain/allergens/`, nunca a criterio de una IA. Sin dato es «sin
   confirmar», nunca «no lleva»; solo la etiqueta leída por el usuario permite
   decir «no lo declara»; Open Food Facts, el alimento parecido que se elige y el nombre
   (`names.ts`, «probablemente lleva») solo añaden avisos. La app avisa y pide
   confirmación, no bloquea, y nunca dice «seguro» ni «apto». Un alimento
   genérico nuevo va también en `generic.ts`.
8. Seguridad: respetar suelos de ingesta y avisos de `EVIDENCIA §7`. No es
   consejo médico.
9. Datos de salud **locales**; nada sale del móvil sin acción explícita del
   usuario. Nada de datos personales en logs, URLs ni analíticas.
10. Open Food Facts es ODbL: atribución visible y no mezclar su base en una
    base cerrada. Al aportar productos (`src/sources/offContribute.ts`): solo
    lo que el usuario copió de la etiqueta (nunca valores de CoFID o USDA), sin
    pisar lo que ya hay y con su propia cuenta.
11. Fuentes de alimentos genéricos, por orden: **España (BEDCA/AESAN)**,
    **Reino Unido (CoFID)** y **EE. UU. (USDA)** como tercera opción. Valores
    al estilo de las etiquetas UE (carbohidratos sin fibra, kcal con los
    factores del Reglamento 1169/2011). Detalle en `EVIDENCIA §8`.

## Stack (confirmada el 2026-12-15)

La misma que EarnBurn, copiada y adaptada (no compartida):

- React Native + **Expo SDK 58**, TypeScript estricto, React Compiler.
- Expo Router (rutas en `src/app/`), Zustand, **expo-sqlite + Drizzle ORM**.
- expo-camera para código de barras; ML Kit en el dispositivo para OCR (v2).
- Tests: `node:test` para lógica pura y datos (SQLite real), Jest + Testing Library para componentes.
- Solo Android por ahora. iOS más adelante; no escribir código que lo impida.

### Expo cambia en cada SDK: no fiarse de la memoria

Antes de tocar una API de Expo o React Native, mira la versión de `expo` en
`package.json` y lee la documentación de esa versión
(`https://docs.expo.dev/versions/v58.0.0/`, índice en
`https://docs.expo.dev/llms.txt`). Añade dependencias con `npx expo install`
(resuelve versiones compatibles), nunca con `npm install` a secas. `android/`
e `ios/` se generan: no se editan a mano, se configura en `app.json` y en
`plugins/`.

### Emulador

Se desarrolla con una **build de desarrollo**, no con Expo Go: el Expo Go del
emulador es el SDK 54 que usa EarnBurn y no se toca.

Los comandos para abrir el emulador, compilar y arrancar Metro están en
«Compilaciones y emuladores: por turnos». La primera vez compila la parte nativa
(tarda); después basta con el emulador y Metro. Para probar
aportaciones a Open Food Facts, compila con `EXPO_PUBLIC_OFF_STAGING=1`: usa su
servidor de pruebas (con cuenta aparte) y no la base real. El puerto 8082 evita chocar con el
Metro de EarnBurn (8081). Emulador: `Medium_Phone_API_36.1`.

### Compilaciones y emuladores: por turnos

Esta app y las otras apps que se desarrollan en el mismo ordenador se lo reparten.
Entre todas: **una compilación como máximo, dos emuladores como máximo, y un solo
emulador mientras se compila**. Además hace falta memoria disponible: 6 GB para
compilar y 5 GB para abrir un emulador, sin contar la que aún va a ocupar lo que ya
tiene turno. Si no cabe, se espera. Nunca cierres un emulador, una compilación, un
Metro u otro proceso que no hayas abierto tú.

`scripts/turno.sh` espera el turno, ejecuta la orden y lo devuelve al terminar.
Compila y abre emuladores siempre con él, y siempre con `--app polloyarroz`:

```bash
# Qué hay en marcha y qué cabe
scripts/turno.sh
# Abrir el emulador: antes de compilar, para que Expo no abra uno sin turno
scripts/turno.sh --app polloyarroz emulador -- emulator -avd Medium_Phone_API_36.1 -port 5554
# Compilar e instalar la build de desarrollo
JAVA_HOME=/usr/lib/jvm/java-17-openjdk scripts/turno.sh --app polloyarroz compilar -- npx expo run:android --no-bundler --device Medium_Phone_API_36.1
# Metro, aparte y sin turno; con la tecla «a» abre la app
npx expo start --dev-client --port 8082
```

- El turno dura lo que dura la orden: por eso `--no-bundler`, y Metro aparte.
  `--no-bundler` no admite `--port`, así que la app puede abrirse buscando el
  Metro del 8081: ábrela desde el Metro de esta app.
- Puede esperar hasta una hora (`--espera MIN` lo cambia): lánzalo en segundo
  plano. Sale con el código de la orden, o con 75 si no hubo turno.
- Un emulador pedido durante una compilación suele esperar a que acabe: si te hace
  falta, ábrelo antes de compilar.
- **Si sale con 75 porque estorba el emulador de esta app** (falta memoria, o ya
  hay dos abiertos), ciérralo si lo abriste tú y nadie más lo usa:
  `adb -s emulator-5554 emu kill`. No repitas `expo run:android` con él cerrado,
  porque Expo abriría uno sin turno: compila solo el APK, abre después el emulador
  con su turno e instálalo. Si no existe `android/`, créala antes con
  `npx expo prebuild --platform android --no-install`.

  ```bash
  # Compilar sin emulador
  (cd android && JAVA_HOME=/usr/lib/jvm/java-17-openjdk ../scripts/turno.sh --app polloyarroz compilar -- ./gradlew assembleDebug --no-daemon --max-workers=2 -PreactNativeArchitectures=x86_64)
  # Con el emulador ya abierto
  adb -s emulator-5554 install -r android/app/build/outputs/apk/debug/app-debug.apk
  ```
- **Nunca pares `turno.sh` con `kill -9`:** suelta el turno y deja en marcha lo que
  lanzó. Ctrl+C o un `kill` normal paran las dos cosas.
- `scripts/release.sh` ya pide turno para Gradle, también con `--build-only`, y no
  necesita el emulador: ciérralo antes si no lo usas.
- **Nunca `gradlew --stop`**: para también las compilaciones de otras apps con
  la misma versión de Gradle. Si llamas a `gradlew`, con `--no-daemon`.
- Límites conocidos de `turno.sh`, todos leves: un daemon de Gradle abierto antes
  del turno se cuenta dos veces (usa `--no-daemon`); si el reloj se atrasa, un
  emulador recién abierto puede quedarse sin reserva de memoria; al parar, puede
  quedar vivo un proceso nacido en ese mismo instante, o los hijos si `ps` falla;
  y no se ha probado en btrfs.
- `turno.sh` debe ser idéntico en todas las apps: un fallo se corrige en todas a
  la vez, nunca solo aquí.

## Estructura

```
src/app/                Pantallas y rutas (Expo Router)
  _layout.tsx           Fuentes, migraciones, tema
  (tabs)/index.tsx      Hoy: kcal/proteína restantes, comidas
  (tabs)/anadir.tsx     Añadir: recientes, lotes, código de barras, buscar
  (tabs)/lotes.tsx      Lotes de batch cooking y recetas
  escanear.tsx          Código de barras (cámara o a mano)
  escaneado.tsx         Para qué es lo escaneado (para cocinar por defecto)
  lote-rapido.tsx       Lote de un ingrediente y su aceite, guardado como receta
  escanear-compra.tsx   Escanear la compra de seguido; compra.tsx es la lista «Tu compra»
  revisar-compra.tsx    Repasar la compra que llega de Buen Rollo; elegir-alimento.tsx dice qué alimento es un producto
  aportar.tsx           Enviar a Open Food Facts lo que le falta de un producto
  patrones.tsx          Patrones de comidas (lunes a viernes / fin de semana) y avisos
  confirmar-comida.tsx  Repasar y confirmar una comida del patrón (nunca se apunta sola)
  tomas.tsx             Tomas del día (agua, cafeína, suplementos); toma.tsx apunta o corrige una
  suplementos.tsx       Productos con botón en Hoy y objetivos; suplemento.tsx configura uno
  alergias.tsx          Qué alergias tiene el usuario (primer paso al estrenar la app, y desde Perfil)
  etiqueta.tsx          Revisar los 14 alérgenos en la etiqueta de un alimento
  copia.tsx             Copia de seguridad: enviar, guardar, restaurar y deshacer la restauración
  receta/[id].tsx       La hoja de la receta, siempre clara (tokens `sheet` de theme.ts); receta-editar.tsx la crea o edita
  receta-ingredientes.tsx  Escribir ingredientes uno tras otro en una etapa; receta-linea.tsx es el detalle de uno
  (tabs)/progreso.tsx   Peso en tendencia, gasto, ritmo real vs objetivo
  (tabs)/perfil.tsx     Fase, datos corporales, alérgenos, exportar, actualizaciones
src/domain/             Lógica PURA, sin React ni BD (siempre con tests)
  energy/               Tendencia de peso, gasto adaptativo, fórmulas de arranque
  targets/              Fases, ritmos, proteína, suelos de seguridad, reparto entreno/descanso
  nutrition/            Lotes, raciones, crudo/cocinado
  intake/               Agua, cafeína y suplementos: referencias y sumas
  recipes/              Etapas y tipos, líneas sin pesar u opcionales, leer una línea escrita, de receta a lote
  patterns/             Patrones de comidas, estado semanal, plan de avisos
  shopping/             Compras de Buen Rollo: qué queda por repasar y qué producto es cada uno
  allergens/            Los 14 alérgenos UE: reglas y lo que lleva cada genérico
src/db/                 Esquema Drizzle y cliente
src/repositories/       Acceso a datos
src/sources/            Open Food Facts, alimentos genéricos (CoFID, USDA), versiones nuevas (GitHub Releases)
src/components/         Componentes reutilizables (sheet/, los de la hoja de receta)
src/hooks/              Hooks comunes. `useToday` da la fecha de hoy a las pantallas: `localDate()` al dibujar se
                        queda en el día en que se abrió la app
src/store/              Stores de Zustand (borradores, apariencia, aviso de actualizaciones)
src/media/              Fotos de recetas (solo en la carpeta de la app)
src/sharing/            Totales del día para EarnBurn (shared-health-contract) y peso con Health Connect, apagados por
                        defecto. Una pesada del usuario se guarda o borra con `logWeighIn` y `removeWeighIn` (weight.ts),
                        nunca directamente en el repositorio, o no se compartiría. La compra se lee de Buen Rollo
                        (shared-compra-contract, buenRollo.ts) y solo se guarda lo que el usuario acepta
src/backup/             Copia de seguridad: archivo, fotos y ajustes (las tablas, en repositories/backup.ts)
src/notifications/      Avisos locales de comidas (expo-notifications)
src/theme/palette.ts    ÚNICO archivo con colores en crudo (paleta "Azafrán · rellenos suaves")
src/theme/theme.ts      Tokens semánticos (claro/oscuro), tipografía, espaciado
src/i18n/               es.ts (principal) y en.ts; todo texto nuevo en ambos
drizzle/                Migraciones SQL (`npm run db:generate` tras cambiar el esquema). Una tabla nueva va
                        también en `TABLES` de repositories/backup.ts. Las copias antiguas se restauran sin
                        pasar por las migraciones: si una transforma datos, hay que hacerlo también al restaurar
tests/                  node:test (dominio y datos)
__tests__/              Jest (componentes)
plugins/                Plugins de configuración (firma de release, conexión con EarnBurn, APK sin rutas del ordenador)
scripts/release.sh      Publicar un APK firmado
scripts/turno.sh        Turno para compilar y abrir emuladores (idéntico en todas las apps)
scripts/privacidad.py   Control de datos privados (idéntico en todos los repositorios)
docs/                   PRODUCTO.md, EVIDENCIA.md, RELEASING.md, PRIVACIDAD.md, COCINA-Y-RECETAS.md (fase 1 hecha; el resto, idea)
```

La lógica de cálculo va en `src/domain/` y nunca en componentes. Las
pantallas solo usan los tokens de `theme.ts`; ningún color en crudo fuera de
`palette.ts`. Los avisos y confirmaciones se piden con `showDialog`
(`src/store/dialog.ts`), nunca con `Alert.alert`, que dibuja el diálogo de Android.

### Estética

Paleta "Azafrán · rellenos suaves", elegida por Alberto el 2026-12-15
(lienzo de mockups: https://claude.ai/artifact/GcerdhRcSd2bEf4ezh5TNc).
Cálida y de cocina, distinta de EarnBurn (negro y neón).

- Fondo #FBF7EF, tarjetas blancas con línea #EDE3D3, texto #2B2118 y secundario #6B5E50.
- Relleno azafrán #F2C662 (tarjeta principal, botones principales, botón +, chip seleccionado) con texto #2B2118; #E0A21B solo para bordes y selección; texto azafrán #8C6000.
- Dentro del objetivo: oliva #B8C48C (suave #E6EAD3, texto #5E6B2F). Por encima: #EBA68D (texto #B4472B). Acento coral #EFB49E (texto #C65D3B).
- Solo en los dibujos de alérgenos: azul #A8C8D8 (pescado) y avellana #B57A4E (frutos secos).
  Sus botones son claros también en modo oscuro, por claridad.
- **Regla:** los tonos oscuros nunca como relleno grande; solo texto, cifras, iconos y trazos finos.
- Nunito 600–900, sin mayúsculas, números de ancho fijo; esquinas 16–24 px; una cifra protagonista por pantalla.
- **La hoja de receta** tiene su propio estilo, papel cuadriculado con tinta azul: Atkinson
  Hyperlegible para leer y Caveat para títulos. Es papel: no cambia en modo oscuro.
- Modo oscuro derivado (marrón cálido, no negro). Toque mínimo 48 dp, contraste AA.

## Elección de modelo

Regla de Alberto (2026-12-23), para usar los tokens con eficiencia. Al empezar
cada tarea se elige el modelo según el trabajo, sin preguntarle cada vez:

- **Haiku 5.5** (`claude-haiku-5-5`): cambios de textos, README y consultas sencillas.
- **Sonnet 5.6** (`claude-sonnet-5-6`): pantallas normales, arreglos pequeños y
  bien definidos, pruebas en el emulador y publicación de versiones.
- **Opus 5.6** (`claude-opus-5-6`): lo que puede estropear datos o exige pensar
  bien, como los cálculos de calorías, la copia de seguridad, los cambios en la
  base de datos y la conexión con EarnBurn.
- **Fable 5.2** (`claude-fable-5-2`): si un modelo ya no ha podido con un problema,
  pasar a Fable 5.2 en vez de repetir intentos; el coste no es motivo para evitarlo.

En caso de duda, el más capaz. Cuando tenga sentido, junta varios cambios
pequeños en una misma versión.

## Antes de dar algo por terminado

```bash
npm run typecheck && npm run lint && npm test && npm run test:ui
```

Y para cambios visibles: probar en el emulador. Textos de interfaz en
español, código e identificadores en inglés.

## Privacidad de lo que se publica

Regla fija de Alberto (2026-12-25) para todos sus proyectos. **Nada de lo que
llega a GitHub puede identificar a una persona ni dar acceso a nada.** Vale para
archivos, commits (también su firma), ramas, PR, comentarios, versiones, capturas
y APK, y también si el repositorio es privado: puede dejar de serlo.

- **Nunca:** claves, contraseñas, tokens, `.env`, apellidos, correos personales,
  teléfonos, direcciones, lugares donde alguien vive o compra, datos de salud
  reales, rutas con el usuario de un ordenador, ni nada de otras personas.
- **Sí:** el usuario de GitHub y el nombre de pila de quien decide.
- Los ejemplos, las pruebas y las capturas llevan datos inventados.
- Las decisiones se anotan sin contar la vida de nadie: «productos del Reino
  Unido», no «donde compra Fulano».
- `scripts/privacidad.py` lo comprueba al confirmar, al subir y en cada PR. No
  se salta con `--no-verify`. **No lo ve todo:** no entiende lo que cuenta una
  frase ni lo que se ve en una imagen, así que relee ambas cosas antes de subirlas.
- Si se cuela algo, avisa a Alberto sin repetir el dato. Una clave se anula primero.

Cómo funciona y cómo copiarlo a otro repositorio: [docs/PRIVACIDAD.md](docs/PRIVACIDAD.md).

## Git y publicación

- `main` siempre compila y pasa los checks.
- Trabajo en ramas (`claude/<tema>` para agentes) y PR a `main`. Un PR = un
  cambio con sentido propio.
- Commits pequeños y frecuentes, mensaje en imperativo que diga el efecto
  ("Calcula raciones de un lote por peso"). Empujar al terminar cada sesión
  de trabajo, aunque esté a medias en su rama: nada se queda solo en local.
- Nada privado en GitHub: ver «Privacidad de lo que se publica».
- **Releases**: SemVer con etiqueta `vX.Y.Z` y APK firmado en GitHub
  Releases (mismo método que EarnBurn, `docs/RELEASING.md`). Se publica
  cuando hay algo que el usuario nota y se ha probado en el emulador y en el
  móvil: al cerrar cada hito de la hoja de ruta (v0.1, v0.2…) y, entre
  hitos, cuando se acumulan arreglos útiles. Mientras sea 0.x, el MINOR
  marca hito y el PATCH arreglos. Cada release actualiza `CHANGELOG.md`.
- Clave de firma propia de esta app, guardada fuera del repo y con copia de
  seguridad: perderla obliga a desinstalar y borra los datos del usuario.
