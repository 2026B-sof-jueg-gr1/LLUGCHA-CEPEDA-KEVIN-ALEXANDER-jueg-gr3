/**
 * El Espectro como personaje ACTIVO.
 * Observa, reacciona al estilo del jugador y manipula la realidad del juego:
 *  - envía mensajes entre casos según lo que hiciste
 *  - planta pistas falsas
 *  - obliga a un inocente a cargar un objeto que coincide con una pista
 *  - se adapta en el Acto Final usando tus mismas tácticas
 */

import { state } from './state.js';
import { SPECTRUM_MESSAGES, traitById } from './data.js';

let messageCounter = 0;

/**
 * Decide el tono del mensaje según lo sucedido hasta ahora.
 */
export function specterTone() {
  const f = state.flags;
  if (f.innocentTraumatized && Object.keys(f.innocentTraumatized).length > 0) return 'brutal';
  if (state.avoidableDeaths > 0) return 'death';
  if (state.livesSaved >= 2) return 'saved';
  if (state.espectroClues.length >= 3) return 'pressure';
  return 'idle';
}

/**
 * Devuelve el siguiente mensaje del Espectro.
 */
export function specterMessage(forceTone = null) {
  const tone = forceTone || specterTone();
  const pool = SPECTRUM_MESSAGES[tone] || SPECTRUM_MESSAGES.idle;
  const msg = pool[messageCounter % pool.length];
  messageCounter++;
  state.flags.espectroMessages.push({ tone, msg, at: state.currentCaseIndex });
  return msg;
}

/**
 * Planta una pista falsa: se añade al caso actual un objeto engañoso nuevo
 * marcado internamente como real:false. Nunca incrimina por lógica estricta
 * porque el jugador no puede clasificarla como "confirmada" sin cruzarla.
 */
export function plantFalseClue(caseObj) {
  if (!caseObj) return null;
  const suspects = caseObj.suspects.filter(s => s.id !== caseObj.guiltyId);
  const target = suspects[Math.floor(Math.random() * suspects.length)];
  const uid = `planted_${caseObj.index}_${caseObj.objects.length}`;
  const clue = {
    uid,
    id: 'planted',
    name: 'Tarjeta de visita',
    baseDesc: 'Cartulina negra con un número escrito a mano.',
    detail: `El número impreso corresponde al despacho de ${target.name}. Pero la tinta aún huele.`,
    relevant: false,
    noise: false,
    misleading: true,
    planted: true,
    real: false,
    suspectId: target.id,
    inspected: false,
    deep: false,
  };
  caseObj.objects.push(clue);
  return clue;
}

/**
 * Manipulación: El Espectro hace que un inocente lleve encima un objeto
 * que coincide con una pista verdadera. Se añade como "hallazgo" del interrogatorio.
 */
export function manipulateInnocent(caseObj) {
  const innocents = caseObj.suspects.filter(s => !s.guilt);
  if (!innocents.length) return null;
  const target = innocents[Math.floor(Math.random() * innocents.length)];
  const trait = (state.campaignTraits || []).find(t => t.trueFor.includes(state.espectroId));
  const label = trait ? traitById(trait.traitId).label : 'un detalle incongruente';

  target.manipulated = true;
  target.manipulatedDetail = `Lleva encima algo que coincide con una pista: ${label}.`;
  return { targetId: target.id, detail: target.manipulatedDetail };
}

/**
 * Registra una pista verdadera sobre El Espectro (solo las que se obtienen
 * rompiendo al culpable o con la hipnosis).
 */
export function addSpecterClue(traitId, reliability, source) {
  if (state.espectroClues.some(c => c.traitId === traitId)) return false;
  state.espectroClues.push({ traitId, reliability, source, caseIndex: state.currentCaseIndex });
  return true;
}

/**
 * El Espectro se adapta: en el duelo final devuelve la táctica que más usaste.
 */
export function specterCounterTactic() {
  const hist = state.flags.interrogationHistory;
  const counts = {};
  Object.values(hist).forEach(arr => arr.forEach(t => { counts[t] = (counts[t] || 0) + 1; }));
  let best = 'silence';
  let max = -1;
  for (const [t, n] of Object.entries(counts)) if (n > max) { max = n; best = t; }
  return best;
}

/**
 * Reinicia el contador de mensajes (nueva partida).
 */
export function resetSpecter() {
  messageCounter = 0;
}
