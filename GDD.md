# Examen: Game Design Document (GDD)
### Del concepto a la biblia de producción de nuestro videojuego

# EL ESPECTRO

## 01 / PORTADA Y HIGH CONCEPT

### Elevator Pitch

Un consultor que lee microexpresiones persigue a un asesino que también sabe leer. Tres casos, cuatro sospechosos recurrentes y una sola pista verdadera por caso: cada arresto equivocado deja salir a El Espectro, y cada tácita que usas lo instruye sobre ti.

### Ficha del proyecto

| Campo | Definición |
| --- | --- |
| Integrante y rol | Kevin Alexander Llugcha Cepeda · Responsable individual del GDD. Diseño, narrativa, programación y arte procedimental según el historial del repositorio. |
| Título | El Espectro — Un caso para Julián Vance |
| Género | Thriller psicológico de deducción con decisiones irreversibles. Casos de investigación con estructura fija de tres actos y una campaña que se arrastra entre ellos. |
| Plataforma | Navegador de escritorio, teclado y ratón. Interfaz en español. Lienzo lógico de 1280 × 720 px con escalado FIT. |
| Público objetivo | Propuesta de diseño: desde 16 años, con interés en narrativa adulta, deducción y juegos donde equivocarse tiene consecuencias. Referencias: *Return of the Obra Dinn*, *Papers, Please*. |
| Estilo visual | Noir 2D vectorial: retratos SVG animados con microexpresiones, tablero de corcho con hilos, grano de película, viñeta y bandas cinematográficas. |
| Duración de partida | 35 a 50 minutos: tres casos, un acto final de tres fases y uno de ocho finales. |
| Motor | Phaser 3.90.0 local en `vendor/phaser.min.js`, sin CDN. HTML5, CSS3 y JavaScript modular. |

El juego no propone acción: propone lectura. El jugador no gana pulsando rápido, gana eligiendo qué mirar y a quién presionar. La ficción y la mecánica comparten una misma idea: **todo el mundo miente por algo, y mentir correctamente también cuesta**.

---

## 02 / PILARES DE DISEÑO (MDA)

### 01 La decisión cuesta algo

No existe una opción gratuita en todo el juego. Inspeccionar un objeto consume 1 de las 8 acciones del caso; el análisis profundo consume 2 y sube la fiabilidad de la pista a alta. Cada favor de laboratorio de Elena baja su confianza. La hipnosis ligera cuesta 7 puntos de cordura y 4 de confianza. Un interrogatorio dura 4 rondas como máximo: cada táctica gastada es un caso de menos. Si no hay coste, no hay decisión, y si no hay decisión, no hay thriller.

### 02 La mentira creíble antes que la pista clara

El juego debe poder engañarte con honestidad. Los tres sospechosos locales de cada caso se reparten los roles de culpable, inocente con secreto e inocente limpio, y el inocente con secreto también muestra microexpresiones falsas: miente por algo que no es un crimen. La coartada del culpable contiene exactamente una contradicción verificable, no tres. Ninguna pista resuelve el caso sola: cada objeto relevante apunta al culpable, pero la escena incluye siempre un objeto engañoso que parece incriminar a quien no debe.

### 03 La memoria se arrastra entre casos

Nada se reinicia al terminar un caso. Los cuatro sospechosos son recurrentes y recuerdan cómo los trataste: humillar a Pardo en el caso 1 cambia su comportamiento en el caso 3. Un inocente arrestado queda marcado y un testigo muerto suma una muerte evitable que nunca se borra. El Espectro también acumula memoria: si Julián fue brutal, su siguiente mensaje se burla de su método. El estado final del juego es la suma de todas las decisiones, no el resultado del último clic.

### Experiencia del jugador

| Mecánica | Dinámica en partida | Estética o emoción buscada |
| --- | --- | --- |
| Inspección de escena con acciones limitadas | Decidir qué objetos mirar y cuáles abandonar para siempre. | Escasez y tensión de agenda: el tiempo es visible. |
| Tácticas de interrogatorio frente a una línea base | Comparar el gesto actual con el tic natural del sospechoso antes de presionar. | Vigilancia, duda metódica, satisfacción del patrón detectado. |
| Clasificación de pistas en el tablero (confirmada / sospechosa / descartada) | Arriesgar una etiqueta que se paga después en el acto final. | Compromiso progresivo y miedo a haber cerrado mal una puerta. |
| Cordura y obsesión con umbrales 70 / 50 / 30 / 15 | Desconfiar de lo que la interfaz te muestra. | Paranoia ascendente y pérdida de control del propio juicio. |
| Acto final con decisiones irreversibles | Asumir que no hay vuelta atrás sobre ningún sospechoso. | Peso moral y alivio culpable al acertar. |

**Ritmo buscado.** Durante la escena del crimen, la mirada salta entre el contador de acciones y los marcadores del mapa. Durante el interrogatorio, entre el retrato y las barras ocultas. En el acto final, el documento deja de ser una herramienta y pasa a ser el terreno: el jugador rellena una matriz de 4 × 6 a mano y cada casilla es una afirmación que puede estar equivocada.

---

## 03 / CORE LOOP Y MECÁNICAS

### Ciclo de un caso

```
01 Inspeccionar          02 Interrogar             03 Clasificar
   Leer la escena           Romper o cerrar           Decidir qué es verdad
   8 acciones               6 tácticas / 4 rondas     Confirmada · Sospechosa · Descartada
        │                        │                        │
        └────────────────────────┴────────────────────────┘
                                 │
                    04 Veredicto ─┴─ 05 Consecuencia que sangra
                       Arrestar / no resolver      Testigo muerto, Elena baja,
                                                   El Espectro responde
                                        │
                              Siguiente caso · menos acciones · más ruido
```

**Segundo a segundo.** Leer el texto que se escribe a máquina, decidir si un objeto merece una de las ocho acciones, y elegir una táctica sabiendo que el sospechoso puede cerrarse el resto del caso.

**Minuto a minuto.** Vaciar la escena de lo irrelevante, construir una lectura de quién miente por qué, clasificar las pistas y decidir si se arriesga la hipnosis para abrir un recuerdo bloqueado.

**Ciclo largo de la campaña.** Tres casos → tablero de cierre → cuatro duelos en el orden que elija el jugador → enfrentamiento real → uno de ocho finales.

### Tabla de mecánicas principales

| Acción | Input | Regla | Resultado y feedback |
| --- | --- | --- | --- |
| Seleccionar / inspeccionar | Clic sobre el marcador del mapa | Cuesta 1 acción. Cada caso tiene 7 objetos: 4 relevantes, 2 de ruido y 1 engañoso. Lo no inspeccionado se pierde al cerrar la fase. | El texto aparece con efecto de máquina de escribir, destello ámbar sobre el marcador y el contador de acciones resta uno. |
| Análisis profundo | Clic en «profundizar» sobre un objeto ya inspeccionado | Cuesta 2 acciones. Eleva la fiabilidad de la pista de media a alta. Sin acciones, el botón se desactiva. | Sello de laboratorio sobre la ficha, etiqueta «ALTA» junto a la pista y un golpe seco de percusión. |
| Pedir análisis a Elena | Clic en «Elena, el laboratorio» | Descuenta confianza de Elena. Si su confianza es baja, el favor se niega. | Elena responde con una frase seca y la barra de Elena baja en tiempo real, a la vista del jugador. |
| Elegir táctica | Botón en pantalla (6 opciones) | Se compara la táctica con el perfil oculto del sospechoso. Si no encaja con su personalidad, gana resistencia y puede cerrarse o pedir abogado. | Microexpresión animada en el retrato (sudor, parpadeo, temblor de mandíbula), texto de reacción y caída o subida de la barra oculta de estrés. |
| Confrontar con pista | Botón, requiere pista descubierta | Si la pista es falsa o no fue descubierta por el jugador, se destruye credibilidad. | El sospechoso señala la contradicción; la barra de Elena baja 12 puntos. |
| Farol / mentira | Botón | Riesgo base del 30 % de ser descubierto, +22 % si la táctica no encaja y +16 % si el perfil es calculador. Si te descubre, se cierra el interrogatorio. | «Usted está mintiendo»: el retrato pasa a mirada frontal fija, Elena deja de anotar y la obsesión sube. |
| Hipnosis ligera | Botón, cuesta 7 de cordura | Puede abrir un recuerdo bloqueado del culpable o del inocente con secreto. Cada uso suma agresión interna. | Zoom lento al retrato, audio filtrado, la pantalla vibra y la viñeta se cierra. |
| Silencio táctico | Botón | Funciona contra orgullosos y calculadores; fracasa con ansiosos y empáticos. | Solo respiración y el tic del reloj: el silencio es el único feedback. |
| Clasificar pista | Arrastrar al tablero | Confirmada, sospechosa o descartada. Una clasificación errónea contamina el tablero de cierre del acto final. | Chincheta clavada, hilo tensado entre columna y sospechoso, el tablero se sacude. |
| Centrarse | Botón, cuesta 1 acción | Verifica si una pista en pantalla es real. Es la única defensa contra las alucinaciones por cordura baja. | El texto falso se disuelve en ruido; la pista real se confirma con un sello ámbar. |
| Rellenar la matriz del acto final | Clic en cada casilla | El jugador marca a mano la compatibilidad sospechoso / rasgo. No se autocompleta nunca. | La casilla alterna entre sí, no y vacío; con cordura baja, algunas ya aparecen rellenas con datos falsos. |

### Victoria y derrota

**Victoria.** Arrestar a El Espectro con confianza de Elena ≥ 60, obsesión < 70 y al menos 2 vidas salvadas activa el final de Justicia. El hito de evaluación del prototipo es superar los tres casos sin ejecutar a ningún inocente.

**Derrota.** No hay *game over* inmediato: hay deuda acumulada. Si el jugador descarta o ejecuta mal y llega al enfrentamiento sin opciones, o sin al menos 2 pistas verdaderas, El Espectro lo embosca. Con cordura en 0, el final es Locura.

**Al fallar un caso no se reinicia nada.** Se aplican consecuencias: −15 de cordura y +10 de obsesión por caso fallido, +1 muerte evitable si muere un testigo, y el siguiente caso arranca con menos acciones (el generador de escena calcula las acciones como 8 menos la penalización acumulada, con un mínimo de 1). La partida continúa cojeando, que es exactamente lo que se busca.

---

## 04 / NARRATIVA, MUNDO Y PERSONAJES

### Premisa

Julián Vance no es policía: es un consultor civil que gana dinero leyendo lo que la gente intenta esconder. Hace años, un asesino al que la prensa llama El Espectro mató a alguien cercano a él. Vance no lo denunció: lo estudió. Aprendió sus tics, sus rutinas y su manera de dejar pistas falsas, y desde entonces vive de encontrarlo otra vez.

Tres cuerpos después, la inspectora Elena Rojas lo contrata a regañadientes. Cuatro sospechosos de alto perfil aparecen en todos los casos y todos lo miran como si supieran quién es. El Espectro no huye: juega. Manda mensajes entre casos, planta pistas que incriminan a otros y, si le dan tiempo, convierte a un inocente en culpable perfecto.

### Personajes

| Nombre | Rol y motivación | Comportamiento o función jugable |
| --- | --- | --- |
| Julián Vance | Protagonista jugable. Busca al Espectro sin convertirse en él. | Dispone de seis tácticas, gasta cordura con la hipnosis y las mentiras, y a cordura baja empieza a ver pistas y microexpresiones que no existen. |
| Inspectora Elena Rojas | Aliada y jueza moral. Quiere cerrar casos sin mancharse. | Barra de 0 a 100 que se mueve durante el interrogatorio. Con 60 o más da opinión honesta en el tablero de cierre y habilita análisis de laboratorio; por debajo de 35 su opinión se vuelve sesgada o desaparece. Cada favor de laboratorio le cuesta confianza. |
| Arturo León — Fiscal Director | Silenciar el soborno que financió la carrera de su hijo. | Personalidad orgullosa. Resiste empatía falsa y farol, se quiebra con provocación y silencio. Tell al mentir: se toca el anillo. |
| Valeria Cruz — Médica Forense | Que nadie revise sus autopsias anteriores. | Personalidad calculadora. Resiste provocación e hipnosis, cae ante silencio táctico y confrontación. Tell al mentir: redondea las horas. |
| Ricardo Pardo — Comisario | Pagar una deuda con un prestamista sin perder la placa. | Personalidad impulsiva. Resiste silencio y empatía, cae con farol y provocación. Tell al mentir: se ríe antes de terminar la frase. |
| Lucía Brandt — Abogada | Que no se repita el caso que la marcó. | Personalidad empática. Resiste confrontación y silencio, cae con empatía y farol. Tell al mentir: sonríe un instante de más. |
| El Espectro | Antagonista activo. Uno de los cuatro anteriores. | Observa y adapta el tono de sus mensajes al historial del jugador (brutal, salvador, culpable o acorralado). Planta pistas trampa que incriminan a otro sospechoso y, en el acto final, copia las tácticas que el jugador usó contra él. |

### El Espectro como sistema, no como cameo

El Espectro no es un personaje que aparece al final: es una variable oculta que opera desde la primera pantalla. Se elige al azar entre los cuatro sospechosos al generar la semilla y nunca se revela hasta el cierre.

Sus reglas están escritas en el generador:

- Cada pista de campaña es verdadera para El Espectro y **compartida con uno o dos inocentes**, de modo que ninguna pista aislada lo identifica.
- Cada inocente comparte al menos un rasgo con alguna pista verdadera, para que el error sea creíble y no una trampa injusta.
- Algunas pistas son trampas plantadas por él para incriminar a otro. Solo la combinación de tres o más rasgos, cruzados con las declaraciones de los tres casos, deja un único compatible.
- Cada pista tiene una fiabilidad oculta (alta, media, baja) según cómo se obtuvo: confesión rota, análisis profundo, observación rápida o alucinación.

### Entidades de la escena

| Entidad | Desde | Patrón y respuesta esperada |
| --- | --- | --- |
| Objeto relevante | Caso 1 | Apunta al culpable de forma verificable. Requiere cruzarlo con la coartada. |
| Objeto de ruido | Caso 1 | No tiene valor. Enseña al jugador que no todo merece una acción. |
| Objeto engañoso | Caso 1 | Parece incriminar a un inocente. Puede ser una trampa plantada. Enseña a desconfiar de la evidencia conveniente. |
| Testigo | Caso 1 | Vive o muere según el veredicto del caso. Su muerte suma una muerte evitable permanente. |
| Inocente con secreto | Caso 1 | Miente por un motivo no criminal y emite microexpresiones falsas. Puede confesar su secreto y eliminar una pista falsa a cambio de turnos. |
| Inocente limpio | Caso 1 | Línea base sin desviaciones. Sirve de control: si todo te parece sospechoso, el problema es el jugador. |

---

## 05 / DISEÑO DE NIVELES Y PROGRESIÓN

La campaña reutiliza una estructura de escena para tres casos distintos. Cada caso cambia de localización, de reparto de roles y de presión externa. La progresión no viene de nuevos enemigos, viene de **menos certeza**: cada caso introduce una fuente nueva de error.

### Estructura de casos y curva de dificultad

| Caso | Escenario | Mecánica o fuente de error nueva | Objetivo y reto |
| --- | --- | --- | --- |
| 1 · La Sonrisa del Cadáver | Un piso en la calle Vergara | Inspección con 8 acciones y las seis tácticas disponibles | Aprender a comparar el gesto con la línea base y a gastar acciones sin arrepentirse. |
| 2 · Noche Sin Testigos | Un despacho del tribunal viejo | Aparecen las pistas del Espectro y la primera trampa compartida entre inocentes | Diferenciar un rasgo compartido de un rasgo plantado. El inocente con secreto miente con convicción. |
| 3 · El Último Recuerdo | El aparcamiento del depósito | La cordura empieza a cobrar: alucinaciones por debajo de 50 y microexpresiones falsas | Decidir sin fiarse de lo que la interfaz muestra. «Centrarse» deja de ser opcional. |
| Acto final · Fase A | Tablero de cierre | Matriz manual de 4 sospechosos × 6 rasgos, con casillas corruptas si la cordura es baja | Rellenar la matriz con información incompleta y con la opinión de Elena sesgada o ausente. |
| Acto final · Fase B | Cuatro duelos, orden libre | Tres rondas por sospechoso y tres acciones irreversibles: descartar, arrestar, eliminar | Aceptar que cada decisión cierra definitivamente una vía de información. |
| Acto final · Fase C | Enfrentamiento real | Tres rondas con consecuencias físicas: herida, Elena herida o pérdida de cordura | Leer al Espectro cuando ya no quedan sospechosos de reserva. |

### Greybox del Caso 2 — despacho del tribunal viejo

```
 ┌──────────────────────────────────────────────────────────────┐
 │  VENTANA (luz ámbar)                    ESTANTERÍA           │
 │    ○ periódico [ruido]        [C] cenicero > pista           │
 │                                                              │
 │    ┌──────────────┐              ┌────────────────────┐      │
 │    │   ESCRITORIO │★ INICIO      │      SILLÓN        │      │
 │    │   ○ carta    │              │  ○ guante (engaño) │      │
 │    └──────────────┘              └────────────────────┘      │
 │                                                              │
 │      ○ huella      ○ flor [ruido]      ○ teléfono > pista    │
 │                                                              │
 │   PUERTA ──────► [E] SALIDA · pasar al interrogatorio         │
 └──────────────────────────────────────────────────────────────┘

 ★ Inicio          ○ Objeto interactivo        > Pista relevante
 [C] Conector      [E] Salida                  [ruido] Sin valor
```

**Leyenda.** Los siete marcadores del mapa corresponden a los siete objetos generados: cuatro relevantes, dos de ruido y uno engañoso. Las posiciones son ilustrativas; el generador asigna qué objeto ocupa cada marcador en cada semilla.

**Meta del caso.** Salir de la escena con al menos dos pistas relevantes confirmadas por análisis profundo y con la contradicción de la coartada del culpable detectada. Salir antes de gastar las ocho acciones no es una ventaja: los objetos no inspeccionados se pierden para siempre.

**Nota de diseño sobre el mapa.** El mapa no es navegable: es un documento. El jugador hace clic sobre los marcadores porque el acto de elegir el orden de inspección es en sí la mecánica de escasez. Caminar por el despacho añadiría tiempo sin añadir decisión.

---

## 06 / ARTE, AUDIO Y UI/UX

### Dirección visual

Noir 2D vectorial con dos lenguajes superpuestos: documentos (serif, papel, sellos, chinchetas) y pantalla (monoespaciado, marcas de tiempo, barras). Los retratos se construyen con SVG y CSS sobre Phaser, con microexpresiones animadas: parpadeo, sudor, temblor de mandíbula y desvío de mirada. Todo el arte se genera por código; no hay un solo asset externo.

| Muestra | Hex | Uso |
| --- | --- | --- |
| Negro expediente | `#07080A` | Fondo, fuera de foco, letterbox |
| Humo | `#131519` | Paneles, tablero de corcho, fondo de ficha |
| Papel | `#D8D2C4` | Texto principal, cuerpo de documento |
| Ámbar sello | `#C9A227` | Pistas confirmadas, sellos, foco de linterna |
| Sangre | `#A83232` | Obsesión, cordura baja, muerte evitable, advertencias |
| Verdoso Elena | `#5F8F89` | Estado neutro, confianza, verdades dichas en voz baja |

### Moodboard · Referencias del proyecto

| Referencia | Qué se toma |
| --- | --- |
| *Return of the Obra Dinn* | El documento como interfaz. Rellenar a mano obliga a comprometerse con una hipótesis. |
| *Papers, Please* | Rostros inmóviles frente a decisiones administrativas. El retrato es el campo de batalla. |
| Fotografía noir con color puntual | Oscuridad casi total con un solo acento saturado por escena. |

### Audio

**BGM propuesta.** Drone de dos osciladores desafinados más ruido filtrado, sin melodía, con intensidad ligada al valor de obsesión. La variación para el tablero de cierre es más seca: solo el roce de los hilos.

**SFX actuales, sintetizados con Web Audio API.** Máquina de escribir, chincheta clavada en corcho, hilo tensándose, respiración en el silencio táctico, sello de veredicto, clic de esposas, disparo, susurro por debajo de 70 de cordura y zumbido de interfaz corrupta por debajo de 30.

### HUD y flujo de pantallas

| Zona | Contenido |
| --- | --- |
| Franja superior izquierda | Marca «VANCE / CONSULTORÍA CRIMINAL», semilla visible y nombre del caso. Permite reproducir la partida exacta. |
| Franja superior central | Tres barras numéricas: Elena, Cordura y Obsesión, cada una con su color propio. |
| Franja superior derecha | Contador de acciones restantes, en rojo cuando quedan dos o menos. |
| Panel izquierdo | Mapa de la escena con marcadores de objeto, o retrato del sospechoso durante el interrogatorio. |
| Panel central | Texto narrado con efecto de máquina de escribir y las decisiones disponibles. |
| Panel derecho | Ficha de la pista seleccionada, clasificación en el tablero y microexpresión detectada. |
| Acto final | Matriz 4 × 6 de sospechosos por rasgos, opinión de Elena y registro de duelos. |

```
┌ VANCE / CONSULTORÍA CRIMINAL   ELENA 72 ▓▓▓▓▓▓▓░  CORDURA 81 ▓▓▓▓▓▓▓░  OBSESIÓN 34 ▓▓▓░░  ACCIONES ●●●○○○○○ ┐
│ CASO 2/3 · Noche Sin Testigos                                                            [ TABLERO ]              │
│                                                                                                                   │
│   [ retrato SVG animado ]        RESISTENCIA ▓▓▓▓░░░░░                                                           │
│   Arturo León · Fiscal           ESTRÉS      ▓▓▓░░░░░░                                                           │
│   «Yo estaba en la fiscalía.»    CONFIANZA   ▓▓▓▓▓▓░░░                                                           │
│                                                                                                                   │
│   [Empatía] [Provocar] [Farol] [Confrontar] [Silencio] [Hipnosis −7 cordura]                                      │
└───────────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

**Flujo de pantallas.**

```
Título → (Nueva partida / Repetir semilla) → Briefing → Escena del crimen
   → Interrogatorio → Veredicto → Entre casos → (bucle ×3)
   → Acto final A (tablero) → B (cuatro duelos) → C (enfrentamiento) → Epílogo → Título
```

El autoguardado en localStorage ocurre al cerrar cada fase, de modo que recargar el navegador devuelve al jugador al último punto de decisión con su semilla intacta. El parámetro `?debug=1` muestra en consola la solución, el culpable y la cadena de deducción correcta.

---

## 07 / ALCANCE TÉCNICO (MVP / MOSCOW)

### Motor y herramientas

| Área | Decisión |
| --- | --- |
| Motor y cliente | Phaser 3.90.0 incluido localmente en `vendor/phaser.min.js`. Sin CDN, sin librerías de terceros. Lienzo de 1280 × 720 con `Phaser.Scale.FIT` y centrado automático. |
| Arte | SVG y CSS procedimental para retratos, escenarios y tablero. Fondos, partículas y grano generados por código. |
| Audio | Web Audio API. Todos los efectos se sintetizan en tiempo de ejecución; el proyecto no incluye archivos de sonido. |
| Repositorio | Git, remoto `2026b-sof-jueg-gr1/LLUGCHA-CEPEDA-KEVIN-ALEXANDER-jueg-gr3`. Despliegue automático a GitHub Pages desde `main` mediante GitHub Actions. |
| Ejecución local | Servidor HTTP obligatorio por módulos ES: `npx http-server . -p 8080 -c-1` y abrir `http://127.0.0.1:8080/`. |
| Módulos | `game.js` arranca las ocho escenas y el bucle de fases. `state.js` centraliza el estado y los ajustes de estadísticas. `caseGenerator.js` genera casos y verifica solubilidad. `interrogation.js` resuelve tácticas y barras ocultas. `sanity.js` aplica los umbrales de cordura. `specter.js` gestiona mensajes y trampas. `finale.js` resuelve tablero, duelos, enfrentamiento y finales. `ui.js`, `visuals.js` y `hud.js` componen la interfaz. `data.js` y `rng.js` sostienen el contenido y la reproducibilidad. |

### Matriz MoSCoW

| Prioridad | Funcionalidades | Criterio de alcance |
| --- | --- | --- |
| **Must have** | Tres casos con generación determinista; verificador de solubilidad que garantiza un único culpable por caso y por campaña; seis tácticas con línea base; cordura con cuatro umbrales; acto final con tablero, cuatro duelos y enfrentamiento; ocho finales; autoguardado. | Completar el ciclo desde el caso 1 hasta un final, con el verificador aprobando cada semilla. |
| **Should have** | Retratos con microexpresiones animadas, tablero de corcho con hilos, audio sintetizado, repetición de semilla desde el menú, mensajes adaptativos del Espectro. | Incorporados en el repositorio y verificados en partida completa. |
| **Could have** | BGM en bucle con mezcla de volumen, menú de pausa manual, logros de campaña, segundo reparto de sospechosos recurrentes. | Incorporar solo si el circuito principal está validado y el verificador sigue aprobando el 100 % de semillas. |
| **Won't have** | Voces grabadas, arte dibujado a mano, cinemáticas prerrenderizadas, multijugador, mundo navegable, localización a otros idiomas. | Fuera del alcance de esta entrega y del semestre. |

### Pruebas de aceptación

**Generación y solubilidad.** Ejecutar 500 semillas distintas: cada caso debe tener al menos una cadena lógica que señale solo al culpable, ningún inocente debe ser incriminable por lógica estricta, y ninguna pista aislada debe identificar al Espectro. Si una semilla falla, se regenera con una sub-semilla, hasta un máximo de 50 intentos.

**Interrogatorio.** Comprobar que una táctica que no encaja con el perfil sube la resistencia, que el farol es descubierto con probabilidad creciente según perfil, y que el interrogatorio se cierra al llegar a la cuarta ronda.

**Cordura.** Bajar la cordura por debajo de 50 y verificar que aparecen pistas y microexpresiones marcadas internamente como falsas, pero indistinguibles en pantalla. Por debajo de 15, comprobar que el colapso puede consumir un turno del jugador.

**Acto final e irreversibilidad.** Rellenar la matriz a mano y comprobar que no se autocompleta. Arrestar a un inocente y verificar que se suma una muerte evitable, que su confianza baja 18 puntos y que el sospechoso queda marcado. Ejecutar a un inocente y comprobar que se activa el final de Asesino de Inocentes aunque después se acierte con el verdadero.

**Persistencia.** Recargar el navegador a mitad de campaña y comprobar que el estado, la semilla y las consecuencias de los casos anteriores se conservan.

> **Fuentes del GDD.** README del proyecto, código de los doce módulos en `primeraPractica/src/` y hoja de estilos. Los valores numéricos de esta ficha (acciones por caso, rondas de interrogatorio, umbrales de cordura, penalizaciones y condiciones de cada final) están tomados directamente del código. La franja de edad, la BGM, el menú de pausa manual y los logros son decisiones de diseño para este documento, no funcionalidades ya implementadas.
