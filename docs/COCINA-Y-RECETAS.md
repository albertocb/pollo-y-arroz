# Modo cocina y recetas: resumen ejecutivo

**Estado: idea documentada, sin programar.** Recoge lo hablado con Alberto el
2026-12-25. No se empieza hasta que él aporte lo que falta (ver el final) y dé el
visto bueno. No tiene prioridad sobre lo que ya está en marcha.

## En pocas palabras

Son dos apartados distintos que se enlazan:

- **Recetas**: qué se cocina y cómo. Ingredientes, medidas, herramientas,
  preparación, cocción, reposo, notas y técnicas. Es la información guardada.
- **Modo cocina**: la ayuda mientras se cocina. Usa la receta para enseñar qué
  toca, en qué orden y cuánto dura, sin tocar la pantalla con las manos sucias.

En un guiso lo difícil es el **orden y los tiempos**; en repostería, las
**cantidades y las condiciones** (horno, molde, batido). La idea común: la app
recuerda, calcula y compara, pero **decide quien cocina**.

Primero van las recetas, porque el modo cocina depende de ellas. Hoy una receta
solo guarda nombre, ingredientes en gramos en crudo, foto, notas y si congela
bien: no tiene pasos, tiempos, técnicas ni herramientas.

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

1. Estructura de receta con pasos opcionales.
2. Conversión de medidas.
3. Modo cocina con guisos.
4. Fichas de técnica.
5. Cuaderno de repostería y, si se echa de menos, avisos de proporciones.

Riesgo que vigilar: que la app acabe siendo de repostería, cuando su uso central
es la cocina por lotes.

## 3. Lo que falta antes de programar

- [ ] Alberto: receta de **caraotas negras** con carne y vegetales (ingredientes,
      pasos en orden y tiempos aproximados).
- [ ] Alberto: una receta modelo de **repostería**, por ejemplo un Victoria sponge.
- [ ] Analizar los **subtítulos** del vídeo «Cómo escribir una receta», de Sumito
      Estévez (https://www.youtube.com/watch?v=DIzme2irJFQ). Ya están descargados.
- [ ] Comprobar que las dos recetas caben en la estructura; si caben, sirve para
      casi todo.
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
