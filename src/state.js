/**
 * Estado global único del juego.
 * Persistencia en localStorage con clave 'espectro_save'.
 */

const SAVE_KEY = 'espectro_save';

export const state = {
  seed: 0,
  rng: null,
  debug: false,
  started: false,
  finished: false,

  // Variables visibles
  elenaTrust: 50,
  obsession: 20,
  sanity: 100,
  livesSaved: 0,
  avoidableDeaths: 0,

  // Campaña
  campaignSuspects: [], // 4 recurrentes, uno es El Espectro
  espectroId: '',
  cases: [],
  currentCaseIndex: 0,

  // Fase actual: 'menu', 'briefing', 'crime', 'interrogation', 'verdict', 'between', 'finale', 'ending'
  phase: 'menu',

  // Acciones restantes en la fase de escena del crimen
  actionsLeft: 0,

  // Pistas del Espectro acumuladas: { trait, reliability, source }
  espectroClues: [],

  // Pistas de escena e interrogatorio: { id, kind, caseIndex, label, text, truth, ... }
  clues: [],

  // Tablero de deducción del jugador: trait -> 'confirmed' | 'suspicious' | 'discarded'
  deductionBoard: {},

  // Flags ocultos
  flags: {
    witnessAlive: [true, true, true],
    innocentTraumatized: {}, // idSuspect -> true
    confessionVoided: false,
    humiliated: {}, // idSuspect -> true
    falseCluesUsed: 0,
    hypnotismUsed: 0,
    liesUsed: 0,
    caseVerdicts: [], // 'correct', 'wrong', 'voided', 'unresolved'
    caseBroken: [], // sospechoso roto confesó
    interrogationHistory: {}, // idSuspect -> tactic usada
    espectroMessages: [],
    finaleOrder: [],
    finaleDecisions: {}, // idSuspect -> 'discard' | 'arrest' | 'eliminate'
    observed: {}, // idSuspect -> true si ya viste su línea base
    nextCasePenalty: 0,
    pendingSpecterMsg: null,
    betweenChoiceDone: false,
    manipulationResolved: false,
    plantedFalseClue: null,
  },

  // Estado del caso actual
  caseState: {
    inspectedObjects: [],
    deepAnalyzed: [],
    interrogationsDone: [],
    suspectClosed: {}, // idSuspect -> true si se cerró
    currentSuspect: null,
    pendingConsequence: null,
    labUsed: false,
    inters: {},
    inter: null,
    verified: {},
  },

  // Para reproducir una semilla
  lastSeedString: '',
};

export function resetState() {
  state.started = false;
  state.finished = false;
  state.elenaTrust = 50;
  state.obsession = 20;
  state.sanity = 100;
  state.livesSaved = 0;
  state.avoidableDeaths = 0;
  state.cases = [];
  state.currentCaseIndex = 0;
  state.phase = 'menu';
  state.actionsLeft = 0;
  state.espectroClues = [];
  state.clues = [];
  state.deductionBoard = {};
  state.flags = {
    witnessAlive: [true, true, true],
    innocentTraumatized: {},
    confessionVoided: false,
    humiliated: {},
    falseCluesUsed: 0,
    hypnotismUsed: 0,
    liesUsed: 0,
    caseVerdicts: [],
    caseBroken: [],
    interrogationHistory: {},
    espectroMessages: [],
    finaleOrder: [],
    finaleDecisions: {},
    observed: {},
    nextCasePenalty: 0,
    pendingSpecterMsg: null,
    betweenChoiceDone: false,
    manipulationResolved: false,
    plantedFalseClue: null,
  };
  state.caseState = {
    inspectedObjects: [],
    deepAnalyzed: [],
    interrogationsDone: [],
    suspectClosed: {},
    currentSuspect: null,
    pendingConsequence: null,
    labUsed: false,
    inters: {},
    inter: null,
    verified: {},
  };
}

export function saveGame() {
  const payload = {
    seed: state.seed,
    debug: state.debug,
    started: state.started,
    finished: state.finished,
    elenaTrust: state.elenaTrust,
    obsession: state.obsession,
    sanity: state.sanity,
    livesSaved: state.livesSaved,
    avoidableDeaths: state.avoidableDeaths,
    campaignSuspects: state.campaignSuspects,
    espectroId: state.espectroId,
    cases: state.cases,
    currentCaseIndex: state.currentCaseIndex,
    phase: state.phase,
    actionsLeft: state.actionsLeft,
    espectroClues: state.espectroClues,
    clues: state.clues,
    deductionBoard: state.deductionBoard,
    flags: state.flags,
    caseState: state.caseState,
    lastSeedString: state.lastSeedString,
  };
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
  } catch (e) {
    console.warn('No se pudo guardar en localStorage', e);
  }
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    Object.assign(state, data);
    state.clues = Array.isArray(data.clues) ? data.clues : [];
    state.flags = {
      witnessAlive: [true, true, true],
      innocentTraumatized: {}, confessionVoided: false, humiliated: {},
      falseCluesUsed: 0, hypnotismUsed: 0, liesUsed: 0,
      caseVerdicts: [], caseBroken: [], interrogationHistory: {},
      espectroMessages: [], finaleOrder: [], finaleDecisions: {},
      observed: {}, nextCasePenalty: 0, pendingSpecterMsg: null,
      betweenChoiceDone: false, manipulationResolved: false, plantedFalseClue: null,
      ...(data.flags || {}),
    };
    state.caseState = {
      inspectedObjects: [], deepAnalyzed: [], interrogationsDone: [],
      suspectClosed: {}, currentSuspect: null, pendingConsequence: null,
      labUsed: false, inters: {}, inter: null, verified: {},
      ...(data.caseState || {}),
    };
    return true;
  } catch (e) {
    console.warn('No se pudo cargar de localStorage', e);
    return false;
  }
}

export function clearSave() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch (e) {}
}

/**
 * Ajusta variables de estado con límites y persistencia automática.
 */
export function adjustStats({ trust = 0, obsession = 0, sanity = 0, lives = 0, deaths = 0 }) {
  state.elenaTrust = clamp(state.elenaTrust + trust, 0, 100);
  state.obsession = clamp(state.obsession + obsession, 0, 100);
  state.sanity = clamp(state.sanity + sanity, 0, 100);
  state.livesSaved += lives;
  state.avoidableDeaths += deaths;
  saveGame();
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
