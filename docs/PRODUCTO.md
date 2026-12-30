# Producto: visión, crítica y hoja de ruta

## Para quién

Persona que entrena con cargas buscando hipertrofia (a menudo con EarnBurn),
que ya cocina, cocina por lotes, tiene báscula de cocina y come de todo. Sin
esteroides ni GLP-1. Alterna fases de **volumen**, **mantenimiento** y
**definición**.

## El problema que resuelve

Quien entrena bien pero no sabe si de verdad está en superávit o en déficit.
El caso típico: "como 3000 kcal y no gano peso". No es que el cuerpo sea
especial: o la ingesta real es menor de lo que cree (fines de semana, aceite,
bebidas) o su gasto es mayor. La app lo resuelve **midiendo el gasto con sus
propios datos** (peso en tendencia + lo registrado) y ajustando el objetivo.

## Principios

1. **La fase manda.** El usuario elige volumen, mantenimiento o definición y
   un ritmo en % de peso por semana; las kcal salen de ahí (ver EVIDENCIA §1–2).
2. **Registrar debe costar segundos.** Si apuntar un tupper cuesta más de dos
   toques, se abandona.
3. **Rangos, no falsa precisión.** Kcal redondeadas a 10, peso en tendencia.
4. **Local primero.** Los datos de salud viven en el móvil; copia de seguridad
   exportable. Sin cuenta obligatoria.
5. **Basado en evidencia y con fuentes** (docs/EVIDENCIA.md).

## Entrada de datos, por orden de valor

| # | Vía | Valor | Coste | Fase |
|---|---|---|---|---|
| 1 | **Lotes (batch cooking)**: ingredientes en crudo + peso total cocinado; luego cada ración se pesa o se apunta como fracción ("1 de 5 tuppers") | Muy alto: es el caso de uso central | Medio | MVP |
| 2 | Recientes, favoritos, "repetir ayer", comidas guardadas | Muy alto | Bajo | MVP |
| 3 | Código de barras con Open Food Facts | Alto para envasados | Bajo | MVP |
| 4 | Búsqueda en base de alimentos genéricos (crudo/cocinado) | Alto | Medio (datos) | MVP |
| 5 | Foto de la tabla nutricional (OCR en el dispositivo) cuando el código no existe | Medio | Medio | v2 |
| 6 | Texto o voz libre ("200 g de pollo y 80 g de arroz") con un modelo de lenguaje | Medio | Medio, necesita red | v2, opcional |
| 7 | Foto del ticket → despensa | Bajo para el objetivo nutricional | Alto: los tickets abrevian nombres ("FILETE PECH POLLO") y no traen nutrientes | **Descartado** |
| 8 | Foto del plato → kcal | Bajo: no se pueden ver gramos ni aceite | Alto | **Descartado** |

### Crudo vs cocinado

- Regla de oro: **pesar en crudo** los ingredientes sueltos.
- En lotes no hace falta factor de cocción: se suman los nutrientes en crudo,
  se pesa la olla/bandeja entera ya cocinada y cada ración se calcula por
  proporción de peso. El agua que se pierde o se gana da igual.
- Para quien pese en cocinado, la base de alimentos ofrece entradas
  "cocinado" separadas; nunca mezclar un peso cocinado con un valor crudo.
- El aceite de cocinar se apunta entero en el lote.

### Despensa, ticket y foto del plato: descartados

Decidido con Alberto el 2026-12-15. La despensa con caducidades y la foto
del ticket son de una app de inventario o de finanzas, no de seguimiento
nutricional. La foto del plato no puede ver gramos ni aceite. La prioridad
para envasados es el código de barras.

Sigue así: esta app no lee tickets ni lleva la cuenta de lo que queda en casa.
Lo que sí hace, desde el 2026-12-29, es recibir de Buen Rollo la comida de un
ticket ya leído allí (ver «Traer la compra de Buen Rollo»).

## Datos corporales

- Altura, sexo, fecha de nacimiento, peso (idealmente diario, se muestra la
  tendencia), cintura, fotos opcionales (solo en el móvil).
- % de grasa: opcional, con su **método** (bioimpedancia, pliegues, DEXA,
  estimación visual), porque cada uno tiene su error.
- Marcadores subjetivos (abdominales visibles, grasa lateral) sirven como
  tendencia personal, no para calcular % de grasa: dependen mucho de la
  genética y difieren entre hombres y mujeres. Escalas distintas por sexo.
- En mujeres, registro opcional del ciclo para explicar oscilaciones de peso.

## Pantallas del MVP

1. **Hoy**: kcal y proteína restantes, comidas del día, añadir rápido.
2. **Añadir**: recientes, lotes, código de barras, buscar.
3. **Lotes**: crear (ingredientes en crudo + peso final), raciones restantes.
4. **Progreso**: peso en tendencia, gasto estimado, ritmo real vs objetivo.
5. **Fase y perfil**: fase, ritmo, datos corporales, alérgenos, exportar.

UX: una mano, objetivos táctiles ≥48 dp, teclado numérico directo, modo
oscuro, español primero con i18n, Material Design 3, contraste AA.

## Qué sobra (por ahora)

- Contar aminoácidos esenciales uno a uno (ver EVIDENCIA §3).
- Foto de plato → kcal; ticket → despensa (descartados).
- % de grasa de báscula como dato "real".

## Qué faltaba

- **Gasto adaptativo** a partir de los datos del usuario (el corazón de la app).
- Bebidas y **alcohol** (7 kcal/g), salsas y aceite: donde más se infra-registra.
- Fibra y raciones de fruta/verdura como señal de dieta balanceada.
- Días incompletos (para no contaminar el cálculo).
- Copia de seguridad y exportación (los datos viven solo en el móvil).
- Privacidad: datos de salud (RGPD, categoría especial).
- Enlace con EarnBurn (fase de entrenamiento ↔ fase nutricional), más
  adelante vía Health Connect o export compartido.
- Seguridad: suelos de ingesta y opción de ocultar números (EVIDENCIA §7).

## Hoja de ruta

- **v0.1**: perfil, fase, registro manual + recientes, base de alimentos
  genéricos, lotes, peso diario con tendencia.
- **v0.2**: código de barras (Open Food Facts); **recetas** reutilizables
  (ingredientes escaneados o genéricos, cantidades habituales en crudo, foto
  guardada en el móvil, marca "congela bien / regular / mal"); cada tanda
  parte de una receta, puede escalarse (×0,5–×2) y cambiar cantidades sin
  tocar la receta, y muestra sus cambios respecto a ella.
- **v0.2.x**: gasto adaptativo, progreso.
- **v0.3**: alérgenos, exportar/importar, fibra.
- **v0.4+**: OCR de etiqueta, texto libre, enlace con EarnBurn.

### Tareas pendientes, sin fecha

- [ ] **Recetas con etapas y modo cocina**, por fases, en
  [COCINA-Y-RECETAS.md](COCINA-Y-RECETAS.md).
  - [x] Fase 1, la hoja: etapas, medidas, líneas sin pesar, opcionales, horno y
    tipos de receta (Alberto, 2026-12-30). Programada, sin publicar.
  - [ ] Versiones de una receta, conversiones de medidas y modo cocina.
  - [ ] Fichas de técnica de cocina: punto aparte, no borrar.

### Recetas: qué entra y qué no (decidido con Alberto el 2026-12-15)

- **Sí**: recetas propias reutilizables con variaciones por tanda, foto local
  y marca de congelación. Es el núcleo del caso de uso (cocina por lotes).
- **La receta se lee como una hoja de cuaderno**, con etapas opcionales. Escribir
  poco tiene que dar una hoja buena (Alberto, 2026-12-30).
- **Sal/sodio: no se mide.** Para la población general importan kcal y
  proteína; la sal de una olla compartida no se puede repartir con precisión.
  Como mucho, una línea sin pesar en la receta.
- **Compartir recetas con otros usuarios: más adelante.** Exige cuentas,
  servidor, moderación y privacidad, y la app funciona sin conexión. Antes,
  exportar una receta como archivo.
- **Menú semanal: sencillo y más adelante.** Sugerencias a partir de las
  recetas propias y los objetivos, no un generador automático completo.

### Escaneo para cocinar y lote rápido (decidido con Alberto el 2026-12-21)

- La compra semanal es casi toda ingredientes para tandas: al escanear desde
  Añadir, la app pregunta para qué es. **«Para cocinar»** viene marcado
  (añadir a la tanda en preparación, otra tanda de una receta que ya lo
  usa, lote rápido o tanda nueva); **«Me lo como ahora»** hay que elegirlo
  adrede; **«Solo guardarlo»** lo deja en los alimentos del móvil. El valor
  marcado se puede cambiar en Perfil. Un producto nuevo para cocinar se crea
  en crudo.
- **Lote rápido**: tanda de un solo ingrediente más el aceite (una bandeja de
  pechugas a la plancha da 2–3 comidas). Gramos del paquete si Open Food
  Facts los tiene, aceite opcional, peso cocinado y raciones. Se guarda como
  receta del mismo nombre para repetirla. Las tandas largas (garbanzos…)
  siguen el formulario completo.
- **Escanear la compra** (Alberto lo pidió el 2026-12-21): desde Añadir o
  Lotes, la cámara se queda abierta y cada producto conocido entra solo en
  la lista «Tu compra»; uno nuevo pide sus datos una vez y vuelve a la
  cámara. Nada se apunta como comido. Al elegir ingredientes, «De tu compra»
  sale arriba antes de escribir. Un producto sale de la lista cuando un lote
  lo usa, o a mano. No se lleva la cuenta de gramos de despensa.
- **Traer la compra de Buen Rollo** (Alberto, 2026-12-29): lee en el mismo móvil,
  mediante `shared_compra_contract`, la comida de los tickets de los últimos 14
  días. Se activa en Buen Rollo.
  - Un aviso en Añadir, Lotes y «Tu compra» lleva a repasarla. Se dice una vez
    qué alimento es cada producto y para qué: **cocinar**, **comer** o no
    interesa. La próxima vez se reconoce por tienda, código y nombre impreso, y
    todos los conocidos entran con un toque.
  - Solo se propone un alimento si explica el nombre entero; si no, se pregunta.
    Los valores de las tablas son aproximados: los exactos, escaneando el envase.
  - Si coincide el código o el nombre, pero no los dos, se pregunta.
  - **Alérgenos:** el ticket no los dice. Solo comparten alimento los productos
    que son lo que son en cualquier marca (pechuga de pollo, plátano). Los
    demás (pan, atún en lata) tienen su propio alimento, con los avisos del
    parecido y su etiqueta sin confirmar.
  - Nada se apunta como comido. Lo de comer sale en Añadir, «Para comer, de tu
    compra», y se quita solo a las dos semanas.

### Agua, cafeína y suplementos (decidido con Alberto el 2026-12-21)

- **Tarjeta en Hoy** con un botón por cosa: un toque apunta la dosis habitual,
  con «Deshacer»; mantener pulsado cambia cantidad u hora. Nada se apunta solo.
- **Lo que tiene calorías es comida.** El batido (y el colágeno, si se enlaza
  su alimento) crea su entrada en el diario y su toma a la vez, se apunte desde
  el botón, desde Añadir o desde un patrón. Lo demás va en su propia tabla.
- **Tomar algo con su botón no cierra una comida del patrón**, salvo que esa
  comida sea solo eso («Batido post-entreno»).
- **Colágeno: se registra con un aviso y no se sugiere nunca**, tampoco por
  molestias anotadas en EarnBurn (EVIDENCIA §10).
- **EarnBurn** (Alberto, 2026-12-21): lee los totales de cada día, sin horas ni
  nombres, mediante `shared_health_contract`. Apagado hasta que se activa en Perfil.
- **Después**: aviso de cafeína según la hora de dormir.

### Días de entreno y de descanso (aprobado por Alberto el 2026-12-22)

- **Misma media semanal**, repartida: más hidratos al entrenar y menos al
  descansar (EVIDENCIA §11). Apagado hasta que se activa en Perfil, donde se
  marcan los días habituales; en Hoy se cambia hoy o un día que quede.
- **Los patrones de comidas no cambian** ni ajustan gramos solos: al confirmar
  una comida solo sale una pista de los hidratos que tocan ese día.
- **Después, sin fecha**: leer `training_days` de EarnBurn. Lo marcado a mano
  mandará. Ojo: un entreno saltado llega con `is_training_day` a verdadero y
  `status: 'skipped'`. No se usará su estimación de kcal.

### Copia de seguridad (pedida por Alberto el 2026-12-22)

- **Un solo archivo JSON** con todas las tablas, los ajustes y las fotos de
  las recetas. Se envía a otra app (Drive, correo) o se guarda en una carpeta.
  Sin contraseña, y la app lo avisa.
- **Restaurar sustituye todo**, tras enseñar la fecha y lo que contiene la
  copia. Es todo o nada, y lo que había antes se guarda para poder volver.
- **Fuera de la copia automática de Google** (Alberto, 2026-12-22):
  `allowBackup` apagado en `app.json`. Dónde y cómo hacer las copias se
  decidirá más adelante.
- Compartir con EarnBurn no viaja en la copia: se activa a mano en cada móvil.

### Peso con Health Connect (pedido por Alberto el 2026-12-25)

- **Solo el peso**, no la grasa corporal. Se lee y se escribe, para apuntarlo una
  vez en esta app o en EarnBurn. Apagado hasta que se activa en Perfil; no viaja
  en la copia de seguridad.
- **Cuenta la última pesada de cada día**, venga de donde venga. Lo que llega de
  otra app nunca se vuelve a escribir, para que no rebote entre las dos.
- **Al activarlo se respetan las pesadas que ya había** (no se sabe a qué hora
  fueron) y se rellenan los días vacíos, hasta 30 atrás. Cuentan para la
  tendencia y el mantenimiento medido, así que pueden moverlo algo.
- **Borrar una pesada** la borra de Health Connect si se escribió desde aquí. Si
  es de otra app no se puede, pero se recuerda para que no reaparezca.
- `react-native-health-connect` se queda en la 5.x: la 6 pide React Native 0.89.
  Exige Android 8 (`minSdkVersion` 26). Reglas del otro lado, en
  `docs/body-sharing.md` de EarnBurn.

### Patrones de comidas (decidido con Alberto el 2026-12-17)

- **Dos patrones fijos**: lunes a viernes y fin de semana. Cada uno tiene
  sus huecos (desayuno, comida, merienda, cena) con hora, nombre opcional
  ("Batido post-entreno") y alimentos habituales en gramos. Se llenan
  guardando un día ya apuntado desde Hoy. Patrones por día concreto: más
  adelante.
- **Nunca se registra solo.** El patrón rellena las cantidades, pero cada
  comida se repasa y se confirma con un toque; hasta entonces no cuenta. Así
  el recálculo del gasto se alimenta solo de lo que de verdad se comió.
- Un lote del patrón que se acaba se sustituye por el lote más nuevo de la
  misma receta (cocina por lotes: la misma comida se repite la semana).
- **Vista semanal**: 7 columnas, un punto por comida (apuntada, pendiente,
  "no la hice" o fuera de patrón). Un mes no cabe en la pantalla.
- **Avisos** opcionales 30 min después de cada hueco del patrón que siga
  vacío; se reprograman cada vez que cambia el registro.
- El recálculo del gasto no depende del patrón: usa la media semanal.

## Datos de alimentos y licencias

Orden de preferencia (Alberto, 2026-12-15): **agencias españolas, luego
británicas, y las de EE. UU. como tercera opción.** Detalle y método en
EVIDENCIA §8.

- **BEDCA (AESAN, España)**: primera opción, pero sus condiciones piden
  autorización expresa para usarla en una app. Hasta tenerla, no se incluye.
- **CoFID 2021 (Reino Unido)**: Open Government Licence v3.0, reutilizable
  con atribución. Fuente principal de los genéricos.
- **USDA FoodData Central (EE. UU.)**: dominio público. Solo donde CoFID no
  tiene el alimento.
- **Open Food Facts**: ODbL (atribución y compartir igual) para envasados.
  Mostrar atribución donde se vean sus datos; no mezclar su base con otras en
  una base cerrada. Identificar la app con un User-Agent propio.
- **CIQUAL** (Francia): licencia abierta; no prevista por ahora.
