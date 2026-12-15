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
| 7 | Foto del ticket → despensa | Bajo para el objetivo nutricional | Alto: los tickets abrevian nombres ("FILETE PECH POLLO") y no traen nutrientes | v3 o nunca |
| 8 | Foto del plato → kcal | Bajo: no se pueden ver gramos ni aceite | Alto | No |

### Crudo vs cocinado

- Regla de oro: **pesar en crudo** los ingredientes sueltos.
- En lotes no hace falta factor de cocción: se suman los nutrientes en crudo,
  se pesa la olla/bandeja entera ya cocinada y cada ración se calcula por
  proporción de peso. El agua que se pierde o se gana da igual.
- Para quien pese en cocinado, la base de alimentos ofrece entradas
  "cocinado" separadas; nunca mezclar un peso cocinado con un valor crudo.
- El aceite de cocinar se apunta entero en el lote.

### Despensa y caducidades (opinión)

Es otro producto (inventario), con mucho coste y poco efecto sobre si el
usuario cumple su fase. Propuesta: no hacerlo en el MVP. Si se hace, empezar
por lo barato: los ingredientes de los lotes descuentan de una despensa
opcional, y los básicos (aceite, sal, frutos secos) se marcan como "siempre
hay". El ticket, al final, y solo si se demuestra que se usa.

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
- Foto de plato → kcal; ticket → despensa.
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
- **v0.2**: código de barras (Open Food Facts), gasto adaptativo, progreso.
- **v0.3**: alérgenos, exportar/importar, fibra.
- **v0.4+**: OCR de etiqueta, texto libre, enlace con EarnBurn, despensa.

## Datos de alimentos y licencias

- **Open Food Facts**: ODbL (atribución y compartir igual). Mostrar atribución
  donde se vean sus datos; no mezclar su base con otras en una base cerrada.
  Identificar la app con un User-Agent propio.
- **USDA FoodData Central**: dominio público.
- **CIQUAL** (Francia): licencia abierta.
- **BEDCA** (España): comprobar condiciones de uso antes de incluirla.
