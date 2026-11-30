/**
 * Acto Final: La Cacería de los Cuatro.
 *
 *  Fase A  Tablero de Cierre  -> el jugador rellena la matriz a mano
 *  Fase B  Los Cuatro Duelos  -> 3 rondas + DESCARTAR / ARRESTAR / ELIMINAR
 *  Fase C  Enfrentamiento     -> 3 rondas contra el Espectro revelado
 *
 * También calcula el final (8 posibles) y el epílogo.
 */

import { state, adjustStats } from './state.js';
import { TACTICS, ENDINGS, traitById } from './data.js';
import { specterCounterTactic, specterMessage } from './specter.js';
import { applySanityEvent } from './sanity.js';

// ---------------------------------------------------------------------------
// Fase A — Tablero de Cierre
// ---------------------------------------------------------------------------

/**
 * Devuelve la matriz a rellenar. No se autocompleta nunca.
 * Con cordura baja, algunas casillas se pintan con datos falsos al mostrarlas.
 */
export function closingBoard() {
  const traits = state.campaignTraits || [];
  const suspects = state.campaignSuspects || [];
  const corruption = state.sanity < 30 ? 0.3 : 0;

  return {
    rows: suspects.map(s => ({ id: s.id, name: s.name, title: s.title })),
    cols: traits.map(t => ({
      traitId: t.traitId,
      label: traitById(t.traitId).label,
      reliability: state.espectroClues.find(c => c.traitId === t.traitId)?.reliability || null,
      known: state.espectroClues.some(c => c.traitId === t.traitId),
    })),
    corrupted: corruption > 0 ? generateCorruption(suspects, traits, corruption) : [],
    filled: state.flags.finaleMatrix || {},
  };
}

function generateCorruption(suspects, traits, rate) {
  const out = [];
  suspects.forEach(s => traits.forEach(t => {
    if (Math.random() < rate) out.push(`${s.id}:${t.traitId}`);
  }));
  return out;
}

export function setMatrixCell(suspectId, traitId, value) {
  if (!state.flags.finaleMatrix) state.flags.finaleMatrix = {};
  state.flags.finaleMatrix[`${suspectId}:${traitId}`] = value;
}

/**
 * Opinión de Elena: honesta con confianza >= 60, ausente o sesgada si es baja.
 */
export function elenaOpinion() {
  const t = state.elenaTrust;
  if (t >= 60) {
    return {
      honest: true,
      text: 'Elena se acerca al tablero y señala sin dudar: «Los rasgos coinciden en una sola persona. Lo veo. Confía en tu lectura».',
    };
  }
  if (t >= 35) {
    const s = state.campaignSuspects[Math.floor(Math.random() * 4)];
    return {
      honest: false,
      text: `Elena mira el tablero de reojo: «No sé. Yo pondría el foco en ${s.name}». (No parece segura.)`,
    };
  }
  return {
    honest: false,
    text: 'Elena no levanta la vista de su libreta. No va a ayudarte esta vez.',
  };
}

// ---------------------------------------------------------------------------
// Fase B — Duelos
// ---------------------------------------------------------------------------

export function duelRound(suspect, round, tacticId) {
  const isSpecter = suspect.id === state.espectroId;
  const counter = isSpecter ? specterCounterTactic() : null;
  const good = suspect.profile.weaknesses.includes(tacticId);
  const resisted = suspect.profile.resistances.includes(tacticId);

  let points = good ? 2 : resisted ? 0 : 1;
  if (counter && tacticId === counter) points = Math.max(0, points - 1);

  const tells = [];
  if (isSpecter) {
    if (points >= 1) tells.push('Microexpresión fuera de línea base: un parpadeo que dura demasiado.');
    if (round >= 2 && points >= 2) {
      tells.push('Sabe algo que solo el culpable sabría: menciona la puerta lateral sin que nadie la haya nombrado.');
    }
  } else {
    if (suspect.role === 'secreto' && points >= 2) {
      tells.push('Reacción desproporcionada ante una palabra concreta: el nombre de un hotel.');
    }
    if (round === 3) tells.push('Su coartada se mantiene sin fisuras. No hay contradicción.');
  }

  return { points, tells, text: duelFlavor(suspect, points) };
}

function duelFlavor(suspect, points) {
  const n = suspect.name.split(' ')[0];
  if (points >= 2) return `${n} pierde el hilo. Las palabras se le desordenan. Tú solo escuchas.`;
  if (points === 1) return `${n} responde con calma. Demasiada calma para una sala a treinta grados.`;
  return `${n} no se mueve. Se diría que esperaba exactamente esa pregunta.`;
}

/**
 * Acción final irreversible sobre un sospechoso.
 */
export function finalAction(suspect, action) {
  const isSpecter = suspect.id === state.espectroId;
  state.flags.finaleDecisions[suspect.id] = action;
  state.flags.finaleOrder.push({ id: suspect.id, action, wasSpecter: isSpecter });

  const log = [];

  if (action === 'discard') {
    if (isSpecter) {
      log.push('Le das la vuelta a la carpeta y lo dejas ir. Al salir, no se gira.');
      state.flags.specterEscaped = true;
    } else {
      log.push(`${suspect.name} sale de la sala. Alguien inocente respira hondo.`);
    }
  }

  if (action === 'arrest') {
    if (isSpecter) {
      state.flags.specterCaught = true;
      log.push('Las esposas hacen clic. Por un segundo, parece aliviado.');
    } else {
      log.push(`${suspect.name} es detenido. Sus manos tiemblan dentro de las esposas.`);
      state.flags.innocentTraumatized[suspect.id] = true;
      adjustStats({ trust: -18 });
      applySanityEvent('innocentArrested');
      state.avoidableDeaths++;
      applySanityEvent('witnessDied');
      log.push('A las tres de la mañana, un testigo aparece muerto. La puerta estaba abierta desde fuera.');
    }
  }

  if (action === 'eliminate') {
    if (isSpecter) {
      state.flags.specterKilled = true;
      log.push('El disparo suena más pequeño de lo que esperabas.');
    } else {
      state.flags.innocentsExecuted = (state.flags.innocentsExecuted || 0) + 1;
      adjustStats({ trust: -40 });
      applySanityEvent('innocentExecuted');
      log.push(`${suspect.name} cae hacia atrás. No había nada en la carpeta.`);
      log.push('Elena no dice nada. Recoge su abrigo y llama a Asuntos Internos.');
      state.flags.elenaLost = true;
    }
  }

  const remaining = state.campaignSuspects.filter(s => !state.flags.finaleDecisions[s.id]);

  if (isSpecter) return { log, ending: evaluateEnding() };
  if (remaining.length === 0) return { log, ending: evaluateEnding() };

  return { log, next: remaining, message: specterMessage() };
}

// ---------------------------------------------------------------------------
// Fase C — Enfrentamiento real
// ---------------------------------------------------------------------------

export function confrontationRound(round, tacticId, suspect) {
  const isSpecter = suspect.id === state.espectroId;
  const counter = specterCounterTactic();
  const good = suspect.profile.weaknesses.includes(tacticId);
  const setback = !good || tacticId === counter;

  if (setback) {
    const consequences = [
      { kind: 'wound', text: 'Un golpe seco. Sangre en tu camisa. -8 Cordura.', sanity: -8 },
      { kind: 'elena', text: 'Elena intenta intervenir y recibe un disparo. +1 Muerte Evitable.', deaths: 1, sanity: -10 },
      { kind: 'sanity', text: 'Su voz suena dentro de tu cabeza, no delante. -10 Cordura.', sanity: -10 },
    ];
    const c = consequences[round % consequences.length];
    if (c.deaths) state.avoidableDeaths++;
    adjustStats({ sanity: c.sanity || 0 });
    return { success: false, ...c };
  }

  return {
    success: true,
    text: isSpecter
      ? `Le devuelves su propio gesto. ${suspect.name} se queda sin repertorio por primera vez.`
      : 'La sala se queda en silencio.',
    reveals: isSpecter,
  };
}

// ---------------------------------------------------------------------------
// Cálculo de finales
// ---------------------------------------------------------------------------

export function evaluateEnding(forceId = null) {
  const f = state.flags;
  if (forceId) return buildEnding(forceId);

  // 7. Locura
  if (state.sanity <= 0) return buildEnding('madman');

  const executedInnocents = Object.entries(f.finaleDecisions || {})
    .filter(([id, action]) => action === 'eliminate' && id !== state.espectroId).length;

  // 5. Asesino de inocentes (incluye el contador de ejecuciones y las decisiones registradas)
  if (executedInnocents > 0 || (f.innocentsExecuted || 0) > 0) return buildEnding('killer');

  // 8. Final oculto
  const innocents = state.campaignSuspects.filter(s => s.id !== state.espectroId);
  const allHandled = innocents.every(s => {
    const a = f.finaleDecisions[s.id];
    return a === 'discard' || a === 'arrest';
  });
  if (allHandled && f.specterCaught && state.sanity >= 70 && state.elenaTrust >= 85
      && !f.innocentsExecuted) {
    return buildEnding('perfectLie');
  }

  // 2. Venganza / 4. Pírrica
  if (f.specterKilled) {
    if (state.obsession >= 70 && state.elenaTrust < 40) return buildEnding('revenge');
    return buildEnding('pyrrhic');
  }

  // 3. Justicia
  if (f.specterCaught) {
    if (state.elenaTrust >= 60 && state.obsession < 70 && state.livesSaved >= 2) {
      return buildEnding('justice');
    }
    return buildEnding('pyrrhic');
  }

  // 6. El Espectro libre
  if (f.specterEscaped) return buildEnding('free');

  // 1. Derrota
  return buildEnding('ambush');
}

export function buildEnding(id) {
  const base = ENDINGS[id] || ENDINGS.ambush;
  const f = state.flags;

  const decisions = state.campaignSuspects.map(s => {
    const a = f.finaleDecisions[s.id];
    const label = a === 'eliminate' ? 'ELIMINADO' : a === 'arrest' ? 'DETENIDO' : a === 'discard' ? 'DESCARTADO' : 'SIN DECISIÓN';
    return `${s.name} (${s.title}): ${label}${s.id === state.espectroId ? ' — ERA EL ESPECTRO' : ''}`;
  });

  const traps = (state.campaignTraits || []).filter(t => t.isTrap)
    .map(t => traitById(t.traitId).label);

  const truthChain = (state.cases || []).map(c => {
    const g = c.suspects.find(s => s.guilt);
    return `Caso ${c.index + 1} (${c.title}): culpable ${g ? g.name : '—'}. Prueba decisiva: ${g && g.contradiction ? g.contradiction.fact : '—'}`;
  });

  return {
    id: base.id,
    title: base.title,
    tone: base.tone,
    text: base.text,
    spectrumName: state.espectroName
      || (state.campaignSuspects.find(s => s.id === state.espectroId)?.name ?? 'Desconocido'),
    decisions,
    traps,
    truthChain,
    stats: {
      trust: state.elenaTrust,
      obsession: state.obsession,
      sanity: state.sanity,
      livesSaved: state.livesSaved,
      avoidableDeaths: state.avoidableDeaths,
      verdicts: f.caseVerdicts.slice(),
    },
  };
}

export function hiddenEndingConditions() {
  return {
    noExecutions: !state.flags.innocentsExecuted,
    sanityHigh: state.sanity >= 70,
    trustMax: state.elenaTrust >= 85,
  };
}

export const FINALE_TACTICS = TACTICS.filter(t => t.id !== 'hypnosis');
