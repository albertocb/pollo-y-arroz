<div align="center">

<img src="assets/icon.png" alt="Icono de Pollo y Arroz: un cuenco de arroz azafrán con un muslo de pollo" width="140">

# Pollo y Arroz

**Seguimiento de la alimentación para quienes gastan calorías y quienes ingieren calorías.**

[![Última versión](https://img.shields.io/github/v/release/albertocb/pollo-y-arroz?label=versi%C3%B3n&color=F2C662)](https://github.com/albertocb/pollo-y-arroz/releases/latest)
[![Android 7 o posterior](https://img.shields.io/badge/Android-7%2B-B8C48C)](#instalar)
[![Hecha con Claude](https://img.shields.io/badge/hecha%20con-Claude%20de%20Anthropic-C65D3B)](#hecha-con-ia)
[![Licencia MIT](https://img.shields.io/badge/licencia-MIT-6B5E50)](LICENSE)

[Instalar](#instalar) · [Qué hace](#qué-hace) · [Hecha con IA](#hecha-con-ia) · [Fuentes de datos](#fuentes-de-datos) · [Desarrollo](#desarrollo)

</div>

---

Cocinas el domingo para toda la semana, pesas la comida y entrenas en serio,
pero no sabes si de verdad estás en superávit o en déficit. Pollo y Arroz lo
calcula con tus propios datos: lo que comes y cómo cambia tu peso.

> [!IMPORTANT]
> **Esta app está hecha con inteligencia artificial.** El código, los tests y
> la documentación los ha escrito sobre todo **Claude, de Anthropic**, con
> Alberto al frente de las decisiones. [Cómo se ha hecho](#hecha-con-ia).

## Qué hace

### Cocinar por lotes

- **Tandas**: apuntas los ingredientes en crudo y el peso total ya cocinado, y
  la app calcula cada ración por peso o por tuppers.
- **Lote rápido**: para una bandeja de pechugas y poco más. Un ingrediente, el
  aceite y listo.
- **Recetas**: con foto, notas y si congelan bien. Cada tanda se puede escalar
  o cambiar sin tocar la receta.

### Escanear productos

- Lee el **código de barras** y busca los valores en Open Food Facts.
- Si el producto no está o le faltan datos, propone los alimentos más parecidos
  de la **tabla oficial británica CoFID**, que va dentro de la app (unos 2.850
  alimentos) y funciona sin internet.
- Lo que falta en Open Food Facts lo puedes **añadir desde la app** con tu
  cuenta gratuita: los valores que copias de la etiqueta y, si quieres, fotos.
- Pregunta para qué es el producto: cocinar, comerlo ahora o solo guardarlo.

### Saber cómo vas

- **Tres fases**: volumen, mantenimiento y definición, con el ritmo en % de
  peso por semana.
- **Hoy**: las kcal que te quedan, proteína, carbohidratos, grasa y fibra.
- **Mantenimiento adaptativo**: cada lunes se ajusta con lo que has registrado
  y la tendencia de tu peso, si hay datos suficientes.
- **Progreso**: peso en tendencia, ritmo real frente al objetivo y avisos si
  pierdes peso demasiado rápido o te falta proteína.

### Apuntar sin esfuerzo

- **Patrones de comidas** para entre semana y para el fin de semana. La app
  rellena las cantidades habituales, pero nada se apunta sin que lo confirmes.
- **Avisos opcionales** si se te pasa una comida.
- **Aviso de versión nueva**, con sus novedades y el enlace de descarga.

### Alergias e intolerancias

- Al empezar, marcas las tuyas o «Ninguna». Se cambian en Perfil.
- La app **avisa** al escanear, comprar, cocinar, apuntar una comida o tomar un
  suplemento si algo contiene o puede contener un alérgeno tuyo.
- Si falta el dato dice **«sin confirmar»**, nunca que no lo lleva. Solo cuando
  revisas la etiqueta dice que no lo declara.

Cubre los **14 alérgenos de declaración obligatoria**: cereales con gluten,
crustáceos, huevo, pescado, cacahuete, soja, leche, frutos de cáscara, apio,
mostaza, sésamo, sulfitos, altramuz y moluscos. Son los que exigen:

- **España** y el resto de la **Unión Europea**
  (Reglamento 1169/2011, anexo II; lo explica [AESAN](https://aesan.gob.es/seguridad-alimentaria/informacion-alimentaria/etiquetado-sustancias)).
- El **Reino Unido**
  ([guía oficial](https://www.gov.uk/government/publications/food-allergy-and-intolerance-advice-for-consumers/food-allergy-and-intolerance-advice-for-consumers)).
- **Noruega** ([Mattilsynet](https://mattilsynet.no/mat-og-drikke/merking-av-mat/slik-skal-allergenene-merkes))
  y **Suiza** ([anexo 6 de su ordenanza](https://justement.ch/de/doc/act/ch/817_022_16/annex_6)).

Otros países tienen listas distintas
([comparación de la Universidad de Nebraska](https://farrp.unl.edu/IRChart)). La
app no cubre otras alergias, como al kiwi o al melocotón.

> [!WARNING]
> Es una ayuda, no un producto sanitario. Los datos pueden faltar o estar mal:
> **lee siempre la etiqueta**.

### Copia de seguridad

- Un archivo con todos tus datos y las fotos de tus recetas, para guardarlo
  donde quieras y restaurarlo en otro móvil.

## Instalar

Por ahora solo hay versión para **Android** (7 o posterior, móviles de 64 bits).
La de iOS está prevista para más adelante. No está en Google Play.

1. Desde el móvil, abre la [última versión](https://github.com/albertocb/pollo-y-arroz/releases/latest).
2. En **Assets**, descarga el archivo `polloyarroz-X.Y.Z.apk`.
3. Ábrelo. Si Android lo pide, permite a tu navegador instalar aplicaciones.
4. Pulsa **Instalar**.

**Para actualizar**, instala la versión nueva encima de la que tienes y tus
datos se conservan. La app te avisa cuando sale una.

> [!WARNING]
> No desinstales la app para actualizarla: **desinstalar borra tus datos**.
> Antes, haz una copia en Perfil → Copia de seguridad.

## Privacidad

Sin cuenta, sin anuncios y sin analíticas. Tu registro, tu peso, tus
alergias y tus fotos se guardan en el móvil. La app solo se conecta para dos cosas:

- **Open Food Facts**, al buscar un producto: envía su código de barras. Si
  decides añadir uno que falta, envía también lo que ves en pantalla antes de
  confirmar (datos del envase, fotos y tu usuario de Open Food Facts), que
  queda publicado. La contraseña se guarda cifrada en el móvil.
- **GitHub**, para saber si hay una versión nueva: como mucho una vez al día al
  abrir la app, y se puede desactivar en Perfil.

Si lo activas en Perfil, EarnBurn puede leer en tu mismo móvil los totales de
cada día (calorías, macros, agua, cafeína y suplementos), sin pasar por internet.
Viene apagado.

También puedes activar que el peso se comparta con otras apps mediante Health
Connect, el almacén de datos de salud de Android: se lee y se escribe en el
móvil, sin internet, y cada app necesita tu permiso. También viene apagado.

Si usas también Buen Rollo y activas allí compartir la comida, Pollo y Arroz lee
de esa app los alimentos que has comprado, en el mismo móvil y sin internet. A
Buen Rollo no le envía nada.

La copia de seguridad solo sale del móvil si la envías tú. No lleva contraseña:
guárdala donde solo tú puedas verla. La app no entra en la copia automática de
Google de Android.

## Hecha con IA

La inteligencia artificial no ha sido una ayuda puntual en este proyecto: es
**uno de sus pilares**. Sin ella, esta app no existiría tal como es.

**[Claude](https://claude.com), el modelo de [Anthropic](https://www.anthropic.com),
ha escrito la mayor parte del código**, a través de
[Claude Code](https://claude.com/claude-code). Así se reparte el trabajo:

| Alberto | Claude |
|---|---|
| Tiene la idea y decide qué se hace y qué no | Propone opciones, con sus pros y contras |
| Fija las prioridades y el alcance | Escribe el código, los tests y la documentación |
| Elige el diseño y la paleta | Dibuja las maquetas y el icono |
| Escoge qué fuentes de datos se usan | Busca los estudios y adapta las tablas de alimentos |
| Prueba la app y dice qué falla | Investiga los fallos y los corrige |

El rastro es público: los commits en los que ha participado Claude lo indican
con `Co-Authored-By: Claude`. Las normas que sigue están en
[AGENTS.md](AGENTS.md), escritas para que también puedan colaborar otros
agentes, como Codex o Gemini.

La IA se equivoca. Por eso las cifras nutricionales deben llevar su fuente en
[docs/EVIDENCIA.md](docs/EVIDENCIA.md) y los cálculos tienen tests automáticos.
Si ves un error, [abre una incidencia](https://github.com/albertocb/pollo-y-arroz/issues).

*Este proyecto es independiente: no está afiliado a Anthropic ni cuenta con su
respaldo.*

## Fuentes de datos

| Fuente | Para qué | Licencia |
|---|---|---|
| [Open Food Facts](https://world.openfoodfacts.org) | Productos envasados, por código de barras | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) |
| [CoFID 2021](https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid), Public Health England | Alimentos genéricos | [OGL v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/) |
| [USDA FoodData Central](https://fdc.nal.usda.gov/) (SR Legacy) | Lo que falta en CoFID | Dominio público |

- Los datos de productos proceden de **Open Food Facts** y están disponibles
  bajo la Open Database License (ODbL). Gracias a quienes los aportan.
- *Contains public sector information licensed under the Open Government
  Licence v3.0.* Los valores de CoFID se han adaptado al formato de las
  etiquetas de la UE.
- U.S. Department of Agriculture, Agricultural Research Service. FoodData
  Central.

Estas licencias cubren los datos. La licencia MIT cubre el código de la app.

## Aviso

Pollo y Arroz **no da consejo médico**. Está pensada para adultos sanos que
hacen entrenamiento de fuerza (también llamado entrenamiento resistido). Si
tienes una enfermedad, estás embarazada o has tenido un trastorno de la
conducta alimentaria, consulta antes con un profesional.

Los avisos de alérgenos son una ayuda y no sustituyen a la etiqueta: compruébala siempre.

## Desarrollo

React Native con Expo SDK 58, TypeScript, y SQLite con Drizzle. Hacen falta
Node 24 LTS o más reciente, JDK 17 y el SDK de Android.

```bash
npm install
```
```bash
scripts/turno.sh --app polloyarroz emulador -- emulator -avd Medium_Phone_API_36.1 -port 5554
```
```bash
JAVA_HOME=/usr/lib/jvm/java-17-openjdk scripts/turno.sh --app polloyarroz compilar -- npx expo run:android --no-bundler
```
```bash
npx expo start --dev-client --port 8082
```

El primero abre el emulador (cambia el nombre por el del tuyo) y sigue ocupado
hasta que lo cierras; el segundo compila e instala la app; el tercero arranca
Metro, y con la tecla `a` abre la app. `turno.sh` evita compilar o abrir
emuladores de más cuando se desarrollan varias apps en el mismo ordenador, y espera
si falta memoria: pide 6 GB disponibles para compilar y 5 GB para un emulador, sin
contar la que aún va a ocupar lo que ya tiene turno.

Antes de proponer un cambio:

```bash
npm run typecheck && npm run lint && npm test && npm run test:ui
```

| Documento | Contenido |
|---|---|
| [PRODUCTO.md](docs/PRODUCTO.md) | Visión y hoja de ruta |
| [EVIDENCIA.md](docs/EVIDENCIA.md) | Cifras nutricionales y estudios en que se basan |
| [AGENTS.md](AGENTS.md) | Normas para trabajar en el repositorio |
| [RELEASING.md](docs/RELEASING.md) | Cómo publicar una versión |
| [CHANGELOG.md](CHANGELOG.md) | Cambios de cada versión |

## Licencia

Código con licencia [MIT](LICENSE).
