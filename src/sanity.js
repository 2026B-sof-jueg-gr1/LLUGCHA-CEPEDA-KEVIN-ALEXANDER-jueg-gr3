/**
 * Cordura y Obsesión.
 * La cordura modula la distorsión visual y lógica del juego:
 *   <70 texto tembloroso, palabras duplicadas, susurros
 *   <50 alucinaciones (pistas falsas, microexpresiones inventadas)
 *   <30 paranoia (interfaz corrupta, Elena hostil)
 *   <15 colapso (decisión automática)
 *   =0  final de locura
 */

import { state, adjustStats } from './state.js';

export const SANITY_EVENTS = {
  caseFailed:       { sanity: -15, obsession: +10 },
  caseUnresolved:   { sanity: -8,  obsession: +6 },
  hypnosis:         { sanity: -7,  obsession: +5 },
  lie:              { sanity: -4,  obsession: +6 },
  lieCaught:        { sanity: -3,  obsession: +8, trust: -12 },
  noSleep:          { sanity: -10, obsession: +5 },
  witnessDied:      { sanity: -12, obsession: +8, deaths: 1 },
  spectrumMessage:  { sanity: -6,  obsession: +5 },
  innocentExecuted: { sanity: -30, obsession: +20 },
  innocentArrested: { sanity: -6,  obsession: +4 },
  brokenCorrectly:  { sanity: +6,  obsession: -4, trust: +8 },
  correctVerdict:   { sanity: +5,  obsession: -3, trust: +5 },
  rest:             { sanity: +12, obsession: -4 },
  elenaHelp:        { sanity: +4,  obsession: -2, trust: -5 },
  confession:       { sanity: +3 },
};

export function applySanityEvent(kind) {
  const e = SANITY_EVENTS[kind];
  if (!e) return;
  adjustStats(e);
}

export function effects() {
  const s = state.sanity;
  return {
    tremor: s < 70,
    whispers: s < 70,
    hallucination: s < 50,
    paranoia: s < 30,
    collapseRisk: s < 15,
    insane: s <= 0,
  };
}

/**
 * Probabilidad de que una pista "encontrada" sea una alucinación.
 * Las alucinaciones se marcan internamente como real:false.
 */
export function hallucinationChance() {
  if (state.sanity >= 50) return 0;
  return Math.min(0.45, (50 - state.sanity) / 110);
}

/**
 * Devuelve un texto distorsionado según cordura (temblor + palabras repetidas).
 */
export function distortText(text) {
  if (state.sanity >= 70) return text;
  const words = text.split(' ');
  const out = [];
  for (let i = 0; i < words.length; i++) {
    out.push(words[i]);
    if (state.sanity < 50 && i > 2 && Math.random() < 0.035 && words[i].length > 4) {
      out.push(words[i]);
    }
    if (state.sanity < 30 && Math.random() < 0.02) out.push('…');
  }
  return out.join(' ');
}

/**
 * El colapso: con cordura < 15 hay riesgo de que Julián actúe solo.
 */
export function rollCollapse() {
  if (state.sanity >= 15) return null;
  if (Math.random() > (15 - state.sanity) / 20) return null;
  return {
    text: 'No recuerdas haber decidido esto.',
    trust: -5,
    sanity: -4,
  };
}

export function isInsane() {
  return state.sanity <= 0;
}

/**
 * Texto de susurro aleatorio para el audio/vibración ambiental.
 */
export function whisperLine() {
  const lines = [
    'no mires atrás',
    'lo sabías',
    'firma el informe',
    'te está mirando',
    'otra vez',
  ];
  return lines[Math.floor(Math.random() * lines.length)];
}
