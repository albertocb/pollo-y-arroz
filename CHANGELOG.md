# Cambios

Formato: una sección por versión publicada, la más reciente arriba.

## v0.3.0 — 2026-12-17

### Mantenimiento con tus datos reales

- Cada lunes el mantenimiento estimado se ajusta con lo que comes y tu peso
  en tendencia de las últimas semanas, con un cambio máximo por semana; la
  fórmula solo arranca.
- Marcar un día como incompleto para que no cuente en el cálculo. Los días
  sin registros o muy por debajo del gasto tampoco cuentan.

### Patrones de comidas

- Dos patrones, lunes a viernes y fin de semana, con la hora y el nombre de
  cada comida y sus cantidades habituales. Se crean guardando un día apuntado.
- En Hoy, cada comida del patrón aún sin apuntar se puede repasar (cantidades
  ya puestas, corregibles) y confirmar, o marcar como "hoy no la hice". Nada
  se apunta sin confirmar.
- Vista de la semana con un punto por comida y día.
- Avisos opcionales si una comida del patrón sigue sin apuntar.
- Aviso en Hoy de las comidas del patrón sin cerrar de días anteriores, con
  acceso directo para confirmarlas o marcarlas como no hechas. No bloquea nada.

### Tema

- La app abre con su tema claro aunque el móvil esté en oscuro. En Perfil ›
  Apariencia: claro, oscuro o como el móvil.

## v0.2.0 — 2026-12-16

Primera versión publicada. Incluye todo lo de la v0.1, que no llegó a publicarse por separado.

### Recetas, escaneo y fuentes de alimentos

- Escanear el código de barras de un envase (o escribirlo) y traer sus
  valores de Open Food Facts, revisables antes de guardar; si no está, se crea
  con su etiqueta y queda guardado con ese código. Lo ya escaneado funciona
  sin internet.
- Recetas: cantidades habituales en crudo, foto del plato guardada solo en el
  móvil, "congela bien / regular / mal" y notas.
- Cocinar una tanda desde una receta: escalar ×0,5–×2, cambiar cantidades o
  ingredientes sin tocar la receta (u opcionalmente guardarlas en ella), y ver
  los cambios de cada tanda respecto a la receta.
- Convertir un lote ya cocinado en receta.
- Alimentos genéricos de la tabla británica CoFID 2021 (USDA solo donde falta
  el alimento), con carbohidratos y kcal calculados como en las etiquetas de
  la UE. Nuevos: chorizo, mango, sandía y zumo de limón.

### Base (v0.1)

- Andamiaje: Expo SDK 58, Expo Router, SQLite con Drizzle, tema cálido provisional y cinco pestañas.
- Lógica de peso en tendencia y de raciones de lotes, con tests.
- v0.1: perfil con fase (volumen, mantenimiento, definición) y ritmo en % por
  semana; objetivos diarios de kcal (con rango ±10 %), proteína, carbohidratos
  y grasa derivados de la fase y del peso en tendencia, con suelo de seguridad.
- v0.1: 55 alimentos genéricos (USDA) en crudo, cocinado o listos para comer;
  búsqueda sin acentos, recientes y alimentos propios desde la etiqueta.
- v0.1: lotes de batch cooking (ingredientes en crudo + peso cocinado + tuppers)
  y raciones por peso o por tuppers que descuentan lo que queda.
- v0.1: pantalla Hoy con kcal restantes, macros y comidas del día; Progreso
  con peso diario, tendencia, gráfica y ritmo real frente al objetivo.
- Definición descrita con honestidad: "perder grasa minimizando la pérdida de
  músculo". Avisos en Progreso si pierdes más del 1 % por semana o comes
  menos de 1,6 g/kg de proteína. Mantenimiento descrito como isocalórico.
