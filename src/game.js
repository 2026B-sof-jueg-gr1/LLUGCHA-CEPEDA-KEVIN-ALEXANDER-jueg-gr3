/**
 * game.js — Bucle principal, escenas y flujo de fases.
 *
 * Flujo:  TITLE -> BRIEFING -> CRIME -> INTERROGATION -> VERDICT -> (BETWEEN -> BRIEFING)* -> FINALE(A->B->C) -> ENDING
 */

import {
  W, H, C, FONT, txt, button, typewriter, addAtmosphere, flash, shake,
  sfx, startAmbient, setAmbientSanity, unlockAudio, corkboard, drawThreads, pin,
  addPortrait, sanityColor,
} from './ui.js';
import {
  addBackdrop, addRain, addDust, addLightFlicker,
} from './visuals.js';
import { state, resetState, saveGame, loadGame, clearSave, adjustStats } from './state.js';
import { generateSolvableWorld, debugDump } from './caseGenerator.js';
import { TACTICS, traitById, TRAITS } from './data.js';
import { Hud } from './hud.js';
import {
  applySanityEvent, effects, distortText, hallucinationChance, whisperLine, isInsane,
} from './sanity.js';
import {
  specterMessage, plantFalseClue, manipulateInnocent, addSpecterClue, resetSpecter,
} from './specter.js';
import {
  createInterrogation, applyTactic, confessSecret,
} from './interrogation.js';
import {
  closingBoard, setMatrixCell, elenaOpinion, duelRound, finalAction,
  confrontationRound, evaluateEnding, FINALE_TACTICS,
} from './finale.js';

// ---------------------------------------------------------------------------
// Helpers de estado
// ---------------------------------------------------------------------------

function currentCase() {
  return state.cases[state.currentCaseIndex];
}

function currentSuspect() {
  const c = currentCase();
  if (!c || !state.caseState.currentSuspect) return null;
  return c.suspects.find(s => s.id === state.caseState.currentSuspect);
}

function currentInter() {
  return state.caseState.inter || null;
}

function resetCaseState() {
  state.caseState = {
    inspectedObjects: [],
    deepAnalyzed: [],
    interrogationsDone: [],
    suspectClosed: {},
    currentSuspect: null,
    inter: null,
    inters: {},
    pendingConsequence: null,
    labUsed: false,
    verified: {},
  };
}

function randomSeed() {
  return Math.floor(Math.random() * 0xffffffff) >>> 0;
}

function seedString(seed) {
  return seed.toString(16).toUpperCase().padStart(8, '0');
}

/**
 * Inicia una partida nueva con una semilla concreta.
 */
function newGame(seed = randomSeed()) {
  resetState();
  resetSpecter();
  const world = generateSolvableWorld(seed);
  state.seed = seed;
  state.lastSeedString = seedString(seed);
  state.campaignSuspects = world.campaign.suspects;
  state.espectroId = world.campaign.espectroId;
  state.espectroName = world.campaign.espectroName;
  state.campaignTraits = world.campaign.traits;
  state.cases = world.cases;
  state.currentCaseIndex = 0;
  state.started = true;
  state.phase = 'briefing';
  state.actionsLeft = 8;
  state.debug = new URLSearchParams(location.search).get('debug') === '1';
  saveGame();

  if (state.debug) {
    debugDump(world.campaign, world);
    console.log('Intentos de verificación:', world.attempts, 'degradado:', !!world.degraded);
  }
  return world;
}

// ---------------------------------------------------------------------------
// Escena base con utilidades compartidas
// ---------------------------------------------------------------------------

const BACKDROPS = {
  TitleScene: 'title',
  BriefingScene: 'office',
  CrimeScene: 'crime',
  InterrogationScene: 'interrogation',
  VerdictScene: 'office',
  BetweenScene: 'between',
  FinaleScene: 'finale',
  EndingScene: 'ending',
};

class BaseScene extends Phaser.Scene {
  create() {
    this.transitioning = false;
    this.children.removeAll(true);
    this.cameras.main.setBackgroundColor(C.bg);
    this.add.rectangle(W / 2, H / 2, W, H, 0x07080a).setDepth(-50);
    const kind = BACKDROPS[this.scene.key] || 'office';
    addBackdrop(this, kind);
    if (kind === 'title' || kind === 'between') {
      addRain(this, { alpha: 0.15, frequency: 42, quantity: 2 });
    }
    if (kind === 'crime') {
      addRain(this, { x: 80, x2: 420, y: 70, alpha: 0.13, frequency: 70, quantity: 1 });
      addLightFlicker(this, 1020, 270, 190, 0xd6a65a);
    }
    if (kind === 'interrogation') {
      addLightFlicker(this, 1076, 388, 230, 0xe0b466);
    }
    if (kind === 'finale') {
      addLightFlicker(this, 640, 208, 260, 0xe0b466);
    }
    addDust(this, { alpha: 0.1 });
    this.hud = new Hud(this);
    addAtmosphere(this);
    this.cameras.main.fadeIn(420, 0, 0, 0);
    setAmbientSanity(state.sanity);
  }

  refreshHud() {
    if (this.hud) this.hud.refresh();
    setAmbientSanity(state.sanity);
  }

  go(sceneKey, data) {
    if (this.transitioning) return;
    this.transitioning = true;
    this.cameras.main.fadeOut(260, 0, 0, 0);
    this.time.delayedCall(270, () => this.scene.start(sceneKey, data));
  }

  /**
   * Panel con marco.
   */
  panel(x, y, w, h, color = C.panel, alpha = 1) {
    const g = this.add.graphics();
    g.fillStyle(color, alpha);
    g.fillRoundedRect(x, y, w, h, 4);
    g.lineStyle(1, C.line, 0.9);
    g.strokeRoundedRect(x, y, w, h, 4);
    return g;
  }

  /**
   * Título de sección.
   */
  sectionTitle(x, y, text, sub = null) {
    txt(this, x, y, text, 26, C.gold);
    const l = this.add.rectangle(x, y + 34, 60, 2, 0x6d5b1c).setOrigin(0);
    if (sub) txt(this, x + 74, y + 30, sub, 12, C.inkDim, { mono: true });
    return l;
  }

  /**
   * Caja de diálogo con máquina de escribir.
   */
  async say(text, opts = {}) {
    const box = this.add.container(0, 0).setDepth(600);
    const h = opts.height || 120;
    const y = opts.y !== undefined ? opts.y : H - h - 30;
    const bg = this.add.rectangle(W / 2, y + h / 2, W - 80, h, 0x0a0a0c, 0.94)
      .setStrokeStyle(1, 0x33353d);
    const t = txt(this, 60, y + 22, '', opts.size || 17, opts.color || C.ink, {
      wrap: W - 140, lineSpacing: 6,
    });
    box.add([bg, t]);
    if (opts.speaker) {
      const sp = txt(this, 60, y - 22, opts.speaker.toUpperCase(), 11, opts.speakerColor || C.gold, { mono: true });
      box.add(sp);
    }
    sfx.whisper();
    await typewriter(this, t, text, opts.speed || 12);
    if (opts.hold !== 0) {
      await this.wait(opts.hold || 1400);
      this.tweens.add({ targets: box, alpha: 0, duration: 260, onComplete: () => box.destroy() });
    }
    return box;
  }

  wait(ms) {
    return new Promise(res => this.time.delayedCall(ms, res));
  }

  /**
   * Overlay modal con contenido arbitrario y botones de cierre.
   */
  modal(title, contentBuilder, opts = {}) {
    const layer = this.add.container(0, 0).setDepth(700);
    const dim = this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.78).setInteractive();
    const w = opts.w || 900;
    const h = opts.h || 520;
    const x = (W - w) / 2;
    const y = (H - h) / 2;
    const g = this.add.graphics();
    g.fillStyle(0x121317, 0.99);
    g.fillRoundedRect(x, y, w, h, 6);
    g.lineStyle(1, 0x3f424b, 1);
    g.strokeRoundedRect(x, y, w, h, 6);
    layer.add([dim, g]);

    const t = txt(this, x + 28, y + 20, title, 20, C.gold);
    const hr = this.add.rectangle(x + 28, y + 52, w - 56, 1, 0x33353d).setOrigin(0);
    layer.add([t, hr]);

    const inner = this.add.container(0, 0);
    layer.add(inner);
    const close = () => {
      layer.destroy();
      if (opts.onClose) opts.onClose();
    };
    const builderApi = {
      add: (obj) => { inner.add(obj); return obj; },
      text: (px, py, str, size, color, o) => {
        const tt = txt(this, px, py, str, size, color, o);
        inner.add(tt);
        return tt;
      },
      button: (px, py, bw, bh, label, cb, o) => {
        const b = button(this, px, py, bw, bh, label, cb, o);
        inner.add(b);
        return b;
      },
      close,
      x, y, w, h,
    };
    contentBuilder(builderApi);

    if (opts.closeLabel !== false) {
      const cb = button(this, x + w - 100, y + h - 34, 160, 36, opts.closeLabel || 'Cerrar', close);
      layer.add(cb);
    }
    if (opts.blocking) dim.on('pointerdown', () => {});
    return layer;
  }

  /**
   * Aplica un evento de cordura y refresca todo; dispara final de locura si toca.
   */
  afterSanityCheck() {
    this.refreshHud();
    if (isInsane() && state.phase !== 'ending') {
      this.time.delayedCall(400, () => {
        const end = evaluateEnding('madman');
        this.go('EndingScene', { ending: end });
      });
    }
  }
}

// ---------------------------------------------------------------------------
// TITLE
// ---------------------------------------------------------------------------

class TitleScene extends BaseScene {
  constructor() {
    super('TitleScene');
  }

  create() {
    super.create();
    this.hud.container.setVisible(false);

    // Pequeño expediente de apertura.
    txt(this, 74, 54, 'EXPEDIENTE 07-B  /  CASO SIN RESOLVER', 10, '#7d6b4a', { mono: true });
    const seal = this.add.circle(84, 86, 19, 0x5a1414, 0.55).setStrokeStyle(1, 0x9c3a32, 0.7);
    txt(this, 84, 86, 'EV', 12, '#c9a227', { ox: 0.5, oy: 0.5, mono: true });
    txt(this, 114, 76, 'CONFIDENCIAL', 9, '#8d3b34', { mono: true });
    txt(this, 114, 90, 'NO ARCHIVAR', 8, '#5f5148', { mono: true });

    // Título principal.
    const t1 = txt(this, 74, 140, 'EL ESPECTRO', 82, '#d8cfbd', {});
    if (t1.setLetterSpacing) t1.setLetterSpacing(10);
    const line = this.add.rectangle(78, 238, 300, 1, 0x6f592b).setOrigin(0, 0.5);
    txt(this, 78, 258, 'Un caso para Julián Vance', 22, '#b9af9d', {});
    txt(this, 78, 294,
      'La mente recuerda lo que los ojos prefieren olvidar.',
      14, '#777064', { body: true });

    // Retrato grande, como una fotografía clavada en el expediente.
    const vance = {
      id: 'vance', skin: 0xc79c73, hair: 0x1a1918, color: 0x252a31,
      portraitStyle: 'vance',
    };
    addPortrait(this, 'vance_title', vance, { gaze: -0.25, sweat: 0.08 });
    this.time.delayedCall(80, () => {
      if (!this.textures.exists('vance_title')) return;
      const frame = this.add.rectangle(970, 335, 326, 386, 0x0a0b0d, 0.55)
        .setStrokeStyle(1, 0x3b3327, 0.8);
      const img = this.add.image(970, 335, 'vance_title').setDisplaySize(310, 310).setAlpha(0.9);
      img.setCrop(0, 0, 400, 400);
      const caption = txt(this, 970, 540, 'JULIÁN VANCE  /  CONSULTOR CIVIL', 9, '#756b5c', {
        mono: true, ox: 0.5,
      });
      const mark = txt(this, 970, 558, '«No leas la boca. Lee lo que intenta esconder».', 12, '#9a8f7d', {
        ox: 0.5, align: 'center', wrap: 300, body: true,
      });
      this.tweens.add({
        targets: [frame, img, caption, mark],
        alpha: { from: 0.55, to: 1 },
        duration: 1200,
        ease: 'Sine.out',
      });
      // Hilo rojo: una conexión que no debería existir.
      const thread = this.add.graphics();
      thread.lineStyle(1.5, 0x7d1f1f, 0.55);
      thread.beginPath();
      thread.moveTo(930, 182);
      thread.lineTo(1080, 210);
      thread.lineTo(1040, 488);
      thread.strokePath();
    });

    txt(this, 74, 356, 'EL JUEGO', 9, '#6d5b3c', { mono: true });
    const hasSave = !!localStorage.getItem('espectro_save');

    button(this, 228, 402, 308, 46, 'Nueva partida', () => {
      unlockAudio();
      newGame();
      startAmbient(state.sanity);
      this.go('BriefingScene');
    }, { size: 18, color: 0x211d15, hover: 0x342d1d, hoverStroke: 0xc9a227, letterSpacing: 1 });

    button(this, 228, 458, 308, 40, 'Repetir semilla', () => {
      unlockAudio();
      this.openSeedDialog();
    }, { size: 14, color: 0x14161a, hover: 0x20242a });

    if (hasSave) {
      button(this, 228, 508, 308, 40, 'Continuar expediente', () => {
        unlockAudio();
        if (loadGame()) {
          startAmbient(state.sanity);
          this.go(phaseToScene(state.phase));
        } else {
          this.go('TitleScene');
        }
      }, { size: 14, color: 0x101820, hover: 0x18232d });
    }

    // Cita inferior.
    const quote = txt(this, 74, H - 62,
      'Cada decisión cuesta algo. Nadie sale limpio.',
      14, '#6f675b', { body: true });
    this.tweens.add({ targets: quote, alpha: { from: 0.55, to: 1 }, duration: 3400, yoyo: true, repeat: -1 });
    txt(this, 74, H - 38, 'Una experiencia narrativa de deducción psicológica', 9, '#46423c', { mono: true });

    txt(this, W - 20, H - 28, '?debug=1 para ver la solución', 9, '#34322e', {
      mono: true, ox: 1, oy: 1,
    });
  }

  openSeedDialog() {
    this.modal('REPETIR SEMILLA', (ui) => {
      ui.text(ui.x + 40, ui.y + 80,
        'Introduce una semilla hexadecimal de 8 caracteres para reproducir una partida.\n' +
        'La semilla aparece en la barra superior durante el juego.', 15, C.ink, { wrap: ui.w - 80 });
      const form = document.createElement('input');
      form.maxLength = 8;
      form.placeholder = 'A3F91C02';
      form.style.cssText = [
        'position:absolute', 'left:50%', 'transform:translateX(-50%)',
        'top:46%', 'width:320px', 'padding:12px', 'background:#0b0c0f',
        'border:1px solid #4a4d57', 'color:#c9a227',
        'font-family:"Courier New",monospace', 'font-size:20px',
        'text-align:center', 'letter-spacing:4px', 'outline:none',
      ].join(';');
      document.body.appendChild(form);
      form.focus();

      const cleanup = () => { if (form.parentNode) form.parentNode.removeChild(form); };

      ui.button(W / 2, ui.y + ui.h - 110, 260, 44, 'Iniciar con esta semilla', () => {
        const raw = form.value.trim();
        if (!/^[0-9a-fA-F]{1,8}$/.test(raw)) {
          form.style.borderColor = '#a83232';
          return;
        }
        cleanup();
        newGame(parseInt(raw, 16) >>> 0);
        startAmbient(state.sanity);
        this.go('BriefingScene');
      }, { size: 15 });

      const closeBtn = button(this, ui.x + ui.w - 100, ui.y + ui.h - 34, 160, 36, 'Cancelar', () => {
        cleanup();
        ui.close();
      });
      ui.add(closeBtn);
      ui.add({ destroy: () => { form.remove(); } });

      // Cerrar con Esc o clic fuera
      const esc = this.input.keyboard.on('keydown-ESC', () => { cleanup(); ui.close(); });
      this.events.once('shutdown', () => { cleanup(); this.input.keyboard.off('keydown-ESC'); });
    }, { h: 320, w: 720, closeLabel: false });
  }
}

function phaseToScene(phase) {
  const map = {
    briefing: 'BriefingScene',
    crime: 'CrimeScene',
    interrogation: 'InterrogationScene',
    verdict: 'VerdictScene',
    between: 'BetweenScene',
    finale: 'FinaleScene',
    ending: 'EndingScene',
  };
  return map[phase] || 'TitleScene';
}

// ---------------------------------------------------------------------------
// BRIEFING
// ---------------------------------------------------------------------------

class BriefingScene extends BaseScene {
  constructor() {
    super('BriefingScene');
  }

  create() {
    super.create();
    this.refreshHud();
    state.phase = 'briefing';
    saveGame();

    const c = currentCase();
    if (!c) return this.go('TitleScene');

    this.sectionTitle(70, 76, `CASO ${c.index + 1} DE 3 — ${c.title}`, c.place);

    // Expediente principal, con textura de papel y marcas de archivo.
    this.panel(64, 122, 700, 356, 0x121315);
    const fileEdge = this.add.rectangle(72, 130, 684, 340, 0x191814, 0.42)
      .setStrokeStyle(1, 0x3b3427, 0.7);
    txt(this, 92, 146, 'EXPEDIENTE DE ESCENA', 10, '#8a7450', { mono: true });
    txt(this, 92, 166, c.title.toUpperCase(), 22, '#c8bda9');
    const meta = [
      ['VÍCTIMA', c.victim],
      ['LUGAR', c.place],
      ['HORA', c.timeOfDeath],
      ['TESTIGO', c.witness],
    ];
    meta.forEach(([k, v], i) => {
      txt(this, 92, 208 + i * 27, k, 9, '#7d6b4f', { mono: true });
      txt(this, 192, 205 + i * 27, v, 14, '#c0b6a4', { body: true });
    });
    txt(this, 92, 324, c.detail, 15, '#a99f8e', { wrap: 620, lineSpacing: 6, body: true });
    txt(this, 92, 378,
      '8 ACCIONES. Inspeccionar cuesta 1. El análisis profundo cuesta 2 y es más fiable.',
      10, '#8b7754', { mono: true });
    txt(this, 92, 398,
      'Lo que no investigues ahora se pierde para siempre. El reloj no perdona.',
      11, '#6f675a', { body: true });

    // Nota del Espectro o de Julián.
    const msg = state.flags.pendingSpecterMsg;
    const noteY = 432;
    this.add.rectangle(92, noteY, 644, 42, msg ? 0x1d0f11 : 0x151616, 0.72)
      .setOrigin(0, 0).setStrokeStyle(1, msg ? 0x5b2426 : 0x33332f, 0.7);
    txt(this, 104, noteY + 8, msg ? 'MENSAJE ANÓNIMO' : 'NOTA DE JULIÁN', 8, msg ? '#a84b4b' : '#6b675c', { mono: true });
    const note = txt(this, 104, noteY + 20, '', 11, msg ? '#d1b3b3' : '#a8a092', { wrap: 610, body: true });
    typewriter(this, note, msg ? `«${msg}»` : '«Nadie miente igual dos veces. Si algo en ellos se sale de su patrón, hay algo detrás».', 10);
    if (msg) state.flags.pendingSpecterMsg = null;

    // Elena.
    this.panel(792, 122, 424, 356, 0x121315);
    addPortrait(this, 'elena_brief', {
      id: 'elena', skin: 0xc9a583, hair: 0x2a1d18, color: 0x2f3b4a, portraitStyle: 'bun',
    }, { gaze: 0.1 });
    this.time.delayedCall(80, () => {
      if (this.textures.exists('elena_brief')) {
        this.add.image(860, 236, 'elena_brief').setDisplaySize(126, 126);
      }
    });
    txt(this, 946, 170, 'INSPECTORA', 9, '#7d6b4f', { mono: true });
    txt(this, 946, 188, 'ELENA ROJAS', 21, '#c8bda9');
    const et = state.elenaTrust;
    const stance = et >= 60 ? '«Te sigo. No me falles».'
      : et >= 35 ? '«Voy contigo. A regañadientes».'
        : '«Hazlo rápido. No me involucres».';
    txt(this, 946, 220, stance, 15, et >= 60 ? '#b9a4c9' : '#a99f8e', { wrap: 240, lineSpacing: 6, body: true });
    txt(this, 946, 276,
      et >= 60 ? 'Tiene el teléfono en la mano. Espera una llamada tuya.'
        : et >= 35 ? 'No aparta la vista del expediente. Tú tampoco.'
          : 'Deja claro que esta vez no firmará tus órdenes.',
      12, '#7b7468', { wrap: 236, lineSpacing: 5, body: true });

    const flavor = [
      'Elena deja una carpeta sobre la mesa. No te mira.',
      'Elena mira el reloj. Le queda poco café.',
      'Elena apaga el cigarro en el marco de la puerta.',
    ];
    txt(this, 824, 380, flavor[c.index % 3], 13, '#9f9585', { wrap: 360, body: true });

    // Los cuatro sospechosos de la campaña.
    txt(this, 64, 494, 'LOS CUATRO', 9, '#8a7450', { mono: true });
    txt(this, 64, 510, 'Uno de ellos es El Espectro. Todos estarán en los tres casos.', 11, '#6f675a', { body: true });
    const suspects = state.campaignSuspects || [];
    suspects.forEach((s, i) => {
      const x = 70 + i * 302;
      const y = 534;
      this.add.rectangle(x, y, 284, 96, 0x111214, 0.82)
        .setOrigin(0, 0).setStrokeStyle(1, 0x35332c, 0.8);
      addPortrait(this, `brief_${s.id}`, s, { gaze: (i % 2 ? 0.2 : -0.2) });
      this.time.delayedCall(60 + i * 20, () => {
        if (this.textures.exists(`brief_${s.id}`)) {
          this.add.image(x + 50, y + 48, `brief_${s.id}`).setDisplaySize(82, 82);
        }
      });
      txt(this, x + 102, y + 18, s.name, 15, '#c0b6a4');
      txt(this, x + 102, y + 39, s.title.toUpperCase(), 8, '#7d6b4f', { mono: true });
      const known = state.flags.observed?.[s.id] ? 'OBSERVADO' : 'SIN OBSERVAR';
      txt(this, x + 102, y + 60, known, 8, state.flags.observed?.[s.id] ? '#5f8f89' : '#5d5a52', { mono: true });
      const hit = this.add.rectangle(x + 142, y + 48, 284, 96, 0xffffff, 0.001)
        .setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => this.openSuspectNote(s));
    });

    button(this, W - 180, H - 58, 286, 44, 'Entrar en la escena', () => {
      state.phase = 'crime';
      state.actionsLeft = Math.max(1, 8 - (state.flags.nextCasePenalty || 0));
      state.flags.nextCasePenalty = 0;
      resetCaseState();
      saveGame();
      this.go('CrimeScene');
    }, { size: 17, color: 0x2a2417, hover: 0x3d3420, hoverStroke: 0xc9a227, letterSpacing: 1 });
  }

  openSuspectNote(s) {
    this.modal(s.name.toUpperCase(), (ui) => {
      ui.text(ui.x + 36, ui.y + 76,
        `${s.title}. Línea base: ${s.baseline}\n\nSecreto conocido: ${state.flags.observed?.[s.id] ? s.secret : 'Todavía no has observado lo suficiente.'}`,
        15, C.ink, { wrap: ui.w - 72, lineSpacing: 8, body: true });
      ui.text(ui.x + 36, ui.y + 208,
        'No hay nada aquí que pruebe nada. Todavía.',
        11, C.inkDim, { mono: true });
    }, { w: 760, h: 340 });
  }
}

// ---------------------------------------------------------------------------
// CRIME
// ---------------------------------------------------------------------------

class CrimeScene extends BaseScene {
  constructor() {
    super('CrimeScene');
  }

  create() {
    super.create();
    state.phase = 'crime';
    this.refreshHud();
    const c = currentCase();
    if (!c) return this.go('TitleScene');

    this.selectedObjectId = null;
    this.inspectionMessage = '';
    this.phantomAdded = false;
    this.sectionTitle(70, 74, 'ESCENA DEL CRIMEN', `${c.place} · ${c.timeOfDeath}`);

    // Marco de la escena: no tapa el fondo, lo presenta como una fotografía forense.
    this.mapX = 64; this.mapY = 122; this.mapW = 780; this.mapH = 470;
    this.add.rectangle(this.mapX, this.mapY, this.mapW, this.mapH, 0x050608, 0.18)
      .setOrigin(0).setStrokeStyle(1, 0x4a4438, 0.65);
    this.add.rectangle(this.mapX + 1, this.mapY + 1, this.mapW - 2, 24, 0x08090b, 0.72).setOrigin(0);
    txt(this, this.mapX + 14, this.mapY + 7, 'REGISTRO FOTOGRÁFICO  /  NO SALIR DEL PERÍMETRO', 8, '#8a7450', { mono: true });
    txt(this, this.mapX + this.mapW - 14, this.mapY + 7, `${c.timeOfDeath}  ·  ${c.witness}`, 8, '#6f675a', { mono: true, ox: 1 });
    // Esquinas de encuadre.
    const corners = this.add.graphics().lineStyle(2, 0x8a7450, 0.55);
    const cs = 22;
    corners.lineBetween(this.mapX, this.mapY, this.mapX + cs, this.mapY);
    corners.lineBetween(this.mapX, this.mapY, this.mapX, this.mapY + cs);
    corners.lineBetween(this.mapX + this.mapW, this.mapY, this.mapX + this.mapW - cs, this.mapY);
    corners.lineBetween(this.mapX + this.mapW, this.mapY, this.mapX + this.mapW, this.mapY + cs);
    corners.lineBetween(this.mapX, this.mapY + this.mapH, this.mapX + cs, this.mapY + this.mapH);
    corners.lineBetween(this.mapX, this.mapY + this.mapH, this.mapX, this.mapY + this.mapH - cs);
    corners.lineBetween(this.mapX + this.mapW, this.mapY + this.mapH, this.mapX + this.mapW - cs, this.mapY + this.mapH);
    corners.lineBetween(this.mapX + this.mapW, this.mapY + this.mapH, this.mapX + this.mapW, this.mapY + this.mapH - cs);

    this.mapLayer = this.add.container(0, 0).setDepth(2);
    this.detailLayer = this.add.container(0, 0).setDepth(4);
    this.renderObjects();
    this.renderDetail();

    button(this, 64, H - 56, 260, 42, 'Cerrar la escena', () => this.confirmCloseScene(), {
      size: 14, color: 0x241a1a, hover: 0x352424, hoverStroke: 0x8f3c3c,
    });
    button(this, 336, H - 56, 200, 42, 'Centrarse', () => this.focusAction(), {
      size: 14, color: 0x17202a, hover: 0x223240,
    });
    txt(this, 556, H - 46,
      'Centrarse cuesta 1 acción y verifica una pista. La verdad no siempre tranquiliza.',
      10, '#6f675a', { wrap: 290, mono: true });
  }

  get selectedObject() {
    const c = currentCase();
    return c.objects.find(o => o.uid === this.selectedObjectId) || null;
  }

  renderObjects() {
    if (this.selectionTween) this.selectionTween.stop();
    this.mapLayer.removeAll(true);
    const c = currentCase();
    if (!c) return;

    c.objects.forEach((o, i) => {
      if (o.removed) return;
      const inspected = state.caseState.inspectedObjects.includes(o.uid);
      const deep = state.caseState.deepAnalyzed.includes(o.uid);
      const debunked = !!o.debunked;
      const selected = o.uid === this.selectedObjectId;
      const x = this.mapX + (o.pos?.x ?? 0.5) * this.mapW;
      const y = this.mapY + (o.pos?.y ?? 0.5) * this.mapH;
      const color = debunked ? 0x5b2a2a : deep ? 0x5f8f89 : inspected ? 0xc9a227 : 0x8a8578;
      const labelColor = debunked ? '#7d5d5d' : deep ? '#8fb9b2' : inspected ? '#d6c48d' : '#b9b2a4';

      const outer = this.add.circle(x, y, 15, 0x090a0c, 0.8)
        .setStrokeStyle(1.5, color, 0.9);
      const inner = this.add.circle(x, y, 4.2, color, 0.9);
      const ring = this.add.circle(x, y, selected ? 22 : 18, 0x000000, 0)
        .setStrokeStyle(1, selected ? 0xc9a227 : 0x4b463a, selected ? 0.9 : 0.4);
      const num = txt(this, x, y - 1, String(i + 1), 9, inspected ? '#0b0c0e' : '#d6cdbc', {
        ox: 0.5, oy: 0.5, mono: true,
      });

      // Etiqueta con fondo para que se lea sobre cualquier parte de la escena.
      const labelBg = this.add.rectangle(x, y + 26, Math.max(74, o.name.length * 5.6), 17, 0x07080a, 0.7)
        .setStrokeStyle(1, 0x2d2a24, 0.55);
      const label = txt(this, x, y + 20, o.name.toUpperCase(), 8, labelColor, {
        ox: 0.5, mono: true,
      });
      label.setShadow(0, 1, '#000', 4);

      const hit = this.add.circle(x, y, 25, 0xffffff, 0.001)
        .setInteractive({ useHandCursor: true });
      const group = this.add.container(0, 0, [outer, inner, ring, num, labelBg, label, hit]);
      group.setDepth(selected ? 5 : 3);

      hit.on('pointerover', () => {
        this.tweens.add({ targets: [outer, ring], scaleX: 1.15, scaleY: 1.15, duration: 120 });
        labelBg.setFillStyle(0x18140f, 0.9);
        sfx.hover();
      });
      hit.on('pointerout', () => {
        this.tweens.add({ targets: [outer, ring], scaleX: 1, scaleY: 1, duration: 120 });
        labelBg.setFillStyle(0x07080a, 0.7);
      });
      hit.on('pointerdown', () => {
        this.selectedObjectId = o.uid;
        sfx.click();
        this.renderObjects();
        this.renderDetail();
      });

      if (selected) {
        this.selectionTween = this.tweens.add({
          targets: ring,
          scaleX: { from: 0.9, to: 1.25 },
          scaleY: { from: 0.9, to: 1.25 },
          alpha: { from: 0.9, to: 0.15 },
          duration: 1200,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.inOut',
        });
      }
      this.mapLayer.add(group);
    });

    // Alucinación: un marcador que no existe. No cuesta acción, pero cuesta cordura.
    if (!this.phantomAdded && state.sanity < 50 && Math.random() < 0.45) {
      this.phantomAdded = true;
      const x = this.mapX + 0.62 * this.mapW;
      const y = this.mapY + 0.16 * this.mapH;
      const outer = this.add.circle(x, y, 14, 0x090a0c, 0.55).setStrokeStyle(1, 0x6d5a72, 0.6);
      const label = txt(this, x, y + 22, 'SOMBRA', 8, '#8b6fa0', { ox: 0.5, mono: true });
      const hit = this.add.circle(x, y, 24, 0xffffff, 0.001).setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => {
        state.sanity = Math.max(0, state.sanity - 2);
        this.inspectionMessage = 'No hay nada. Solo la forma de una puerta que no existe en este edificio.';
        sfx.whisper();
        this.refreshHud();
        this.renderDetail();
        saveGame();
        if (state.sanity <= 0) this.afterSanityCheck();
      });
      const group = this.add.container(0, 0, [outer, label, hit]);
      this.mapLayer.add(group);
      this.tweens.add({ targets: outer, alpha: { from: 0.3, to: 0.8 }, duration: 1400, yoyo: true, repeat: -1 });
    }
  }

  renderDetail() {
    this.detailLayer.removeAll(true);
    const c = currentCase();
    if (!c) return;
    const dx = 864, dy = 122, dw = 352, dh = 316;

    // Todo lo que se dibuja aquí debe vivir dentro de detailLayer para que
    // renderDetail() pueda limpiarlo sin dejar paneles superpuestos.
    const R = (...args) => { const o = this.add.rectangle(...args); this.detailLayer.add(o); return o; };
    const T = (...args) => { const o = txt(this, ...args); this.detailLayer.add(o); return o; };
    const B = (...args) => { const o = button(this, ...args); this.detailLayer.add(o); return o; };

    R(dx, dy, dw, dh, 0x0e1013, 0.9).setOrigin(0).setStrokeStyle(1, 0x3b3b35, 0.8);
    R(dx + 1, dy + 1, dw - 2, 26, 0x14130f, 0.85).setOrigin(0);
    T(dx + 12, dy + 8, 'INSPECCIÓN', 8, '#8a7450', { mono: true });
    T(dx + dw - 12, dy + 8, `${state.actionsLeft} ACCIONES`, 8, state.actionsLeft <= 2 ? '#b25b4a' : '#8a7450', { mono: true, ox: 1 });

    const o = this.selectedObject;
    if (!o) {
      T(dx + 16, dy + 46, 'Selecciona un marcador', 18, '#c8bda9');
      T(dx + 16, dy + 78,
        'La escena no se va a repetir. Cada objeto que dejes sin mirar será una ausencia en el informe.',
        12, '#91897b', { wrap: dw - 32, lineSpacing: 6, body: true });
      T(dx + 16, dy + 154, 'PISTAS RECUPERADAS', 8, '#6f675a', { mono: true });
      const known = c.objects.filter(x => state.caseState.inspectedObjects.includes(x.uid)).length;
      T(dx + 16, dy + 172, `${known} / ${c.objects.length}`, 24, '#c9a227');
      const status = state.actionsLeft > 0 ? 'Todavía puedes moverte.' : 'No queda tiempo. Cierra la escena.';
      T(dx + 16, dy + 220, status, 11, state.actionsLeft > 0 ? '#7f8f86' : '#a85a4a', { wrap: dw - 32, body: true });
      return;
    }

    const inspected = state.caseState.inspectedObjects.includes(o.uid);
    const deep = state.caseState.deepAnalyzed.includes(o.uid);
    const status = o.debunked ? 'DESACREDITADO' : deep ? 'ANALIZADO' : inspected ? 'INSPECCIONADO' : 'SIN INSPECCIONAR';
    const statusColor = o.debunked ? '#9b5b5b' : deep ? C.teal : inspected ? C.gold : '#7d786c';
    T(dx + 16, dy + 42, o.name, 19, '#c8bda9');
    T(dx + 16, dy + 68, status, 8, statusColor, { mono: true });
    T(dx + 16, dy + 88, o.baseDesc, 11, '#9f9686', { wrap: dw - 32, lineSpacing: 4, body: true });
    if (inspected) {
      T(dx + 16, dy + 128, o.detail, 13, o.debunked ? '#9b7777' : '#d1c6b4', {
        wrap: dw - 32, lineSpacing: 5, body: true,
      });
      if (deep) {
        T(dx + 16, dy + 194, deepConclusion(o), 10, o.debunked ? '#9b7777' : C.teal, {
          wrap: dw - 32, lineSpacing: 4, body: true,
        });
      }
    }
    if (this.inspectionMessage) {
      T(dx + 16, dy + 238, this.inspectionMessage, 10, '#c2a37a', { wrap: dw - 32, lineSpacing: 4, body: true });
    }

    // Botones de acción.
    const bx = dx + 16;
    const by = dy + dh - 54;
    if (!inspected && state.actionsLeft >= 1) {
      B(bx + 100, by, 196, 36, 'Inspeccionar  ·  1', () => this.inspectObject(o, false), {
        size: 12, color: 0x201c15, hover: 0x322a1d, hoverStroke: 0xc9a227,
      });
    } else if (inspected && !deep && state.actionsLeft >= 2) {
      B(bx + 100, by, 196, 36, 'Análisis profundo  ·  2', () => this.inspectObject(o, true), {
        size: 11, color: 0x17221f, hover: 0x22332d, hoverStroke: 0x5f8f89,
      });
    } else if (!deep && !state.caseState.labUsed) {
      B(bx + 100, by, 196, 36, 'Pedir a Elena  ·  −8', () => this.labAnalysis(o), {
        size: 11, color: 0x201923, hover: 0x31263a, hoverStroke: 0x8970a5,
      });
    }
    T(dx + 16, by + 44,
      state.actionsLeft <= 0 ? 'Sin acciones. La escena se cierra.' : 'Elena no firma favores gratis.',
      9, '#6f675a', { mono: true });
  }

  addEvidenceClue(o, deep, source = 'escena') {
    const c = currentCase();
    const id = `ev_${c.index}_${o.uid}`;
    const truth = o.misleading ? 'false' : o.relevant ? 'true' : 'noise';
    const reliability = deep ? 'alta' : 'media';
    const text = deep ? deepConclusion(o) : o.detail;
    const existing = state.clues.find(cl => cl.id === id);
    const payload = {
      id, kind: 'evidence', caseIndex: c.index, sourceObjectId: o.uid,
      label: o.name, text, truth, reliability, source,
      pointsTo: o.suspectId || null, contradiction: !!o.contradiction,
      debunked: !!o.debunked || (o.misleading && deep), classification: null,
    };
    if (existing) Object.assign(existing, payload);
    else state.clues.push(payload);
  }

  inspectObject(o, deep) {
    const cost = deep ? 2 : 1;
    if (state.actionsLeft < cost) {
      this.inspectionMessage = 'No hay tiempo suficiente para eso.';
      sfx.fail();
      this.renderDetail();
      return;
    }
    state.actionsLeft -= cost;
    if (!state.caseState.inspectedObjects.includes(o.uid)) state.caseState.inspectedObjects.push(o.uid);
    if (deep) state.caseState.deepAnalyzed.push(o.uid);
    if (deep && o.misleading) o.debunked = true;

    // Alucinación: a cordura baja, el ruido puede parecer una pista.
    if (state.sanity < 50 && Math.random() < hallucinationChance()) {
      const hallucinated = {
        id: `hallu_${currentCase().index}_${Date.now()}`,
        kind: 'evidence', caseIndex: currentCase().index, sourceObjectId: null,
        label: 'Una figura en el umbral', text: 'Alguien espera junto a la puerta. Nadie más la ve.',
        truth: 'false', reliability: 'baja', source: 'alucinación',
        pointsTo: null, contradiction: false, debunked: false, hallucination: true, classification: null,
      };
      state.clues.push(hallucinated);
    }

    this.addEvidenceClue(o, deep, deep ? 'análisis profundo' : 'escena');
    this.inspectionMessage = deep
      ? 'El análisis profundo confirma el detalle. La certeza no te hace sentir mejor.'
      : 'La pista queda registrada. Todavía no significa nada por sí sola.';
    sfx.reveal();
    this.renderObjects();
    this.renderDetail();
    this.refreshHud();
    saveGame();

    if (state.actionsLeft <= 0) {
      this.inspectionMessage = 'No quedan acciones. Debes cerrar la escena con lo que has visto.';
      this.renderDetail();
    }
  }

  labAnalysis(o) {
    if (state.caseState.labUsed) {
      this.inspectionMessage = 'Elena ya gastó su favor. No habrá otro.';
      this.renderDetail();
      return;
    }
    if (state.elenaTrust < 20) {
      this.inspectionMessage = 'Elena ni siquiera levanta la vista. «No. Hazlo tú».';
      sfx.fail();
      this.renderDetail();
      return;
    }
    state.caseState.labUsed = true;
    state.elenaTrust = Math.max(0, state.elenaTrust - 8);
    if (!state.caseState.inspectedObjects.includes(o.uid)) state.caseState.inspectedObjects.push(o.uid);
    state.caseState.deepAnalyzed.push(o.uid);
    if (o.misleading) o.debunked = true;
    this.addEvidenceClue(o, true, 'laboratorio de Elena');
    this.inspectionMessage = 'Elena consigue el análisis. Tarda cuarenta minutos y no te mira al entregarlo.';
    sfx.lab();
    this.renderObjects();
    this.renderDetail();
    this.refreshHud();
    saveGame();
  }

  focusAction() {
    if (state.actionsLeft <= 0) {
      sfx.fail();
      this.inspectionMessage = 'No queda tiempo ni para respirar.';
      this.renderDetail();
      return;
    }
    const clues = state.clues.filter(cl => cl.kind === 'evidence' && cl.caseIndex === currentCase().index && !cl.debunked);
    if (!clues.length) {
      this.inspectionMessage = 'No hay nada que centrar todavía.';
      this.renderDetail();
      return;
    }
    state.actionsLeft--;
    this.refreshHud();
    sfx.heartbeat();

    this.modal('CENTRARSE', (ui) => {
      ui.text(ui.x + 36, ui.y + 70,
        'Julián cierra los ojos. Respira. La habitación deja de moverse.\nElige una pista para comprobar si es real. Cuesta 1 acción.',
        15, C.inkDim, { wrap: ui.w - 72, lineSpacing: 6, body: true });
      clues.slice(0, 6).forEach((cl, i) => {
        ui.button(ui.x + 36 + (i % 2) * 330, ui.y + 140 + Math.floor(i / 2) * 54, 300, 40, cl.label, () => {
          ui.close();
          const real = cl.truth === 'true' || cl.truth === 'noise';
          if (!real) cl.debunked = true;
          cl.verified = true;
          cl.reliability = real ? 'alta' : 'baja';
          state.sanity = Math.max(0, Math.min(100, state.sanity + (real ? 2 : -3)));
          this.inspectionMessage = real
            ? 'Es real. El detalle se sostiene cuando lo miras dos veces.'
            : 'No está ahí. Nunca estuvo ahí. Tu cabeza te está jugando una mala pasada.';
          sfx[real ? 'reveal' : 'whisper']();
          this.renderObjects();
          this.renderDetail();
          this.refreshHud();
          saveGame();
          if (state.sanity <= 0) this.afterSanityCheck();
        }, { size: 12 });
      });
    }, { w: 740, h: 440 });
  }

  confirmCloseScene() {
    this.modal('CERRAR LA ESCENA', (ui) => {
      ui.text(ui.x + 36, ui.y + 74,
        `Te quedan ${state.actionsLeft} acciones. Lo que no hayas investigado se pierde.\n\n¿Pasar a los interrogatorios?`,
        16, C.ink, { wrap: ui.w - 72, lineSpacing: 8, body: true });
      ui.button(ui.x + 36, ui.y + 190, 220, 44, 'Sí, interrogar', () => {
        ui.close();
        this.goInterrogation();
      }, { size: 15, color: 0x1f2a24, hover: 0x2a3a30, hoverStroke: 0x5f8f89 });
    }, { w: 640, h: 320 });
  }

  goInterrogation() {
    if (this.transitioning) return;
    state.phase = 'interrogation';
    const c = currentCase();
    state.caseState.inters = {};
    for (const s of c.suspects) {
      state.caseState.inters[s.id] = createInterrogation(s, c);
    }
    state.caseState.currentSuspect = c.suspects[0].id;
    state.caseState.inter = state.caseState.inters[c.suspects[0].id];
    saveGame();
    this.go('InterrogationScene');
  }
}

function deepConclusion(o) {
  if (o.misleading) return 'Conclusión: la evidencia fue colocada. Falta la mano que la puso.';
  if (o.hallucinated) return 'Conclusión: el detalle desaparece al mirarlo de nuevo. No es real.';
  if (o.relevant) return `Conclusión: apunta directamente a ${'un solo sospechoso'}. Cruza la línea base antes de acusar.`;
  return 'Conclusión: no aporta nada al caso.';
}

// ---------------------------------------------------------------------------
// INTERROGATION
// ---------------------------------------------------------------------------

class InterrogationScene extends BaseScene {
  constructor() {
    super('InterrogationScene');
  }

  create() {
    super.create();
    state.phase = 'interrogation';
    this.refreshHud();
    const c = currentCase();
    if (!c) return this.go('TitleScene');

    this.sectionTitle(70, 74, 'INTERROGATORIO', `Sospechosos: ${c.suspects.map(s => s.name).join(' · ')}`);

    // Fila de sospechosos.
    this.suspectLayer = this.add.container(0, 0);
    this.renderSuspectTabs();

    // Transcripción.
    this.panel(64, 186, 616, 326, 0x101116);
    this.add.rectangle(65, 187, 614, 26, 0x17140f, 0.85).setOrigin(0);
    txt(this, 82, 194, 'TRANSCRIPCIÓN  /  SALA 3', 8, '#8a7450', { mono: true });
    txt(this, 664, 194, 'GRABANDO', 8, '#7d3a34', { mono: true, ox: 1 });
    this.speech = txt(this, 88, 228, '', 15, C.ink, { wrap: 566, lineSpacing: 7, body: true });
    this.speechLog = [];

    // Retrato y lectura del cuerpo.
    this.panel(696, 186, 252, 326, 0x0e1013);
    this.portraitLayer = this.add.container(0, 0);

    // Tácticas.
    this.panel(964, 186, 252, 326, 0x121317);
    this.add.rectangle(965, 187, 250, 26, 0x17140f, 0.85).setOrigin(0);
    txt(this, 980, 194, 'TÁCTICAS', 8, '#8a7450', { mono: true });
    this.tacticLayer = this.add.container(0, 0);
    this.renderTactics();
    this.renderPortrait();

    // Elena observa desde el otro lado del espejo.
    this.panel(64, 526, 1152, 82, 0x0f1114);
    addPortrait(this, 'elena_watch', {
      id: 'elena', skin: 0xc9a583, hair: 0x2a1d18, color: 0x2f3b4a, portraitStyle: 'bun',
    }, { gaze: 0.1 });
    this.time.delayedCall(60, () => {
      if (this.textures.exists('elena_watch')) {
        this.add.image(112, 566, 'elena_watch').setDisplaySize(64, 64).setAlpha(0.8);
      }
    });
    txt(this, 160, 540, 'ELENA OBSERVA', 8, '#8a7450', { mono: true });
    this.elenaQuote = txt(this, 160, 556, '', 13, '#b9af9d', { wrap: 940, lineSpacing: 4, body: true });
    this.renderElenaQuote();

    button(this, 64, H - 54, 236, 40, 'Siguiente sospechoso', () => this.cycleSuspect(), {
      size: 14, color: 0x17202a, hover: 0x223240,
    });
    button(this, 316, H - 54, 236, 40, 'Emitir veredicto', () => {
      this.saveInterrogations();
      state.phase = 'verdict';
      saveGame();
      this.go('VerdictScene');
    }, { size: 14, color: 0x2a2417, hover: 0x3d3420, hoverStroke: 0xc9a227 });
    txt(this, 580, H - 42, '4 rondas por sospechoso. La línea base no miente; la gente sí.', 10, '#6f675a', { mono: true });

    this.intro();
  }

  renderElenaQuote() {
    if (!this.elenaQuote) return;
    const t = state.elenaTrust;
    let line;
    if (t >= 70) line = '«Estoy contigo. Pero no voy a firmar una confesión que no aguante la luz».';
    else if (t >= 45) line = '«Cuidado con cómo lo dices. La línea base importa más que la respuesta».';
    else if (t >= 25) line = '«No me mires a mí. Mira sus manos cuando nombras a la víctima».';
    else line = '«Hazlo tú. Yo ya no sé qué parte de ti está interrogando».';
    const inter = currentInter();
    if (inter && inter.aggression >= 2) line = '«Estás empujando demasiado. Eso no es leer, es forzar».';
    this.elenaQuote.setText(line);
  }

  intro() {
    const s = currentSuspect();
    if (!s) return;
    const inter = currentInter();
    const humiliated = state.flags.humiliated[s.id];
    if (inter && !inter.baselineDone) {
      const text = humiliated
        ? `${s.name} entra y no se sienta hasta el último segundo. «Usted. Otra vez. Ya sé cómo trabaja».`
        : `${s.name} se sienta. No dice nada. La silla chirría.\\n\\nAntes de preguntar, observa su línea base: cómo respira, dónde deja las manos, cuánto tarda en parpadear.`;
      this.setSpeech(text);
    } else {
      const text = humiliated
        ? `${s.name} entra y no se sienta hasta el último segundo. «Usted. Otra vez. Ya sé cómo trabaja».`
        : `${s.name} se sienta. Postura inicial: ${s.baseline}`;
      this.setSpeech(text);
    }
  }

  setSpeech(text) {
    this.speechLog.push(text);
    if (this.speechLog.length > 2) this.speechLog.shift();
    const display = this.speechLog.join('\n\n');
    const distorted = distortText(display);
    typewriter(this, this.speech, distorted, 9);
    if (state.sanity < 70 && Math.random() < 0.4) sfx.whisper();
  }

  renderSuspectTabs() {
    this.suspectLayer.removeAll(true);
    const c = currentCase();
    c.suspects.forEach((s, i) => {
      const x = 64 + i * 296;
      const y = 130;
      const active = s.id === state.caseState.currentSuspect;
      const closed = state.caseState.suspectClosed[s.id];
      const inter = state.caseState.inters?.[s.id];
      const g = this.add.graphics();
      g.fillStyle(active ? 0x24262e : 0x121317, 0.96);
      g.fillRoundedRect(x, y, 286, 44, 3);
      g.lineStyle(1, active ? 0x9b8241 : 0x2b2d34, active ? 0.95 : 0.7);
      g.strokeRoundedRect(x, y, 286, 44, 3);
      if (active) {
        g.fillStyle(0xc9a227, 0.7);
        g.fillRect(x, y + 42, 286, 1.5);
      }
      const label = `${s.name}${closed ? '  [CERRADO]' : ''}`;
      const t = txt(this, x + 14, y + 8, label, 13, closed ? '#6b675c' : active ? C.gold : C.ink);
      const sub = txt(this, x + 14, y + 26,
        inter?.baselineDone ? (closed ? 'SIN MÁS DECLARACIONES' : `RONDA ${inter.rounds} / ${inter.maxRounds}`) : 'LÍNEA BASE PENDIENTE',
        7, closed ? '#6b675c' : inter?.baselineDone ? '#7f8f86' : '#a8834a', { mono: true });
      const hit = this.add.rectangle(x + 143, y + 22, 286, 44, 0xffffff, 0.001)
        .setInteractive({ useHandCursor: true });
      hit.on('pointerdown', () => this.selectSuspect(s.id));
      this.suspectLayer.add([g, t, sub, hit]);
    });
  }

  selectSuspect(id) {
    if (state.caseState.currentSuspect) this.interrogationFor(state.caseState.currentSuspect);
    state.caseState.currentSuspect = id;
    state.caseState.inter = this.interrogationFor(id);
    this.speechLog = [];
    const inter = this.interrogationFor(id);
    if (inter.log.length) {
      this.speechLog = inter.log.slice(-2).map(x => x.text);
    }
    this.renderSuspectTabs();
    this.renderPortrait();
    this.renderTactics();
    this.renderElenaQuote();
    if (!inter.log.length) this.intro();
    else if (this.speech) typewriter(this, this.speech, distortText(this.speechLog.join('\n\n')), 9);
  }

  cycleSuspect() {
    const c = currentCase();
    const idx = c.suspects.findIndex(s => s.id === state.caseState.currentSuspect);
    const next = c.suspects[(idx + 1) % c.suspects.length];
    this.selectSuspect(next.id);
  }

  saveCurrentInter() {
    // El estado inter se guarda en caseState; ya está referenciado
    saveGame();
  }

  saveInterrogations() {
    // Persistimos el estado interno de cada sospechoso para el veredicto
    saveGame();
  }

  selectSuspectTab(id) {
    this.selectSuspect(id);
  }

  /**
   * Recupera el interrogatorio de un sospechoso, conservándolo entre visitas.
   */
  interrogationFor(suspectId) {
    const c = currentCase();
    const s = c.suspects.find(x => x.id === suspectId);
    if (!s) return null;
    if (!state.caseState.inters) state.caseState.inters = {};
    if (!state.caseState.inters[suspectId]) {
      state.caseState.inters[suspectId] = createInterrogation(s, c);
    }
    return state.caseState.inters[suspectId];
  }

  renderPortrait() {
    if (this.blinkLoop) { this.blinkLoop.remove(); this.blinkLoop = null; }
    this.portraitLayer.removeAll(true);
    const s = currentSuspect();
    if (!s) return;
    const inter = currentInter();
    const eff = effects();
    const stress = inter?.stress ?? 10;
    const sweatLevel = Math.min(0.95, 0.08 + stress / 130);
    const corrupted = eff.paranoia && Math.random() < 0.4;
    const fakeTell = eff.hallucination && Math.random() < (50 - state.sanity) / 120;

    const P = (...args) => { const o = txt(this, ...args); this.portraitLayer.add(o); return o; };

    P(712, 194, 'LECTURA CORPORAL', 8, '#8a7450', { mono: true });
    P(822, 214, s.title.toUpperCase(), 8, '#7d786c', { mono: true, ox: 0.5 });
    P(822, 228, s.name, 18, '#c8bda9', { ox: 0.5 });
    this.add.rectangle(822, 248, 206, 1, 0x3a3428, 0.7);

    addPortrait(this, `portrait_${s.id}`, s, {
      sweat: sweatLevel,
      jaw: Math.min(0.8, stress / 110),
      gaze: fakeTell ? -0.8 : stress > 55 ? -0.35 : 0.1,
      blink: 0,
      corrupt: corrupted,
      tension: stress / 100,
    });

    this.time.delayedCall(50, () => {
      if (!this.textures.exists(`portrait_${s.id}`)) return;
      const img = this.add.image(822, 340, `portrait_${s.id}`).setDisplaySize(188, 188);
      this.portraitLayer.add(img);
      this.tweens.add({
        targets: img, alpha: { from: 1, to: 0.95 }, duration: 2200, yoyo: true, repeat: -1,
      });

      this.blinkLoop = this.time.addEvent({
        delay: 3200 + Math.random() * 2200,
        loop: true,
        callback: () => {
          if (!img.active) return;
          addPortrait(this, `portrait_${s.id}_blink`, s, {
            sweat: sweatLevel, blink: 1, tension: stress / 100,
          });
          this.time.delayedCall(60, () => {
            if (this.textures.exists(`portrait_${s.id}_blink`) && img.active) {
              img.setTexture(`portrait_${s.id}_blink`);
              this.time.delayedCall(120, () => {
                if (img.active && this.textures.exists(`portrait_${s.id}`)) img.setTexture(`portrait_${s.id}`);
              });
            }
          });
        },
      });
    });

    P(822, 440, `LÍNEA BASE: ${s.baseline}`, 8, '#7d786c', { mono: true, ox: 0.5, align: 'center', wrap: 220 });
    if (inter) {
      // Testigos de ronda.
      for (let i = 0; i < inter.maxRounds; i++) {
        const active = i < inter.rounds;
        const dot = this.add.circle(760 + i * 20, 466, 4, active ? 0xc9a227 : 0x2b2820)
          .setStrokeStyle(1, active ? 0x9b8241 : 0x4b4232);
        this.portraitLayer.add(dot);
      }
      P(880, 459, `${inter.maxRounds - inter.rounds} RESTANTES`, 8, '#7d786c', { mono: true, ox: 1 });
      if (inter.closed) P(822, 482, 'SE HA CERRADO', 10, '#a83232', { mono: true, ox: 0.5 });
      else if (inter.broke) P(822, 482, 'AL LÍMITE', 10, '#c9a227', { mono: true, ox: 0.5 });
      else P(822, 482, inter.baselineDone ? 'OBSERVANDO' : 'CALIBRANDO', 8, '#5f8f89', { mono: true, ox: 0.5 });

      if (inter.lastTell) {
        P(710, 496, inter.lastTell, 8, fakeTell ? '#8b6fa0' : '#b9af9d', {
          wrap: 224, lineSpacing: 2, body: true,
        });
      }
    }
  }

  renderTactics() {
    this.tacticLayer.removeAll(true);
    const s = currentSuspect();
    const inter = currentInter();
    if (!s || !inter) return;
    const T = (...args) => { const o = txt(this, ...args); this.tacticLayer.add(o); return o; };
    const B = (...args) => { const o = button(this, ...args); this.tacticLayer.add(o); return o; };

    if (!inter.baselineDone) {
      this.renderCalibration(s, inter, T, B);
      return;
    }

    const disabled = inter.closed || inter.rounds >= inter.maxRounds;
    T(980, 218, disabled ? 'SIN RESPUESTA' : 'ELIGE UNA TÁCTICA', 8, disabled ? '#7d3a34' : '#7d6b4f', { mono: true });

    TACTICS.forEach((t, i) => {
      const y = 236 + i * 38;
      const b = B(1088, y + 15, 208, 32, t.label, () => {
        if (disabled) {
          this.setSpeech(`${s.name} no va a hablar más. Pide abogado.`);
          return;
        }
        if (t.id === 'confront') this.chooseEvidence();
        else this.useTactic(t.id);
      }, {
        size: 11,
        color: disabled ? 0x141519 : 0x1b1c21,
        hover: 0x2a2c33,
        textColor: disabled ? '#4f5158' : C.ink,
        sound: !disabled,
      });
    });

    T(980, 468, disabled ? 'La silla queda vacía.' : 'Hipnosis −7 cordura. Farol: puede ser descubierto.', 8,
      disabled ? '#6b675c' : '#6b675c', { wrap: 220, lineSpacing: 2 });

    if (inter.broke && !disabled) {
      if (s.role === 'secreto' && !inter.secretConfessed) {
        B(1034, 500, 100, 26, 'Su secreto', () => this.listenSecret(), {
          size: 9, color: 0x24201a, hover: 0x352e22,
        });
      }
      B(1144, 500, 100, 26, 'Confesión', () => this.pressConfession(), {
        size: 9, color: 0x2a1c1c, hover: 0x3d2727, hoverStroke: 0x8f3c3c,
      });
    }
  }

  renderCalibration(s, inter, T, B) {
    T(980, 218, 'CALIBRACIÓN', 8, '#c9a227', { mono: true });
    T(980, 236,
      'Antes de presionar, escucha su línea base. Sin coste de ronda.',
      9, '#9f9686', { wrap: 220, lineSpacing: 3, body: true });
    const opts = [
      ['Preguntar por la víctima', 'victim'],
      ['Pedir su coartada', 'alibi'],
      ['Quedarte callado', 'silence'],
    ];
    opts.forEach(([label, kind], i) => {
      B(1088, 300 + i * 46, 208, 34, label, () => this.calibrate(kind), {
        size: 11, color: 0x191b20, hover: 0x252932, hoverStroke: 0xc9a227,
      });
    });
    T(980, 450,
      'Lo que observes aquí será tu referencia. Si se desvía después, no será casualidad.',
      8, '#6f675a', { wrap: 220, lineSpacing: 3, body: true });
  }

  calibrate(kind) {
    const s = currentSuspect();
    const inter = currentInter();
    if (!s || !inter || inter.baselineDone) return;
    inter.baselineDone = true;
    inter.baselineKind = kind;
    state.flags.observed[s.id] = true;

    const observations = {
      victim: `${s.name} habla de ${currentCase().victim}. ${s.tellTruth || 'Su relato se vuelve más preciso de lo necesario.'} Después corrige una fecha que nadie le pidió.`,
      alibi: `${s.name} repite su coartada en el mismo orden, con las mismas pausas. ${s.tellLie || 'Hay una pausa demasiado limpia antes del nombre de la víctima.'}`,
      silence: `Dejas pasar doce segundos. ${s.name} no llena el silencio. ${s.baseline} Cuando por fin habla, lo hace mirando la puerta.`,
    };
    const text = observations[kind] || observations.silence;
    const observation = {
      id: `obs_${currentCase().index}_${s.id}`,
      kind: 'testimony', caseIndex: currentCase().index, sourceObjectId: null,
      label: `Línea base de ${s.name}`, text, truth: s.role === 'culpable' ? 'true' : 'noise',
      reliability: 'media', source: 'calibración', pointsTo: s.id,
      contradiction: false, debunked: false, classification: null,
    };
    if (!state.clues.find(cl => cl.id === observation.id)) state.clues.push(observation);

    inter.log.push({ tacticId: 'baseline', text, tell: s.tellTruth });
    inter.lastTell = s.tellTruth;
    this.setSpeech(text);
    sfx.paper();
    this.refreshHud();
    this.renderSuspectTabs();
    this.renderPortrait();
    this.renderTactics();
    this.renderElenaQuote();
    saveGame();
  }

  chooseEvidence() {
    const c = currentCase();
    const clues = state.clues.filter(cl =>
      cl.caseIndex === c.index && (cl.kind === 'evidence' || cl.kind === 'testimony') && !cl.debunked
    );
    if (!clues.length) {
      this.setSpeech('No tienes nada que poner sobre la mesa. Ni siquiera una mentira que sostenga el gesto.');
      return;
    }
    this.modal('CONFRONTAR', (ui) => {
      ui.text(ui.x + 36, ui.y + 66,
        'Elige la pista. Lo que pongas sobre la mesa puede cerrar una boca o abrir una herida.',
        14, C.inkDim, { wrap: ui.w - 72, lineSpacing: 6, body: true });
      clues.slice(0, 6).forEach((cl, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        ui.button(ui.x + 36 + col * 330, ui.y + 130 + row * 56, 300, 42,
          `${cl.label}${cl.reliability === 'baja' ? '  (?)' : ''}`, () => {
            ui.close();
            this.useTactic('confront', {
              revealed: true,
              uid: cl.sourceObjectId,
              falseClue: cl.truth === 'false' || !!cl.hallucination,
              pointsTo: cl.pointsTo,
            });
          }, { size: 12 });
      });
    }, { w: 740, h: 460 });
  }

  useTactic(tacticId, evidenceOverride = null) {
    const s = currentSuspect();
    const c = currentCase();
    const inter = currentInter();
    if (!s || !inter) return;
    if (!inter.baselineDone) {
      this.setSpeech('Primero necesitas una línea base. Sin ella, cualquier gesto es una historia que te cuentas a ti mismo.');
      return;
    }
    if (inter.closed || inter.rounds >= inter.maxRounds) {
      this.setSpeech(`${s.name} ya no responde. La silla está vacía.`);
      return;
    }

    let evidence = evidenceOverride;
    if (tacticId === 'confront' && !evidence) {
      this.chooseEvidence();
      return;
    }

    const res = applyTactic(inter, s, tacticId, c, evidence);
    if (!res.ok) {
      this.setSpeech(res.text || 'No responde.');
      return;
    }

    if (res.effects.trust) adjustStats({ trust: res.effects.trust });
    if (tacticId === 'hypnosis') applySanityEvent('hypnosis');
    if (tacticId === 'bluff') applySanityEvent('lie');
    if (tacticId === 'bluff' && res.text.includes('está mintiendo')) {
      applySanityEvent('lieCaught');
      sfx.fail();
      shake(this, 0.006, 200);
    }
    if (tacticId === 'provoke' || tacticId === 'hypnosis') adjustStats({ trust: -3 });
    if (tacticId === 'empathy' && state.elenaTrust > 40) adjustStats({ trust: +1 });

    if (res.closed) {
      state.caseState.suspectClosed[s.id] = true;
      sfx.door();
    }
    if (res.broke) {
      sfx.reveal();
      flash(this, 0xc9a227, 0.18, 300);
    }

    this.setSpeech(res.text);
    this.refreshHud();
    this.renderSuspectTabs();
    this.renderPortrait();
    this.renderTactics();
    this.renderElenaQuote();
    saveGame();
    this.afterSanityCheck();
  }

  listenSecret() {
    const s = currentSuspect();
    const c = currentCase();
    const inter = currentInter();
    const r = confessSecret(inter, s, c);
    if (!r.ok) {
      this.setSpeech(r.text || 'No hay nada más que escuchar.');
      return;
    }
    adjustStats({ trust: r.trust, sanity: -2 });
    state.clues.push({
      id: `secret_${c.index}_${s.id}`, kind: 'testimony', caseIndex: c.index,
      sourceObjectId: null, label: `Secreto de ${s.name}`,
      text: r.text, truth: 'noise', reliability: 'alta', source: 'confesión',
      pointsTo: s.id, contradiction: false, debunked: false, classification: null,
    });
    if (r.closed) state.caseState.suspectClosed[s.id] = true;
    this.setSpeech(r.text);
    this.refreshHud();
    this.renderSuspectTabs();
    this.renderPortrait();
    this.renderTactics();
    this.renderElenaQuote();
    saveGame();
    this.afterSanityCheck();
  }

  pressConfession() {
    const s = currentSuspect();
    const c = currentCase();
    const inter = currentInter();
    if (!inter || !inter.broke) {
      this.setSpeech('Todavía no está roto. Presionar ahora solo le dará una razón para callarse.');
      return;
    }
    inter.closed = true;
    state.caseState.suspectClosed[s.id] = true;

    if (s.guilt) {
      if (inter.brokeTooHard) {
        state.flags.confessionVoided = true;
        applySanityEvent('innocentExecuted');
        adjustStats({ trust: -25, obsession: 8 });
        this.setSpeech(
          'Confiesa. Pero sus abogados dirán que la confesión fue obtenida bajo presión.\n' +
          'Elena apaga la grabadora sin decir nada.',
        );
      } else {
        applySanityEvent('brokenCorrectly');
        const trait = c.droppedTrait;
        const added = addSpecterClue(trait, 'alta', 'confesión rota');
        const label = traitById(trait).label;
        state.flags.caseBroken.push(c.index);
        state.clues.push({
          id: `confession_${c.index}_${s.id}`, kind: 'testimony', caseIndex: c.index,
          sourceObjectId: null, label: `Confesión de ${s.name}`,
          text: `Confesó el crimen. Dijo que El Espectro tiene ${label.toLowerCase()}.`,
          truth: 'true', reliability: 'alta', source: 'confesión',
          pointsTo: s.id, contradiction: false, debunked: false, classification: null,
        });
        this.setSpeech(
          `Confiesa. Y en el último minuto, cuando ya no le importa, suelta algo que no le pediste:\n` +
          `«El que me dijo que lo hiciera… tiene ${label.toLowerCase()}».\n\n` +
          (added ? 'Esa es una pista sobre el que llaman El Espectro.' : 'Ya tenías esa pista.'),
        );
        sfx.reveal();
        flash(this, 0xc9a227, 0.25, 400);
      }
    } else {
      applySanityEvent('innocentExecuted');
      adjustStats({ trust: -15 });
      state.flags.innocentTraumatized[s.id] = true;
      state.flags.humiliated[s.id] = true;
      this.setSpeech(
        `${s.name} grita que no lo hizo. Y no lo hizo.\n` +
        'Lo presionaste hasta romperlo sin razón. Elena se lleva una mano a la cara.',
      );
      sfx.fail();
      shake(this, 0.01, 300);
    }

    state.caseState.confessionDone = { id: s.id, guilt: s.guilt };
    this.refreshHud();
    this.renderSuspectTabs();
    this.renderPortrait();
    this.renderTactics();
    this.renderElenaQuote();
    saveGame();
    this.afterSanityCheck();
  }
}

// ---------------------------------------------------------------------------
// VERDICT
// ---------------------------------------------------------------------------

class VerdictScene extends BaseScene {
  constructor() {
    super('VerdictScene');
  }

  create() {
    super.create();
    state.phase = 'verdict';
    this.refreshHud();
    const c = currentCase();

    this.sectionTitle(70, 80, 'VEREDICTO', 'La decisión no se puede deshacer');

    this.panel(70, 130, 1140, 150, 0x101116);
    txt(this, 96, 152, '¿A quién arrestas?', 18, C.gold);
    txt(this, 96, 184,
      'Una acusación errónea deja al culpable libre y a un testigo sin protección.\n' +
      'El Espectro siempre está mirando lo que decides.',
      14, C.inkDim, { wrap: 1080, lineSpacing: 6 });

    c.suspects.forEach((s, i) => {
      const x = 70 + i * 386;
      const y = 300;
      const inter = state.caseState.interBySuspect?.[s.id]
      || (state.caseState.inters && state.caseState.inters[s.id]);
      const broken = inter && inter.broke;

      this.panel(x, y, 366, 250, 0x14151a);
      addPortrait(this, `v_${s.id}`, s, {});
      this.time.delayedCall(60, () => {
        if (this.textures.exists(`v_${s.id}`)) {
          this.add.image(x + 60, y + 62, `v_${s.id}`).setDisplaySize(88, 88);
        }
      });
      txt(this, x + 116, y + 26, s.name, 17, C.ink);
      txt(this, x + 116, y + 50, s.title.toUpperCase(), 9, C.inkDim, { mono: true });
      txt(this, x + 116, y + 68, `${s.personality.toUpperCase()}`, 9, '#6b675c', { mono: true });
      txt(this, x + 116, y + 84,
        state.caseState.suspectClosed[s.id] ? 'CERRADO · pidió abogado' : 'Abierto al diálogo',
        10, state.caseState.suspectClosed[s.id] ? C.red : '#7d786c', { mono: true });

      txt(this, x + 20, y + 120, `Coartada: ${s.alibi}`, 11, '#a5a094', { wrap: 326, lineSpacing: 3 });

      button(this, x + 108, y + 205, 200, 40, broken ? 'ARRESTAR (roto)' : 'ARRESTAR', () => {
        this.doArrest(s);
      }, { size: 14, color: 0x241a1a, hover: 0x352424 });
    });

    button(this, 70, H - 62, 300, 44, 'No arrestar a nadie', () => this.noArrest(), {
      size: 15, color: 0x1b2430,
    });
  }

  doArrest(s) {
    const c = currentCase();
    const inter = state.caseState.interBySuspect?.[s.id]
      || (state.caseState.inters && state.caseState.inters[s.id])
      || currentInter();
    const correct = s.id === c.guiltyId;
    const broken = inter && inter.broke && !inter.brokeTooHard;

    this.modal('INFORME FINAL', (ui) => {
      ui.text(ui.x + 36, ui.y + 70,
        `Acusas a ${s.name} (${s.title}).\n\nElena firma el informe sin mirarte.`,
        16, C.ink, { wrap: ui.w - 72, lineSpacing: 8 });
      ui.button(ui.x + 36, ui.y + 180, 240, 44, 'Firmar', () => {
        ui.close();
        this.resolveArrest(s, correct, broken);
      }, { size: 15 });
    }, { w: 640, h: 300 });
  }

  resolveArrest(s, correct, broken) {
    const c = currentCase();

    if (correct) {
      state.livesSaved++;
      state.caseState.inspectedObjects = [];
      c.solved = true;
      c.verdict = broken ? 'confeso' : 'arrestado';

      if (broken) {
        applySanityEvent('brokenCorrectly');
        const added = addSpecterClue(c.droppedTrait, 'alta', 'confesión');
        this.resultModal(
          'CASO CERRADO',
          `Confiesa en voz baja. Al final, casi como un regalo:\n«El que me contrató tiene ${traitById(c.droppedTrait).label.toLowerCase()}».`,
          added ? 'Has obtenido una pista sobre El Espectro.' : 'Ya conocías esa pista.',
          0xc9a227,
        );
      } else {
        applySanityEvent('correctVerdict');
        this.resultModal(
          'CASO CERRADO',
          'Lo detienes sin que diga una palabra. A la mañana siguiente aparece muerto en su celda.\n' +
          'El informe dice que fue una sobredosis. El expediente dice que El Espectro llegó antes.',
          0xa83232,
        );
      }
      state.flags.caseVerdicts.push('correct');
    } else {
      // Arrestaste a un inocente
      state.flags.witnessAlive[c.index] = false;
      state.avoidableDeaths++;
      state.flags.innocentTraumatized[s.id] = true;
      applySanityEvent('caseFailed');
      applySanityEvent('witnessDied');
      state.flags.caseVerdicts.push('wrong');
      this.resultModal(
        'ERROR DE CÁLCULO',
        `${s.name} está limpio. Lo supiste a las dos horas.\n\n` +
        `A la mañana siguiente, el testigo ${c.witness} aparece muerto.\n` +
        'El verdadero culpable se marchó con la llave y la sonrisa.',
        0xa83232,
      );
    }

    state.caseState.tempCorrect = correct;
    this.refreshHud();
    saveGame();
  }

  noArrest() {
    const c = currentCase();
    applySanityEvent('caseUnresolved');
    state.flags.caseVerdicts.push('unresolved');
    this.resultModal(
      'SIN ACUSACIÓN',
      'No firmas. El caso se queda abierto, y el tiempo no perdona.\n' +
      'Algo en la noche se pierde para siempre.',
      0x8a8578,
    );
  }

  resultModal(title, text, color) {
    this.modal(title, (ui) => {
      ui.text(ui.x + 36, ui.y + 72, text, 16, C.ink, { wrap: ui.w - 72, lineSpacing: 8 });
      ui.button(ui.x + 36, ui.y + 200, 240, 44, 'Continuar', () => {
        ui.close();
        this.advance();
      }, { size: 15, color: 0x1f2a24, hover: 0x2a3a30 });
    }, { w: 760, h: 330, closeLabel: false });
  }

  advance() {
    this.resultModalDone = true;
    const next = state.currentCaseIndex + 1;
    if (next >= 3) {
      this.afterSanityCheck();
      state.phase = 'finale';
      saveGame();
      this.go('FinaleScene');
    } else {
      state.phase = 'between';
      saveGame();
      this.go('BetweenScene', { nextIndex: next });
    }
  }
}

// ---------------------------------------------------------------------------
// BETWEEN — El Espectro activo
// ---------------------------------------------------------------------------

class BetweenScene extends BaseScene {
  constructor() {
    super('BetweenScene');
  }

  create(data) {
    super.create();
    state.phase = 'between';
    const nextIndex = data.nextIndex ?? state.currentCaseIndex + 1;
    state.currentCaseIndex = nextIndex;
    state.currentCase = null;

    const c = currentCase();
    this.sectionTitle(70, 80, 'ENTRE CASOS', 'El Espectro no duerme');

    // El Espectro toma decisiones según lo sucedido
    const msg = specterMessage();
    state.flags.pendingSpecterMsg = msg;

    // Cada caso añade presión
    if (state.espectroClues.length >= 3) {
      plantFalseClue(c);
    }
    if (state.avoidableDeaths > 0 && Math.random() < 0.6) {
      manipulateInnocent(c);
    }
    if (state.caseState.tempCorrect) {
      state.livesSaved += 0;
    }

    saveGame();
    this.refreshHud();

    // Escena: papel quemado / mensaje
    this.panel(70, 130, 720, 330, 0x101116);
    txt(this, 96, 152, 'MENSAJE SIN FIRMA', 10, C.red, { mono: true });
    const body = txt(this, 96, 178, '', 20, '#d6c4c4', { wrap: 660, lineSpacing: 10 });
    typewriter(this, body, `«${msg}»`, 22).then(() => sfx.whisper());

    // Consecuencias
    this.panel(820, 130, 390, 330, 0x14151a);
    txt(this, 846, 150, 'CONSECUENCIAS', 10, C.inkDim, { mono: true });
    const lines = [];
    if (state.flags.caseVerdicts.at(-1) === 'correct') {
      lines.push('• Caso cerrado. Alguien vive que debía morir.');
    }
    if (state.flags.caseVerdicts.at(-1) === 'wrong') {
      lines.push('• Arrestaste a un inocente. Un testigo murió.');
    }
    if (state.flags.caseVerdicts.at(-1) === 'unresolved') {
      lines.push('• Caso sin resolver. Elena lo anotó.');
    }
    if (state.flags.innocentTraumatized && Object.keys(state.flags.innocentTraumatized).length) {
      lines.push(`• Inocente traumatizado: ${Object.keys(state.flags.innocentTraumatized).length}`);
    }
    if (state.espectroClues.length) {
      lines.push(`• Pistas sobre El Espectro: ${state.espectroClues.length}`);
    }
    if (state.sanity < 70) lines.push('• Tu letra no es la misma que ayer.');
    lines.forEach((l, i) => txt(this, 846, 178 + i * 30, l, 13, C.ink, { wrap: 340, lineSpacing: 4 }));

    // Centro de descanso
    button(this, 70, H - 62, 280, 44, 'Descansar (Cordura +12)', () => {
      applySanityEvent('rest');
      adjustStats({ trust: 2 });
      this.refreshHud();
      this.say('Duermes cuatro horas. Despiertas con la boca seca y el nombre de alguien en la cabeza.',
        { speaker: 'Julián', hold: 1600 });
      saveGame();
    }, { size: 14, color: 0x1b2430 });

    button(this, 370, H - 62, 320, 44, 'Llamar a Elena', () => {
      if (state.elenaTrust >= 45) {
        applySanityEvent('elenaHelp');
        adjustStats({ trust: 5 });
        this.say('Elena contesta al segundo tono. «No cuelgues. Si tienes algo, dímelo ahora».',
          { speaker: 'Elena', color: '#b9a4c9', hold: 1800 });
      } else {
        adjustStats({ trust: 2 });
        this.say('Elena deja sonar cinco tonos. Cuando contesta, solo dice: «¿Qué quieres?».',
          { speaker: 'Elena', color: '#b9a4c9', hold: 1800 });
      }
      this.refreshHud();
      saveGame();
    }, { size: 14 });

    button(this, W - 200, H - 62, 300, 44, 'Caso siguiente', () => {
      resetCaseState();
      state.actionsLeft = 8;
      state.phase = 'briefing';
      saveGame();
      this.go('BriefingScene');
    }, { size: 15, color: 0x2a2417, hover: 0x3d3420 });
  }
}

// ---------------------------------------------------------------------------
// FINALE — Acto Final en 3 fases
// ---------------------------------------------------------------------------

class FinaleScene extends BaseScene {
  constructor() {
    super('FinaleScene');
  }

  create() {
    super.create();
    state.phase = 'finale';
    this.refreshHud();
    this.stage = 'A';
    this.duelIndex = 0;
    this.currentDuel = null;
    this.confrontRound = 0;
    this.renderStageA();
  }

  // ---------- Fase A ----------
  renderStageA() {
    this.children.list.filter(o => o.depth === 0 || o.depth === 5).forEach(() => {});
    this.sectionTitle(70, 74, 'ACTO FINAL — EL TABLERO DE CIERRE',
      'Rellena la matriz. Solo tú decides qué significa cada celda.');

    const board = closingBoard();
    const bx = 60, by = 130, bw = 860, bh = 380;
    corkboard(this, bx, by, bw, bh);

    const totalCols = board.cols.length;
    const colW = (bw - 200) / Math.max(1, totalCols);
    const startX = bx + 200;
    const rowH = 72;

    // Cabeceras de rasgos
    board.cols.forEach((col, i) => {
      const x = startX + i * colW + colW / 2;
      const t = txt(this, x, by + 14, col.label, 10, col.known ? '#d9cdb4' : '#6b675c', {
        wrap: colW - 12, ox: 0.5, align: 'center',
      });
      if (col.reliability) {
        const col2 = col.reliability === 'alta' ? C.teal : col.reliability === 'media' ? C.gold : '#8a8578';
        txt(this, x, by + 50, col.reliability.toUpperCase(), 8, col2, { mono: true, ox: 0.5 });
      }
      pin(this, x, by + 6, 0x8a7430);
    });

    // Filas
    board.rows.forEach((row, r) => {
      const y = by + 76 + r * rowH;
      txt(this, bx + 18, y + 12, row.name, 13, C.ink, { wrap: 170 });
      txt(this, bx + 18, y + 32, row.title.toUpperCase(), 8, C.inkDim, { mono: true });

      board.cols.forEach((col, i) => {
        const x = startX + i * colW;
        const key = `${row.id}:${col.traitId}`;
        const corruptedCell = board.corrupted.includes(key);
        const value = board.filled[key];
        const label = value === 'yes' ? 'SÍ' : value === 'no' ? 'NO' : value === 'unclear' ? '?' : '·';
        const color = corruptedCell ? 0x5a1f1f : value === 'yes' ? 0x2e4a3a : 0x1d1e22;

        const cell = this.add.rectangle(x + colW / 2, y + 20, colW - 10, 42, color)
          .setStrokeStyle(1, corruptedCell ? 0xa83232 : 0x3a3d46)
          .setInteractive({ useHandCursor: true });
        const t = txt(this, x + colW / 2, y + 20, label, 14, C.ink, { ox: 0.5, oy: 0.5, mono: true });

        cell.on('pointerdown', () => {
          const order = [undefined, 'yes', 'no', 'unclear'];
          const idx = order.indexOf(value);
          const nextVal = order[(idx + 1) % order.length];
          setMatrixCell(row.id, col.traitId, nextVal);
          sfx.click();
          t.setText(nextVal === 'yes' ? 'SÍ' : nextVal === 'no' ? 'NO' : nextVal === 'unclear' ? '?' : '·');
          cell.setFillStyle(nextVal === 'yes' ? 0x2e4a3a : 0x1d1e22);
          saveGame();
        });
      });
      pin(this, bx + 10, y + 20, row.id === state.espectroId ? 0x8a2020 : 0x4a4d57);
    });

    // Hilos de sospecha: une filas con más "SÍ"
    const nodes = board.rows.map((row, r) => ({ x: bx + 100, y: by + 96 + r * rowH }));
    const yesCounts = board.rows.map(row =>
      board.cols.filter(col => board.filled[`${row.id}:${col.traitId}`] === 'yes').length);
    const maxYes = Math.max(...yesCounts, 0);
    if (maxYes >= 2) {
      const top = yesCounts.map((n, i) => [n, i]).filter(([n]) => n === maxYes).map(([, i]) => i);
      for (let i = 1; i < top.length; i++) drawThreads(this, nodes, [[top[0], top[i]]], 2);
    }

    // Panel derecho con opinión de Elena
    this.panel(950, 130, 260, 380, 0x14151a);
    const opinion = elenaOpinion();
    txt(this, 972, 150, 'ELENA', 10, opinion.honest ? C.teal : C.inkDim, { mono: true });
    txt(this, 972, 172, opinion.text, 13, C.ink, { wrap: 220, lineSpacing: 6 });

    const hidden = [];
    if (state.sanity < 50) hidden.push('Algunas celdas no dicen la verdad.');
    if (state.sanity < 30) hidden.push('El tablero está corrupto.');
    hidden.forEach((h, i) => txt(this, 972, 320 + i * 22, '· ' + h, 11, C.violet, { wrap: 220 }));

    txt(this, 972, 400, `Cordura ${Math.round(state.sanity)}`, 11, sanityColor(state.sanity) === 0 ? C.ink : '#b9b3a4', { mono: true });

    button(this, 950, 530, 260, 44, 'Ir a los duelos', () => {
      this.renderStageB();
    }, { size: 15, color: 0x2a2417, hover: 0x3d3420 });

    button(this, 70, H - 62, 260, 44, 'Volver al caso', () => {
      state.phase = 'verdict';
      this.go('VerdictScene');
    }, { size: 13, color: 0x1b2430 });

    txt(this, 350, H - 50,
      'Cada acción es irreversible. Los inocentes no son obstáculos: son personas.',
      12, C.inkDim, { wrap: 700, mono: true });
  }

  // ---------- Fase B ----------
  renderStageB() {
    // Limpieza sin recrear el HUD (evita duplicarlo en cada ronda)
    this.children.list.slice().forEach(o => { if (!o.isHudElement) o.destroy(); });
    this.sectionTitle(70, 74, 'LOS CUATRO DUELOS', 'Tres rondas con cada uno. Después, decides.');

    const pending = state.campaignSuspects.filter(s => !state.flags.finaleDecisions[s.id]);
    this.panel(60, 124, 400, 420, 0x101116);
    txt(this, 84, 144, 'SOSPECHOSOS', 10, C.inkDim, { mono: true });

    pending.forEach((s, i) => {
      const y = 176 + i * 84;
      addPortrait(this, `f_${s.id}`, s, {});
      this.time.delayedCall(50, () => {
        if (this.textures.exists(`f_${s.id}`)) {
          this.add.image(120, y + 30, `f_${s.id}`).setDisplaySize(64, 64);
        }
      });
      txt(this, 166, y + 10, s.name, 15, C.ink);
      txt(this, 166, y + 32, s.title.toUpperCase(), 9, C.inkDim, { mono: true });
      button(this, 300, y + 36, 140, 34, 'Interrogar', () => this.startDuel(s), { size: 12 });
    });

    if (!pending.length) {
      txt(this, 84, 460, 'No queda nadie.', 14, C.inkDim);
    }

    // Panel de duelo activo
    this.panel(480, 124, 730, 420, 0x121317);
    this.duelPanel = this.add.container(0, 0);

    if (this.currentDuel) this.renderDuelPanel();
    else txt(this, 504, 144, 'Elige con quién quieres hablar primero.', 15, C.inkDim, { wrap: 680 });

    const cond = hiddenConditionsText();
    txt(this, 504, 500, cond, 11, '#6b675c', { wrap: 680, mono: true });
  }

  startDuel(suspect) {
    this.currentDuel = { suspect, round: 1, points: 0, log: [] };
    sfx.tension();
    this.renderStageB();
  }

  renderDuelPanel() {
    const { suspect, round, points } = this.currentDuel;
    txt(this, 504, 144, `${suspect.name} — Ronda ${round} de 3`, 16, C.gold);
    txt(this, 504, 172, `Puntos: ${points} / 6`, 12, C.inkDim, { mono: true });

    addPortrait(this, `duel_${suspect.id}`, suspect, { sweat: 0.3, jaw: 0.3 });
    this.time.delayedCall(40, () => {
      if (this.textures.exists(`duel_${suspect.id}`)) {
        this.add.image(1130, 240, `duel_${suspect.id}`).setDisplaySize(120, 120);
      }
    });

    const logText = this.currentDuel.log.join('\n\n');
    txt(this, 504, 204, logText || 'La sala huele a café frío y a papel mojado.', 14, C.ink, {
      wrap: 600, lineSpacing: 6,
    });

    if (round <= 3) {
      FINALE_TACTICS.forEach((t, i) => {
        const x = 504 + (i % 3) * 200;
        const y = 380 + Math.floor(i / 3) * 46;
        button(this, x + 96, y + 18, 188, 34, t.label, () => this.duelTactic(t.id), { size: 12 });
      });
    } else {
      // Acciones finales
      const acts = [
        { id: 'discard', label: 'DESCARTAR', color: 0x1b2430, hover: 0x27343f },
        { id: 'arrest', label: 'ARRESTAR', color: 0x24201a, hover: 0x352f24 },
        { id: 'eliminate', label: 'ELIMINAR', color: 0x2a1c1c, hover: 0x3d2727 },
      ];
      acts.forEach((a, i) => {
        button(this, 504 + i * 240 + 110, 420, 210, 46, a.label, () => this.confirmFinalAction(suspect, a.id), {
          size: 15, color: a.color, hover: a.hover,
        });
      });
      txt(this, 504, 470, 'Ninguna de estas opciones tiene vuelta atrás.', 12, C.red, { mono: true });
    }
  }

  duelTactic(tacticId) {
    const d = this.currentDuel;
    const res = duelRound(d.suspect, d.round, tacticId);
    d.points += res.points;
    d.log.push(res.text + (res.tells.length ? '\n' + res.tells.map(t => '· ' + t).join('\n') : ''));
    d.round++;
    if (res.points >= 2) sfx.success(); else sfx.tension();
    this.renderStageB();
  }

  confirmFinalAction(suspect, action) {
    const verb = action === 'eliminate' ? 'EJECUTAR' : action === 'arrest' ? 'DETENER' : 'DEJAR LIBRE';
    this.modal(`¿${verb} A ${suspect.name.toUpperCase()}?`, (ui) => {
      ui.text(ui.x + 36, ui.y + 74,
        action === 'eliminate'
          ? 'No hay orden judicial. No hay testigos. Solo tú, y la certeza de que estás en lo cierto.'
          : action === 'arrest'
            ? 'Elena firmará si se lo pides. Si te equivocas, ella también cargará con ello.'
            : 'Sale por la puerta. Si es él, no volverás a tenerlo tan cerca.',
        16, C.ink, { wrap: ui.w - 72, lineSpacing: 8 });
      ui.button(ui.x + 36, ui.y + 180, 200, 44, 'Confirmar', () => {
        ui.close();
        this.applyFinal(suspect, action);
      }, { size: 15, color: action === 'eliminate' ? 0x3d2727 : 0x24201a });
    }, { w: 700, h: 310 });
  }

  applyFinal(suspect, action) {
    const res = finalAction(suspect, action);
    if (action === 'eliminate') sfx.gunshot();
    shake(this, action === 'eliminate' ? 0.02 : 0.004, 300);

    if (res.ending) {
      this.showActionLog(res.log, () => {
        this.go('EndingScene', { ending: res.ending });
      });
      return;
    }

    // Continúa: menos sospechosos = más información perdida
    state.flags.pendingSpecterMsg = res.message;
    this.currentDuel = null;
    this.showActionLog(res.log, () => {
      this.afterSanityCheck();
      saveGame();
      const pending = state.campaignSuspects.filter(s => !state.flags.finaleDecisions[s.id]);
      if (!pending.length) {
        // Nunca encontró al Espectro
        const end = evaluateEnding();
        this.go('EndingScene', { ending: end });
      } else {
        this.renderStageB();
      }
    });
  }

  showActionLog(lines, done) {
    this.modal('CONSECUENCIAS', (ui) => {
      ui.text(ui.x + 36, ui.y + 74, lines.join('\n\n'), 16, C.ink, { wrap: ui.w - 72, lineSpacing: 8 });
      ui.button(ui.x + 36, ui.y + 190, 220, 44, 'Continuar', () => {
        ui.close();
        done();
      }, { size: 15 });
    }, { w: 780, h: 330, closeLabel: false });
  }
}

function hiddenConditionsText() {
  const c = [];
  if (!state.flags.innocentsExecuted) c.push('sin ejecuciones');
  if (state.sanity >= 70) c.push('cordura alta');
  if (state.elenaTrust >= 85) c.push('Elena en tu esquina');
  return c.length ? `Condiciones latentes: ${c.join(' · ')}` : '';
}

// ---------------------------------------------------------------------------
// ENDING
// ---------------------------------------------------------------------------

class EndingScene extends BaseScene {
  constructor() {
    super('EndingScene');
  }

  create(data) {
    super.create();
    state.phase = 'ending';
    state.finished = true;
    const ending = data.ending || evaluateEnding();
    state.flags.lastEnding = ending.id;
    clearSave();
    saveGame();

    const toneColor = ending.tone === 'gold' ? '#c9a227'
      : ending.tone === 'red' ? '#a83232'
        : ending.tone === 'violet' ? '#8b6fb0' : '#8a8578';

    // Fondo tintado según final
    const vign = this.add.rectangle(W / 2, H / 2, W, H, 0x000000, 0.4);
    this.cameras.main.flash(600, ending.tone === 'gold' ? 201 : 0, 162, 39, false);

    this.hud.container.setVisible(false);

    txt(this, 70, 90, 'EPÍLOGO', 11, '#6b675c', { mono: true });
    txt(this, 70, 110, ending.title.toUpperCase(), 40, toneColor);

    const body = txt(this, 70, 176, '', 19, C.ink, { wrap: 640, lineSpacing: 10 });
    typewriter(this, body, ending.text, 22);

    // Decisiones
    this.panel(70, 300, 640, 250, 0x101116);
    txt(this, 96, 320, 'DECISIONES CLAVE', 10, C.inkDim, { mono: true });
    const dec = [];
    dec.push(`El Espectro era: ${ending.spectrumName}`);
    ending.decisions.slice(0, 4).forEach(d => dec.push('· ' + d));
    dec.forEach((d, i) => txt(this, 96, 344 + i * 26, d, 12, C.ink, { wrap: 590, lineSpacing: 3 }));

    // Panel derecho: estadísticas y pistas trampa
    this.panel(740, 130, 470, 420, 0x14151a);
    txt(this, 764, 150, 'ESTADO FINAL', 10, C.inkDim, { mono: true });
    const st = ending.stats;
    const rows = [
      ['Confianza de Elena', st.trust],
      ['Obsesión', st.obsession],
      ['Cordura', st.sanity],
      ['Vidas salvadas', st.livesSaved],
      ['Muertes evitables', st.avoidableDeaths],
    ];
    rows.forEach(([label, val], i) => {
      txt(this, 764, 178 + i * 26, label, 13, C.inkDim);
      txt(this, 1184, 178 + i * 26, String(val), 13, C.ink, { ox: 1, mono: true });
    });

    txt(this, 764, 330, 'PISTAS QUE ERAN TRAMPA', 10, C.red, { mono: true });
    txt(this, 764, 352, ending.traps.length ? ending.traps.join(' · ') : 'Ninguna.', 12, '#b9b3a4', { wrap: 420 });

    txt(this, 764, 410, 'CADENA CORRECTA', 10, C.teal, { mono: true });
    txt(this, 764, 432, ending.truthChain.join('\n'), 11, '#a5a094', { wrap: 420, lineSpacing: 4 });

    // Botones
    button(this, W - 200, H - 62, 300, 44, 'Nueva partida', () => {
      unlockAudio();
      newGame();
      this.go('BriefingScene');
    }, { size: 15, color: 0x2a2417, hover: 0x3d3420 });

    button(this, W - 480, H - 62, 260, 44, 'Repetir esta semilla', () => {
      const s = state.seed;
      newGame(s);
      this.go('BriefingScene');
    }, { size: 14 });

    button(this, 70, H - 62, 220, 44, 'Menú principal', () => this.go('TitleScene'), {
      size: 14, color: 0x1b2430,
    });

    txt(this, 70, H - 88, `SEMILLA ${state.seed} (${state.lastSeedString})`, 10, '#4f5158', { mono: true });

    if (/[?&]debug=1/.test(location.search)) {
      console.log('FINAL:', ending.id, ending.title);
    }
  }
}

// ---------------------------------------------------------------------------
// Bootstrap de Phaser
// ---------------------------------------------------------------------------

const config = {
  type: Phaser.AUTO,
  width: W,
  height: H,
  parent: 'game-container',
  backgroundColor: '#0b0b0d',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  render: { antialias: true, roundPixels: false, preserveDrawingBuffer: true },
  scene: [
    TitleScene, BriefingScene, CrimeScene, InterrogationScene,
    VerdictScene, BetweenScene, FinaleScene, EndingScene,
  ],
};

const game = new Phaser.Game(config);
window.__game = game;
window.__state = state;
window.__debug = { newGame, resetCaseState, currentCase, currentSuspect, currentInter };
window.setTimeout(() => {
  const boot = document.getElementById('boot');
  if (boot) boot.classList.add('hidden');
}, 550);
