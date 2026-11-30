# EL ESPECTRO — Un caso para Julián Vance

Juego narrativo de investigación psicológica en tono noir, desarrollado con **Phaser 3** y JavaScript moderno. El jugador encarna a Julián Vance, un consultor criminal capaz de leer microexpresiones, y debe resolver tres casos mientras un asesino oculto —El Espectro— observa, manipula y se adapta a sus decisiones.

**Jugar en línea:** https://2026b-sof-jueg-gr1.github.io/LLUGCHA-CEPEDA-KEVIN-ALEXANDER-jueg-gr3/

![Phaser](https://img.shields.io/badge/Phaser-3.90.0-22e6ff?style=flat-square)
![GitHub Pages](https://img.shields.io/badge/Deploy-GitHub%20Pages-ff3c8c?style=flat-square)
![Licencia](https://img.shields.io/badge/Uso-Acad%C3%A9mico-ffe066?style=flat-square)

## Descripción

Tres escenas del crimen, cuatro sospechosos recurrentes y una presencia que nunca aparece del todo. Cada caso se genera con una semilla reproducible y siempre tiene solución lógica. La dificultad no está en adivinar: está en decidir qué mirar, a quién presionar y cuánto de ti mismo estás dispuesto a gastar.

## Características

- Tres casos con generación procedural determinista y verificación de solubilidad.
- Sospechosos recurrentes: Arturo León, Valeria Cruz, Ricardo Pardo y Lucía Brandt.
- Un quinto personaje oculto: El Espectro, que envía mensajes, planta pistas falsas y manipula a inocentes.
- Escena del crimen interactiva con marcadores espaciales, inspección y análisis profundo.
- Interrogatorios con línea base, microexpresiones, límite de cuatro rondas y tácticas con riesgo.
- Elena Rojas como recurso: su confianza se gasta y condiciona los análisis de laboratorio.
- Sistema de cordura y obsesión que distorsiona textos, pistas y retratos.
- Acto final en tres fases: tablero de cierre, cuatro duelos y enfrentamiento con El Espectro.
- Ocho finales dinámicos, autoguardado, nueva partida y repetición de semilla.
- Fondos, retratos, partículas y audio sintetizados sin assets externos.
- Phaser incluido localmente en `vendor/phaser.min.js`; no requiere CDN.

## Controles

| Acción | Control |
| --- | --- |
| Seleccionar / inspeccionar | Ratón |
| Avanzar texto | Clic |
| Elegir táctica | Botón en pantalla |
| Repetir semilla | Menú principal |
| Depuración | Añadir `?debug=1` a la URL |

## Tecnologías

- **Phaser 3.90.0** (local en `vendor/phaser.min.js`).
- HTML5, CSS3 y JavaScript modular (ES Modules).
- SVG procedural para retratos y escenarios.
- Web Audio API para ambiente y efectos.
- GitHub Actions para desplegar en GitHub Pages.

## Estructura

```text
.
├── .github/workflows/deploy.yml
├── primeraPractica/
│   ├── index.html
│   ├── style.css
│   ├── src/
│   │   ├── game.js
│   │   ├── state.js
│   │   ├── caseGenerator.js
│   │   ├── interrogation.js
│   │   ├── finale.js
│   │   ├── sanity.js
│   │   ├── specter.js
│   │   ├── visuals.js
│   │   ├── ui.js
│   │   ├── hud.js
│   │   ├── data.js
│   │   └── rng.js
│   └── vendor/phaser.min.js
└── README.md
```

## Ejecutar en local

Por usar módulos ES, el juego debe servirse por HTTP. Desde la carpeta del juego:

```bash
npx http-server . -p 8080 -c-1
```

Luego abrir `http://127.0.0.1:8080/`.

## Despliegue

El workflow `.github/workflows/deploy.yml` publica el contenido de `primeraPractica/` en la rama `gh-pages` cada vez que se hace push a `main`.

## Créditos

Proyecto académico del taller de despliegue web. Diseño, narrativa y código desarrollados para la práctica.
