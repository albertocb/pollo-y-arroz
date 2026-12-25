# Base de evidencia

Las cifras que la app usa para objetivos, avisos y textos salen de aquí. Si
una cifra del código no está en este archivo, falta añadirla con su fuente o
sobra en el código. Cada regla dice de dónde viene y cuánta confianza merece.

Alcance: adultos sanos que entrenan con cargas buscando hipertrofia, **sin
esteroides anabolizantes ni agonistas de GLP-1**, no culturistas en
preparación de competición. La app no es consejo médico.

## 0. Las tres fases

- **Volumen:** superávit pequeño para ganar músculo con la mínima grasa posible
  (no el "bulking" de comer sin control).
- **Mantenimiento:** comer lo que se gasta, **de media** (isocalórico). Un
  superávit, aunque sea ligero, ya es volumen.
- **Definición:** déficit para perder grasa minimizando la pérdida de músculo (§2).

## 1. Volumen (superávit)

| Regla | Valor por defecto | Fuente |
|---|---|---|
| Superávit "ligero" | 5–15 % sobre el mantenimiento; empezar por ~5–10 % | Iraki et al. 2019 (10–20 %); Helms et al. 2023 (5 % vs 15 %) |
| Ritmo de ganancia | Principiante/intermedio 0,25–0,5 % del peso/semana; avanzado, menos | Iraki et al. 2019 |
| Superávits mayores | Añaden sobre todo grasa, no más músculo | Helms et al. 2023 (n=17, 8 semanas: evidencia limitada) |

**Regla de producto:** el objetivo se expresa como **ritmo de cambio del peso
(% por semana)**, no como kcal fijas. Las kcal se derivan del gasto estimado
(ver §4) y se recalculan.

## 2. Definición (déficit)

**Qué promete la app, con honestidad:** perder grasa **minimizando** la
pérdida de músculo, no "sin perder nada de músculo". En personas entrenadas
sin anabolizantes, un déficit con entrenamiento de fuerza y proteína alta suele
conservar casi toda la masa magra, pero no siempre toda, y menos cuanto más
magro se está. "Conservar todo el músculo" es lo que se suele ver con
esteroides, fuera del alcance de esta app.

| Regla | Valor por defecto | Fuente |
|---|---|---|
| Ritmo de pérdida | 0,5–1 % del peso/semana; por defecto 0,5–0,7 % | Helms, Aragon y Fitschen 2014 |
| Lento vs rápido | 0,7 %/sem conservó/ganó más masa magra que 1,4 %/sem | Garthe et al. 2011 (atletas de élite, muestra pequeña) |
| Déficit de ~150 kcal/día | **No es un mini cut.** Es ≈0,5 kg en 4 semanas en teoría, dentro del error de registro y de las oscilaciones de agua | Aritmética de balance energético + tolerancias de etiquetado UE |
| Masa magra en déficit | El déficit frena la ganancia de masa magra; hacia ~500 kcal/día de déficit la ganancia queda en torno a cero (la fuerza se mantiene mejor) | Murphy y Koehler 2022 (metaanálisis) |
| Muy poca grasa | En culturistas naturales que llegan a niveles de competición sí se pierde algo de masa magra | Rossow et al. 2013 (caso); Hulmi et al. 2017 (competidoras, n=50) |
| Recomposición | Ganar músculo mientras se pierde grasa ocurre sobre todo en principiantes, en quien vuelve tras un parón y con más grasa; en avanzados y delgados es marginal | Barakat et al. 2020 (revisión) |
| **Avisos de la app** | Si el ritmo real (tendencia de 2 semanas) pierde más del **1 %/semana**, o la proteína media de los últimos 7 días registrados (mínimo 3) baja de **1,6 g/kg** | Garthe 2011; Helms 2014; Morton 2018 |
| Mini cut | Fase **corta (2–6 semanas) y relativamente agresiva** (≈0,75–1 %+/sem) tras un volumen. Concepto de práctica, con poca evidencia directa | Consenso práctico; marcar como baja confianza |
| Duración | No hay un máximo basado en evidencia; depende de cuánta grasa hay que perder y del ritmo. 8–16 semanas es lo habitual; más largo es posible pero cuesta más adherencia y aumenta el riesgo de perder masa magra cuanto más magro se está | Helms 2014; juicio práctico |
| Pausas de dieta | Opcionales, como herramienta de adherencia. En entrenados (ICECAP) la pérdida de grasa y de masa libre de grasa fue similar con y sin pausas | Peos et al. 2021 (ICECAP) |
| Adaptación metabólica | Existe y baja el gasto más de lo que predice la pérdida de peso, en buena parte por menos actividad espontánea (NEAT). Por eso el gasto se re-estima, no se asume fijo | Helms 2014 |

## 3. Proteína

| Regla | Valor por defecto | Fuente |
|---|---|---|
| Mantenimiento/volumen | ≥1,6 g/kg/día (meseta media 1,62; usar hasta ~2,2 como margen) | Morton et al. 2018 |
| Definición | 2,3–3,1 g/kg de **masa magra**/día | Helms, Aragon y Fitschen 2014 |
| Reparto | 3–6 comidas; ~0,4–0,5 g/kg por comida | Helms 2014 |
| **Por defecto en la app** | Volumen/mantenimiento: **1,8 g/kg** de peso (en la meseta de Morton, con margen). Definición: **2,5 g/kg de masa magra** si hay % de grasa; si no, **2,2 g/kg de peso** (≈2,6 g/kg de masa magra con un 15 % de grasa) | Morton 2018; Helms 2014; la aproximación sin % de grasa es juicio práctico |
| Grasa | **25 % de las kcal** (rango 15–30 %), nunca por debajo de **0,5 g/kg** | Helms 2014 (15–30 % en definición); Iraki 2019 (0,5–1,5 g/kg en volumen) |
| Carbohidratos | Lo que queda tras proteína y grasa | Iraki 2019; Helms 2014 |
| Aminoácidos esenciales | En una dieta omnívora con proteína suficiente quedan cubiertos. **No se registran uno a uno**; como mucho, aviso de calidad en comidas solo vegetales | Juicio práctico |

## 4. Gasto energético (mantenimiento)

- Las fórmulas (Mifflin-St Jeor, Katch-McArdle) solo sirven para **arrancar**.
  Mifflin-St Jeor acierta dentro de ±10 % en ~70–80 % de los adultos no
  obesos (Frankenfield 2005), así que la app muestra el objetivo con un
  **rango de ±10 %**. Con % de grasa se usa Katch-McArdle (370 + 21,6 × masa magra).
- Factores de actividad sobre el gasto en reposo: 1,2 / 1,375 / 1,55 / 1,725 / 1,9
  (sedentaria → muy alta). Es una **convención práctica con poca validación**;
  por eso se pide elegir el más bajo si hay duda y el gasto se re-estima.
- Tras 2–3 semanas, el gasto se estima con los datos del propio usuario:
  ingesta registrada + **tendencia** del peso (media móvil exponencial, no
  pesadas sueltas). Es la forma de detectar a quien cree estar en volumen y
  en realidad está en mantenimiento.
- **Cómo lo hace la app** (`src/domain/energy/adaptive.ts`). Es balance
  energético aplicado; las cifras concretas son **juicio práctico**, no
  salen de un estudio:
  - Mantenimiento = ingesta media de los días registrados − (cambio de la
    tendencia × 7700 kcal/kg) ÷ días, sobre una ventana de **21 días**.
  - Se recalcula **cada lunes** con las 3 semanas hasta el domingo. Hace
    falta un mínimo de **14 días registrados** y **8 pesadas** en la ventana;
    si no, se mantiene la estimación anterior.
  - La fórmula es el punto de partida y cada semana la estimación se mueve
    hacia lo medido **como mucho 150 kcal/día**, para que una semana rara
    (retención de agua, un viaje) no dispare el objetivo.
  - Un valor medido por debajo del gasto en reposo o por encima de 2,5 veces
    ese gasto se recorta: eso indica registros incompletos, no el cuerpo.
  - Con datos propios el rango mostrado pasa de ±10 % a **±5 %** (sigue
    habiendo error de registro, de etiquetas y de la regla de 7700 kcal/kg).
- Los días **sin nada registrado no cuentan como cero**: se dejan fuera y la
  app avisa de cuántos hay. Los días con menos del **40 %** del gasto
  estimado registrado se tratan como incompletos y también se dejan fuera
  (juicio práctico: un día así casi siempre es un registro a medias).
- El usuario puede **marcar un día como incompleto** (desde Hoy o desde los
  últimos 7 días en Progreso, con una confirmación). Ese día se queda en el
  diario pero no entra en el cálculo. La app **no bloquea** el registro de
  días siguientes por un hueco: bloquear invita a rellenar con cifras
  inventadas, y un dato falso engaña al cálculo más que un hueco.
- 1 kg de cambio de peso ≈ 7700 kcal es una aproximación grosera; usar
  ventanas largas y mostrar rangos, no falsa precisión.

## 5. Error de medida (por qué mostrar rangos)

- Las etiquetas de la UE admiten tolerancias amplias respecto al valor real
  (p. ej. ±20 % para nutrientes entre 10 y 40 g/100 g). Guía de tolerancias
  de la Comisión Europea.
- El peso diario oscila 1–2 kg por agua, sal, glucógeno y, en mujeres, por el
  ciclo menstrual.
- Básculas de bioimpedancia y estimaciones visuales de % de grasa tienen
  errores de varios puntos: sirven para tendencia personal, no como verdad.

## 6. Alérgenos

Los 14 alérgenos de declaración obligatoria en la UE (Reglamento 1169/2011,
anexo II): cereales con gluten, crustáceos, huevo, **pescado**, cacahuete,
soja, leche, frutos de cáscara, apio, mostaza, sésamo, sulfitos, altramuz y
moluscos. La alergia al pescado existe y suele ser persistente en adultos.
El Reino Unido exige los mismos 14
([guía técnica](https://www.gov.uk/government/publications/food-allergen-labelling-and-information-requirements-technical-guidance/food-allergen-labelling-and-information-requirements-technical-guidance)).

- El «puede contener» es información **voluntaria** (misma guía, párrafo 25): que
  no aparezca no demuestra que no haya trazas.
- Open Food Facts lo rellenan voluntarios y su lectura automática falla. En la
  ficha de la barrita Mars (5000159407236, servidor de pruebas, 2026-12-24) solo
  dedujo leche y soja, aunque los ingredientes incluyen malta de cebada y clara
  de huevo. Por eso en la app solo añade avisos.
- A muchas fichas de Open Food Facts les falta el alérgeno: de 12 leches
  Cowbelle, 7 no lo tenían (servidor de pruebas, 2026-12-25). Por eso la app
  también usa la categoría del producto y el alimento parecido que elige el
  usuario. El nombre solo es una pista: dice «probablemente lleva» y pide
  confirmación, sin afirmarlo.
- Qué lleva cada alimento genérico: `src/domain/allergens/generic.ts`, revisado
  a mano. Es criterio propio, prudente: ante la duda, «sin confirmar».
- La fenilcetonuria (el aviso «contiene una fuente de fenilalanina») es una
  enfermedad metabólica, no una alergia, y la app no la cubre.

## 7. Seguridad

- No proponer ritmos por encima de los de §1–§2 sin aviso explícito.
- Suelo de ingesta y aviso si el usuario fija objetivos extremos. En la app:
  el objetivo **nunca baja del gasto en reposo estimado** (juicio práctico,
  más conservador que los suelos fijos de 1200/1500 kcal) y se avisa si el
  ritmo elegido sale de los rangos de §1–§2.
- Los deportes estéticos tienen más riesgo de trastornos de la conducta
  alimentaria y de la imagen corporal (Helms 2014): la app permite ocultar
  números y no premia la restricción.

## 8. Datos de alimentos

**Orden de preferencia de las fuentes** (decidido por Alberto el 2026-12-15):
1. **España: BEDCA (AESAN).** Aún no incluida: sus condiciones exigen
   autorización expresa de AESAN/BEDCA para cualquier uso electrónico que no
   sea personal, educativo o no comercial, y obligan a citar "AESAN/BEDCA Base
   de Datos Española de Composición de Alimentos v1.0 (2010)". Pendiente de
   pedir esa autorización (bedca.adm@gmail.com).
2. **Reino Unido: CoFID 2021** (McCance and Widdowson's Composition of Foods
   Integrated Dataset), Open Government Licence v3.0: se puede reutilizar con
   atribución. Es la fuente principal de los genéricos incluidos; cada uno
   lleva su código de CoFID.
3. **EE. UU.: USDA FoodData Central, SR Legacy** (dominio público), solo como
   tercera opción, donde CoFID no tiene el alimento o le falta la fibra.

**Mismo criterio que las etiquetas de la UE** (Reglamento 1169/2011, anexo
XIV), para que genéricos y envasados escaneados sumen igual:
- Carbohidratos en peso y **sin fibra**. CoFID los da como equivalentes de
  monosacáridos: se pasan a peso dividiendo el almidón entre 1,10 y los
  disacáridos entre 1,05. USDA incluye la fibra en los carbohidratos: se resta.
- Energía = 4 kcal/g proteína + 4 kcal/g carbohidratos + 9 kcal/g grasa +
  2 kcal/g fibra + 7 kcal/g alcohol. Por eso las kcal de verduras y legumbres
  salen algo por encima de las de CoFID, que no cuenta la fibra.
- Excepciones documentadas en el código: cerveza (USDA, kcal del alcohol) y
  zumo de limón (sus carbohidratos son sobre todo ácido cítrico).

Los datos de `src/sources/genericFoods.ts` se generan de la hoja oficial de
CoFID (tabla 1.3, Proximates); un test comprueba que las kcal de cada alimento
de CoFID salen de sus macros con esos factores.

**Tabla CoFID completa como respaldo del escaneo** (Alberto, 2026-12-21). La
app incluye también las ~2.850 filas de CoFID 2021 (`src/sources/cofidFoods.ts`,
generada por `scripts/cofid_full.py` con el mismo criterio). No entran en la
lista de alimentos: cuando Open Food Facts no conoce un producto o le faltan
valores, la app propone los alimentos más parecidos por nombre (primero los
genéricos incluidos, luego CoFID) y el usuario elige uno y lo compara con la
etiqueta. Diferencias con los genéricos seleccionados: la fibra que CoFID no
midió ("N") queda como «sin dato», no 0 g; se omiten las 34 filas sin
proteína, grasa o carbohidratos; y el estado (crudo, cocinado o listo) se
deduce del nombre. Atribución OGL v3 visible al usar sus valores. CoFID no
tiene la alubia negra (caraotas): se añade de USDA SR Legacy (16014 y 16015).

**Líquidos: por volumen, no por peso** (Alberto, 2026-12-25). Las etiquetas de
las bebidas dan los valores por 100 ml. La app los guarda por 100 g, como todo
lo demás, junto con la densidad usada. Al apuntar en ml se usa esa misma
densidad, que así se anula: el resultado es exactamente el de la etiqueta. La
densidad solo influye al **pesar** un producto etiquetado por 100 ml (en el
aceite, un 8–9 % más de kcal que tratando los gramos como ml).

| Producto (por su nombre) | g/ml | Fuente |
|---|---|---|
| Leche, bebida de avena o de soja | 1,03 | FAO 1,03–1,036; FSANZ 1,03–1,04 |
| Aceite (o 80 g de grasa o más) | 0,92 | FAO 0,918 (oliva); FSANZ 0,91–0,92 |
| Zumo | 1,05 | FAO 1,04–1,06; FSANZ 1,05 |
| Licores de unos 40° | 0,95 | FAO 0,950; FSANZ 0,95–0,96 |
| Sirope | 1,33 | FAO 1,31–1,38; FSANZ 1,33–1,39 |
| Leche condensada / evaporada / de coco | 1,29 / 1,07 / 1,01 | FSANZ |
| Nata muy grasa («double cream») | 0,94 | FAO |
| Helado | 0,56 | FSANZ (0,55–0,63 según la grasa) |
| Lo demás (agua, vino, cerveza, refrescos, vinagre) | 1 | Entre 0,99 y 1,04 en ambas |

Son valores típicos, no de cada marca. En Open Food Facts lo vendido en ml se
toma por 100 ml aunque la ficha ponga «100 g», salvo el helado, que suele
etiquetarse por 100 g; el usuario lo ve y puede cambiarlo.

**Códigos internos de cadena.** Los códigos de 8 cifras que empiezan por 0 o 2
(y los de tienda de 13 cifras que empiezan por 2) son números de circulación
restringida de GS1: cada cadena (Aldi y Lidl en el Reino Unido, por ejemplo)
los asigna por su cuenta, así que no son únicos en el mundo. Si Open Food
Facts tiene uno de esos códigos solo para otros países, la app avisa de que
puede ser otro producto.

## 9. Fibra

La fibra no es un macro "opcional": comer más se asocia a menos mortalidad,
enfermedad cardiovascular, diabetes tipo 2 y cáncer colorrectal, con una
relación dosis-respuesta (Reynolds 2019: metaanálisis de 185 estudios
prospectivos y 58 ensayos; el mayor beneficio entre 25 y 29 g/día y quizá más
por encima). La evidencia sobre enfermedad es **observacional**; los ensayos
sí muestran mejoras en peso, presión arterial y colesterol.

**Objetivo de la app (mínimo orientativo, no límite):**
- **14 g por cada 1000 kcal** del objetivo del día (ingesta adecuada del
  IOM 2005, que escala con lo que se come).
- **Nunca menos de 25 g/día**, la ingesta adecuada para adultos de la EFSA
  (2010).
- Pasarse no se marca como exceso. Con mucha fibra conviene subir poco a
  poco y beber agua, pero no hay un máximo establecido.

**Dato que falta ≠ 0 g.** Si un alimento no trae la fibra (etiqueta sin ella,
producto de Open Food Facts incompleto), se guarda como "sin dato". La fibra
del día se muestra entonces como "≥ X g" y se dice cuántos alimentos no la
tienen. Al apuntar uno de ellos se puede completar desde la etiqueta.
Al actualizar a esta versión, los alimentos propios con 0 g de fibra y al
menos 1 g de carbohidratos pasan a "sin dato" (antes un campo vacío se
guardaba como 0); los que no tienen carbohidratos (carne, pescado, huevo,
aceite) conservan su 0.

## 10. Agua, cafeína y suplementos

La app **registra** lo que se toma; no recomienda suplementos.

| Sustancia | Valor en la app | Fuente |
|---|---|---|
| Agua | Objetivo de **bebida**: 2,0 L/día (hombre) o 1,6 L/día (mujer), editable. Es el 80 % del agua total adecuada (2,5 y 2,0 L); el 20 % restante suele venir de la comida. Pasarse no se marca | EFSA 2010 (agua) |
| Cafeína | **Límite**, no objetivo: 400 mg/día y 200 mg por toma en adultos sanos. El usuario puede bajarlo, no subirlo. En embarazo o lactancia, 200 mg/día | EFSA 2015 (cafeína) |
| Un café | 107 mg por 250 ml, editable | Gardiner et al. 2023 |
| Creatina monohidrato | 5 g por toma por defecto; bastan 3–5 g/día y la fase de carga no es necesaria | Antonio et al. 2021 |
| Vitamina D | La dosis del usuario. Aviso por encima de 100 µg/día (4000 UI; 1 µg = 40 UI). Referencia: 15 µg/día, menos con sol | EFSA 2023 (máximo tolerable); EFSA 2016 (ingesta adecuada) |
| Vitamina C | La dosis del usuario. Referencia: 110 mg/día (hombre) y 95 mg/día (mujer), contando la dieta | EFSA 2013 |
| Colágeno | La dosis del usuario, **sin objetivo y sin sugerirlo nunca** | Ver abajo |

- **Solo se conoce lo que viene de suplementos**, no las vitaminas de la
  comida: la app no dice nunca que "falta" una vitamina.
- **Creatina y peso.** Al empezar puede haber retención de agua, sobre todo
  dentro del músculo (Antonio 2021). Como el mantenimiento se calcula con el
  peso (§4), puede salir algo más bajo de lo real unas semanas. Se avisa al
  dar de alta la creatina; el cálculo no se toca.
- **Cafeína y sueño.** Para no perder sueño, 8,8 h entre un café (107 mg) y
  acostarse, y 13,2 h con un preentreno (217,5 mg) (Gardiner 2023). La app aún
  no avisa de esto.

### Colágeno: por qué lleva un aviso

La app dice que "no está demostrado" que sirva para lo que se suele tomar, no
que "no haya estudios": los hay, pero débiles.

| Para qué | Qué se sabe | Fuente |
|---|---|---|
| Tendones | Tendón algo más grueso, sin mejora de sus propiedades mecánicas; certeza muy baja | Metaanálisis, Sports Med 2024 |
| Piel | Sin beneficio en los ensayos de alta calidad ni en los que no pagó la industria (23 ensayos) | Myung y Park 2025, leído en un resumen |
| Uñas | Un estudio de 2017 con 25 personas y sin grupo de control: no permite concluir nada | Resumen de ZOE |
| Articulaciones sanas | Relación causa-efecto no establecida | EFSA 2011 |
| Artrosis de rodilla | Algo menos de dolor, pero todos los ensayos con alto riesgo de sesgo | Metaanálisis, 2023 |
| Músculo | Estimula la síntesis de proteína muscular menos que el suero o la lactoalbúmina | Oikawa 2020, en la revisión de 2021 |

## 11. Reparto entre días de entreno y de descanso

- **Se reparte la misma media semanal, no se añade nada.** El mantenimiento
  medido (§4) sale de lo que se come y de la tendencia del peso, así que ya
  incluye los entrenos: sumar kcal por entrenar las contaría dos veces.
- **Es sobre todo una comodidad.** Una revisión de 49 estudios encuentra que
  los hidratos apenas cambian el rendimiento de fuerza, estando comido, en
  sesiones de hasta 10 series por grupo muscular; con más volumen podrían
  ayudar (Henselmans et al. 2022, leída por resumen). La app lo dice y lo trae
  apagado.
- **Diferencia: 15 % del objetivo diario** entre un día de entreno y uno de
  descanso. Es **juicio práctico**, no sale de un estudio.
- Solo cambian los hidratos: proteína, grasa y fibra son las de la media.
- **Suelo:** un día de descanso nunca baja del gasto en reposo (§7) ni se queda
  sin hidratos; si hace falta, se reduce la diferencia y se mantiene la media.
- **Cambios a mitad de semana** (de lunes a domingo): los días pasados conservan
  el objetivo que tuvieron y lo que falta se reparte entre los que quedan. Se
  descuenta el objetivo, **no lo que se comió**, para no empujar a compensar un
  exceso ni un día corto (§7).
- El recálculo de cada lunes usa 3 semanas completas, así que el reparto no lo
  altera. Límite conocido: si solo faltan por apuntar días de un mismo tipo, la
  ingesta media sale algo desviada.

## Fuentes

- Iraki J, Fitschen P, Espinar S, Helms E. *Nutrition Recommendations for Bodybuilders in the Off-Season.* Sports 2019. https://pmc.ncbi.nlm.nih.gov/articles/PMC6680710
- Helms ER et al. *Effect of small and large energy surpluses on strength, muscle, and skinfold thickness in resistance-trained individuals.* Sports Med Open 2023. https://pmc.ncbi.nlm.nih.gov/articles/PMC10620361/
- Helms ER, Aragon AA, Fitschen PJ. *Evidence-based recommendations for natural bodybuilding contest preparation: nutrition and supplementation.* JISSN 2014. https://pmc.ncbi.nlm.nih.gov/articles/PMC4033492
- Garthe I et al. *Effect of two different weight-loss rates on body composition and strength and power-related performance in elite athletes.* IJSNEM 2011.
- Morton RW et al. *A systematic review, meta-analysis and meta-regression of the effect of protein supplementation on resistance training-induced gains in muscle mass and strength.* Br J Sports Med 2018. https://pmc.ncbi.nlm.nih.gov/articles/PMC5867436/
- Peos JJ et al. *A 1-week diet break improves muscle endurance during an intermittent dieting regime in adult athletes (ICECAP).* PLOS ONE 2021. https://pmc.ncbi.nlm.nih.gov/articles/PMC7906362
- Comisión Europea. *Guidance document on tolerances for nutrition labelling.* https://food.ec.europa.eu/food-safety/labelling-and-nutrition/food-information-consumers-legislation/guidance-documents_en
- Murphy C, Koehler K. *Energy deficiency impairs resistance training gains in lean mass but not strength: a meta-analysis and meta-regression.* Scand J Med Sci Sports 2022.
- Rossow LM et al. *Natural bodybuilding competition preparation and recovery: a 12-month case study.* Int J Sports Physiol Perform 2013.
- Hulmi JJ et al. *The effects of intensive weight reduction on body composition and serum hormones in female fitness competitors.* Front Physiol 2017.
- Barakat C et al. *Body recomposition: can trained individuals build muscle and lose fat at the same time?* Strength Cond J 2020.
- Mifflin MD, St Jeor ST et al. *A new predictive equation for resting energy expenditure in healthy individuals.* Am J Clin Nutr 1990. https://pubmed.ncbi.nlm.nih.gov/2305711/
- Frankenfield D, Roth-Yousey L, Compher C. *Comparison of predictive equations for resting metabolic rate in healthy nonobese and obese adults: a systematic review.* J Am Diet Assoc 2005. https://pubmed.ncbi.nlm.nih.gov/15883556/
- USDA FoodData Central (SR Legacy). https://fdc.nal.usda.gov/
- Reglamento (UE) 1169/2011. https://eur-lex.europa.eu/eli/reg/2011/1169/2011-12-12/eng
- Public Health England / OHID. *McCance and Widdowson's The Composition of Foods Integrated Dataset 2021.* Open Government Licence v3.0. https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid
- AESAN/BEDCA. *Base de Datos Española de Composición de Alimentos v1.0 (2010)* y condiciones de uso. https://www.bedca.net/bdpub/UsoBD.pdf
- Reglamento (UE) 1169/2011, anexo XIV (factores de conversión para el valor energético).
- FAO/INFOODS. *Density Database Version 2.0.* 2012. https://www.fao.org/4/ap815e/ap815e.pdf
- Food Standards Australia New Zealand (FSANZ). *Specific gravities.* https://www.foodstandards.gov.au/business/labelling/nutrition-panel-calculator/specific-gravities
- Reynolds A, Mann J, Cummings J et al. *Carbohydrate quality and human health: a series of systematic reviews and meta-analyses.* Lancet 2019;393:434–445. https://pubmed.ncbi.nlm.nih.gov/30638909/
- EFSA Panel on Dietetic Products, Nutrition and Allergies. *Scientific Opinion on Dietary Reference Values for carbohydrates and dietary fibre.* EFSA Journal 2010;8(3):1462. https://www.efsa.europa.eu/en/efsajournal/pub/1462
- Institute of Medicine. *Dietary Reference Intakes for Energy, Carbohydrate, Fiber, Fat, Fatty Acids, Cholesterol, Protein, and Amino Acids.* National Academies Press, 2005. https://nap.nationalacademies.org/catalog/10490
- EFSA. *Scientific Opinion on Dietary Reference Values for water.* EFSA Journal 2010. https://core.ac.uk/download/13780775.pdf
- EFSA. *Scientific Opinion on the safety of caffeine.* EFSA Journal 2015;13(5):4102. https://www.efsa.europa.eu/en/topics/topic/caffeine
- Gardiner C et al. *The effect of caffeine on subsequent sleep: a systematic review and meta-analysis.* Sleep Med Rev 2023. https://pubmed.ncbi.nlm.nih.gov/36870101/
- Antonio J et al. *Common questions and misconceptions about creatine supplementation.* JISSN 2021. https://pmc.ncbi.nlm.nih.gov/articles/PMC7871530
- EFSA. *Scientific opinion on the tolerable upper intake level for vitamin D.* EFSA Journal 2023. https://pmc.ncbi.nlm.nih.gov/articles/PMC10407748
- EFSA. *Dietary reference values for vitamin D.* EFSA Journal 2016;4547. https://efsa.europa.eu/en/efsajournal/pub/4547
- EFSA. *Scientific Opinion on Dietary Reference Values for vitamin C.* EFSA Journal 2013. https://orbit.dtu.dk/en/publications/efsa-nda-panel-efsa-panel-on-dietetic-products-nutrition-and-alle-83/
- Metaanálisis de péptidos de colágeno en tendón, músculo y fuerza. Sports Med 2024. https://link.springer.com/article/10.1007/s40279-024-02079-0
- Metaanálisis de colágeno y piel (Myung y Park 2025): https://pubmed.ncbi.nlm.nih.gov/40761858/ ; resumen: https://sciencedaily.com/releases/2026/01/260129080443.htm
- Uñas, resumen del estudio de 2017: https://zoe.com/learn/collagen-products-skin-hair-nails
- EFSA. *Collagen hydrolysate and maintenance of joints.* EFSA Journal 2011;2291. https://doaj.org/article/5d89c3866a4f4f969b4efa3e031435f2
- *Analgesic efficacy of collagen peptide in knee osteoarthritis: a meta-analysis of randomized controlled trials.* 2023. https://pmc.ncbi.nlm.nih.gov/articles/PMC10505327/
- Revisión de 2021 sobre péptidos de colágeno (incluye Oikawa 2020), tabla 4. https://pmc.ncbi.nlm.nih.gov/articles/PMC8521576/table/Tab4
- Henselmans M et al. *The Effect of Carbohydrate Intake on Strength and Resistance Training Performance: A Systematic Review.* Nutrients 2022;14(4):856. https://www.mdpi.com/2072-6643/14/4/856/htm
