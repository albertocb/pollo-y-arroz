# Modo cocina y recetas: resumen ejecutivo

**Estado: fase 1 («La hoja») programada, sin publicar.** Alberto dio el visto bueno
el 2026-12-30. El modo cocina, las versiones de una receta, las conversiones de
medidas y las fichas de técnica siguen siendo ideas; lo hablado el 2026-12-25 está
más abajo. Las fichas de técnica quedan como punto aparte: no se borran.

## En pocas palabras

Son dos apartados distintos que se enlazan:

- **Recetas**: qué se cocina y cómo. Ingredientes, medidas, herramientas,
  preparación, cocción, reposo, notas y técnicas. Es la información guardada.
- **Modo cocina**: la ayuda mientras se cocina. Usa la receta para enseñar qué
  toca, en qué orden y cuánto dura, sin tocar la pantalla con las manos sucias.

En un guiso lo difícil es el **orden y los tiempos**; en repostería, las
**cantidades y las condiciones** (horno, molde, batido). La idea común: la app
recuerda, calcula y compara, pero **decide quien cocina**.

Primero van las recetas, porque el modo cocina depende de ellas.

## Fase 1: la hoja (programada)

Al abrir una receta se ve **una hoja de cuaderno**, una sola página para leer
mientras se cocina, sin pantallas intermedias.

- **Todo es opcional** salvo el nombre y un ingrediente. Lo que no se rellena no
  aparece en la hoja, y las recetas anteriores se ven bien sin tocarlas.
- **Etapas** en orden, con cómo se hace, minutos (o de cuántos a cuántos), si va
  sola y cómo se sabe que está. Se quitan, se mueven, se repiten y se renombran.
- **Tipos** (plato de cuchara, bizcocho, plancha, al horno): copian sus etapas
  habituales en la receta y ahí se cambian libremente. Un tipo propio es escribir su
  nombre: la próxima vez propone las etapas de la última receta de ese tipo.
- **Ingredientes escritos como en cualquier receta** («1 cda. aceite de oliva
  14 g», «~400 g cebolla en dados (2 medianas)»). La app separa con reglas fijas,
  sin IA, la cantidad, la medida y cómo va; luego se toca el alimento. El mismo
  alimento puede ir en varias etapas.
- **Sin pesar**: sal, laurel o especias pueden ir solo como texto. No suman kcal,
  y la hoja lo dice. Cuentan para los alérgenos por su nombre («sin confirmar» o
  «probablemente lleva»), también en el lote. Un alimento sin gramos no se guarda
  hasta ponérselos o marcarlo «Sin peso»: sus kcal no se pierden en silencio.
- **Opcional**: fuera de las kcal de la receta. Al cocinar se marca lo que se le pone,
  y entonces suma.
- **Kcal y macros por ración como rango** cuando las raciones lo son (8 a 10). El
  tiempo es la suma de las etapas, sin descontar lo que se solape.
- **Horno** con dos temperaturas, sin y con ventilador, y moldes con su diámetro.
- **Lotes como antes**: los gramos de un alimento repetido se suman en una línea, y
  lo que no se pesa se guarda con el lote.
- La hoja es papel: **se queda clara también en modo oscuro**.

La fase 2 (versiones de una receta y sus cambios) no está hecha: la hoja no enseña
nada de versiones, y los datos no la impiden.

## 1. Lo que Alberto ha pedido o aprobado

### Recetas

- **Estructura constante**: título, ingredientes, preparación (*mise en place*),
  cocción, postcocción (reposar la carne, legumbres mejor al día siguiente) y
  notas, que en repostería serán más.
- **No es obligatorio rellenarlo todo.** Una pechuga a la plancha no puede exigir
  todos los apartados.
- **El peso es la base.** Tazas, cucharas y barras de mantequilla son otra forma
  de escribir o ver la receta, con avisos cortos cuando importa cómo se mide
  (harina suelta, sin compactar).
- **Conversiones de medidas** para repostería: ml a gramos según la densidad
  (aceite), cucharaditas y cucharadas a ras (levadura química, vainilla), unidades
  (huevos) y recetas en tazas.
- **Herramientas**: tipo de olla o sartén y, sobre todo en repostería, si se bate
  con amasadora, con batidora de mano o a mano.
- **Fichas de técnica** aparte, enlazadas desde las recetas: de 5 a 8 que se usen
  de verdad en una cocina de casa, no una enciclopedia. Quien ya sabe la técnica
  tiene que poder ignorarlas.
- **Los minutos son una guía a ojo**, porque dependen del grosor. En carnes, pollo
  y pescado se indica además la temperatura interior durante un tiempo mínimo,
  para quien tenga termómetro.
- **Cuaderno de repostería**: guardar las versiones que al usuario le funcionaron
  y en qué condiciones (ingredientes cambiados, tipo de horno, temperatura).

### Modo cocina

- Le gusta la idea, sobre todo para **organizar**: qué se prepara antes, qué tarda
  más y en qué orden entra cada cosa.
- **Tenerlo todo a la vista**, sin un asistente que obligue a pulsar «siguiente».
- La repostería necesita detalles propios que un guiso no necesita.

## 2. Propuestas de Claude sin confirmar

A Alberto le gustó el planteamiento general, pero estos detalles no los ha
aprobado uno por uno.

### Recetas

- Añadir **cuánto sale** (raciones o peso final), clave para los lotes. Mínimo
  obligatorio: título, ingredientes y cantidad.
- Cada paso puede llevar **cómo se sabe que está listo** («hasta que la cebolla
  esté transparente»), además del tiempo.
- Herramienta, velocidad y tiempo juntos en cada paso de repostería. En guisos
  basta una nota, salvo la olla a presión, que cambia los tiempos.
- Tocar la cantidad de un ingrediente para ver sus equivalencias, sin pantalla
  aparte, con una lista corta de ingredientes contrastados y siempre «unos X g».
- En cantidades muy pequeñas (levadura química), enseñar gramos **y** cuchara: una
  báscula normal no es precisa con 4 o 5 g.
- Cada ficha de técnica: qué necesitas, cómo se hace, cómo sabes que va bien y
  errores típicos. Para empezar: dorar, sofreír, olla a presión, hervir, hornear y
  cremar mantequilla con azúcar. En la receta queda solo lo propio del plato.
- **Sustituir no es convertir.** La mantequilla tiene cerca de un 80 % de grasa y
  el aceite casi un 100 %; además, batida con azúcar atrapa aire y el aceite no.
  Sería una función aparte.
- Porcentaje panadero y equilibrio de la fórmula solo como **avisos**, empezando
  por bizcochos, sin corregir recetas ni prometer resultados.
- El cuaderno **compara versiones** («un 20 % menos de grasa que la que te
  funcionó»), pero no deduce reglas: con pocas pruebas y varios cambios a la vez,
  daría consejos falsos.

### Modo cocina

- Letra grande y pantalla siempre encendida.
- Pasos con duración y con una marca: **te necesita** (dorar, sofreír) o **va
  solo** (remojo, olla a presión).
- **Contar hacia atrás** desde la hora de comer: «para comer a las 14:00, pon las
  caraotas en remojo esta noche».
- Pasos en paralelo: qué adelantar mientras la olla trabaja.
- El orden lo pone el usuario en la receta; la app no lo adivina.
- **Un solo modo** con campos extra para repostería (horno, temperatura, molde,
  porcentaje panadero), en vez de un «modo repostería» separado.

### Orden propuesto

1. Estructura de receta con pasos opcionales. **Hecho (fase 1).**
2. Conversión de medidas.
3. Modo cocina con guisos.
4. Fichas de técnica.
5. Cuaderno de repostería y, si se echa de menos, avisos de proporciones.

Riesgo que vigilar: que la app acabe siendo de repostería, cuando su uso central
es la cocina por lotes.

## 3. Lo que falta antes de programar el resto

- [ ] Alberto: receta de **caraotas negras** con carne y vegetales (ingredientes,
      pasos en orden y tiempos aproximados).
- [ ] Alberto: una receta modelo de **repostería**, por ejemplo un Victoria sponge.
- [ ] Analizar los **subtítulos** del vídeo «Cómo escribir una receta», de Sumito
      Estévez (https://www.youtube.com/watch?v=DIzme2irJFQ). Ya están descargados.
- [x] Comprobar que un guiso y un Victoria sponge caben en la estructura: metidos a
      mano en el emulador, caben los dos (2026-12-30).
- [ ] Confirmar con Alberto las propuestas del apartado 2.
- [ ] Contrastar con fuentes fiables y llevar a [EVIDENCIA.md](EVIDENCIA.md) las
      densidades, los pesos por taza y cuchara y las **temperaturas seguras** con
      su tiempo mínimo. Las cifras de este documento salen de la conversación y no
      están verificadas: no copiarlas a la app.

### Dónde están los subtítulos

En la carpeta `recursos_extra/` de la copia local de Alberto, no en el
repositorio. Son dos archivos `.srt` con el mismo contenido (`.es.srt` y
`.es-orig.srt`), así que basta con leer uno. Los dos están en `.gitignore` por su
nombre; el resto de la carpeta no se ignora. No se copia aquí la transcripción.
Son automáticos: pueden tener erratas y no recogen lo que solo se ve en pantalla.
