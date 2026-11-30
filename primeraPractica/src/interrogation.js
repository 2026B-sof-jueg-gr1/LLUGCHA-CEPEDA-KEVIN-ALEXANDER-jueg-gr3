/**
 * Motor del interrogatorio psicológico.
 * Barras ocultas por sospechoso: resistencia, estrés, confianza en Julián.
 * Tácticas mal elegidas cierran al sospechoso o le hacen pedir abogado.
 * Los sospechosos recuerdan cómo los trataste en casos anteriores.
 */

import { state } from './state.js';
import { TACTICS } from './data.js';
import { specterCounterTactic } from './specter.js';
import { rollCollapse, distortText } from './sanity.js';

/**
 * Crea el estado interno de un interrogatorio.
 */
export function createInterrogation(suspect, caseObj) {
  const baseResistance = suspect.profile.breakThreshold;
  return {
    suspectId: suspect.id,
    resistance: baseResistance,
    stress: 10,
    rapport: 20,
    closed: false,
    lawyer: false,
    broke: false,
    brokeTooHard: false,
    rounds: 0,
    maxRounds: 4,
    aggression: 0,
    baselineDone: false,
    baselineKind: null,
    tells: [],
    lastTell: null,
    log: [],
    revealed: [], // ids de pistas mostradas correctamente
    secretConfessed: false,
    blockedMemory: null,
  };
}

/**
 * Aplica una táctica.
 * Devuelve { ok, text, closed, broke, effects:{trust, sanity, obsession}, reveals }
 */
export function applyTactic(inter, suspect, tacticId, caseObj, evidenceHint = null) {
  const tactic = TACTICS.find(t => t.id === tacticId);
  if (!tactic || inter.closed) return { ok: false, text: 'No responde.' };
  if (inter.rounds >= inter.maxRounds) {
    inter.closed = true;
    return {
      ok: false,
      text: `${suspect.name} ya no responde. La puerta se abre detrás de ti: se acabó el tiempo.`,
      closed: true,
    };
  }

  inter.rounds++;

  // El Espectro solo aparece en el acto final; en los casos locales los
  // sospechosos son personas distintas.
  const isSpecter = suspect.id === state.espectroId;
  const counters = isSpecter && state.phase === 'finale' ? specterCounterTactic() : null;

  const good = suspect.profile.weaknesses.includes(tacticId) && tacticId !== counters;
  const bad = suspect.profile.resistances.includes(tacticId);

  // La humillación previa cambia el comportamiento.
  const humiliated = state.flags.humiliated[suspect.id];
  const humilMod = humiliated ? (suspect.personality === 'orgulloso' ? 1.25 : 0.85) : 1;

  let text = '';
  let trust = 0;
  let stressDelta = 0;
  let resistanceDelta = 0;
  let closed = false;
  let broke = false;
  let brokeTooHard = false;
  let aggression = 0;
  let tell = '';

  if (tacticId === 'confront') {
    const usable = evidenceHint && evidenceHint.revealed;
    if (!usable) {
      text = `${suspect.name} se cruza de brazos: «No veo ninguna prueba sobre esta mesa, señor Vance».`;
      resistanceDelta = +8;
      trust = -3;
      tell = 'No hay desviación: no tienes nada que sostenga la pregunta.';
    } else if (evidenceHint.falseClue) {
      text = `Le pones delante una prueba que no sostiene nada. ${suspect.name} sonríe despacio: «Eso no prueba nada. Y usted lo sabe».`;
      resistanceDelta = +14;
      trust = -8;
      aggression = 1;
      state.flags.falseCluesUsed++;
      tell = 'Su sonrisa no es de alivio. Es de superioridad.';
    } else if (evidenceHint.pointsTo && evidenceHint.pointsTo !== suspect.id) {
      text = `${suspect.name} mira la prueba, luego a ti. «Eso no tiene nada que ver conmigo. Búsquese a otro».`;
      resistanceDelta = +10;
      trust = -2;
      tell = 'La prueba no le pertenece. Su enfado parece genuino.';
    } else {
      stressDelta = +26 * humilMod;
      resistanceDelta = -12;
      text = `Le pones la evidencia delante. ${suspect.name} tarda en responder. Cuando lo hace, la voz ya no es la misma.`;
      inter.revealed.push(evidenceHint.uid);
      tell = suspect.role === 'culpable'
        ? `Desviación de línea base: ${suspect.tellLie}`
        : 'La mandíbula se tensa. Puede ser culpa, miedo o simple rabia.';
    }
  } else if (good) {
    stressDelta = +22 * humilMod;
    resistanceDelta = -18;
    trust = +2;
    text = tacticFlavor(suspect, tacticId, true);
    tell = suspect.role === 'culpable'
      ? `Desviación de línea base: ${suspect.tellLie}`
      : suspect.role === 'secreto'
        ? `Señal ambigua: ${suspect.tellLie} No sabes si oculta el crimen o algo peor.`
        : 'Su línea base se mantiene. La respiración se acelera, pero no rompe el patrón.';
  } else if (bad) {
    stressDelta = +4;
    resistanceDelta = +16;
    trust = -6;
    text = tacticFlavor(suspect, tacticId, false);
    tell = 'Se atrinchera. La línea base se rompe por tensión defensiva, no por culpa.';
    if (inter.stress > suspect.profile.stressThreshold && Math.random() < 0.55) {
      closed = true;
      text += ` ${suspect.name} se levanta. «Se acabó. Quiero un abogado».`;
    }
  } else {
    stressDelta = +10;
    resistanceDelta = -5;
    text = tacticFlavor(suspect, tacticId, null);
    tell = 'La respuesta es correcta, pero no sabes qué parte de ella es verdad.';
  }

  if (tacticId === 'provoke' || tacticId === 'hypnosis' || tacticId === 'bluff') aggression = 1;

  if (counters && tacticId === counters) {
    text += ' Algo en su mirada dice que ya te vio hacer esto antes. Lo usa contra ti.';
    stressDelta -= 10;
    resistanceDelta += 10;
  }

  if (tacticId === 'hypnosis') {
    state.flags.hypnotismUsed++;
    trust -= 4;
    if (good || !bad) {
      inter.blockedMemory = suspect.guilt
        ? 'Bajo hipnosis murmura: «La puerta lateral… no debí usar la llave».'
        : suspect.role === 'secreto'
          ? `Bajo hipnosis repite una frase: «${suspect.secretReason}».`
          : 'Bajo hipnosis repite una fecha que no coincide con la noche del crimen.';
      text += '\n\n' + inter.blockedMemory;
    } else {
      text += '\n\nNo entra. Abre los ojos antes de que termines de contar y te mira como a un aprendiz.';
    }
  }

  if (tacticId === 'bluff') {
    state.flags.liesUsed++;
    if (Math.random() < 0.3 + (bad ? 0.22 : 0) + (suspect.personality === 'calculador' ? 0.16 : 0)) {
      text += `\n\n${suspect.name} te mira fijamente: «Usted está mintiendo».`;
      trust -= 12;
      closed = true;
    }
  }

  // Actualización de barras ocultas.
  inter.stress = Math.max(0, Math.min(100, inter.stress + stressDelta));
  inter.resistance = Math.max(0, Math.min(100, inter.resistance + resistanceDelta));
  inter.rapport = Math.max(0, Math.min(100, inter.rapport + (good ? 6 : bad ? -8 : 0)));
  inter.aggression += aggression;

  // Una misma señal puede ser falsa. A cordura baja, el jugador ve tells
  // que no existen, pero no se marcan como tales en la interfaz.
  if (state.sanity < 50 && Math.random() < 0.28) {
    tell = 'Microexpresión fuera de línea base: desvía la mirada justo cuando dices su nombre.';
    inter.tells.push({ text: tell, fake: true });
  } else {
    inter.tells.push({ text: tell, fake: false });
  }
  inter.lastTell = tell;

  // Ruptura.
  if (inter.stress >= suspect.profile.breakThreshold && inter.resistance <= 20) {
    broke = true;
    brokeTooHard = inter.aggression >= 3 && inter.revealed.length === 0;
  }

  // Se acaba el tiempo de interrogatorio.
  if (!broke && inter.rounds >= inter.maxRounds) {
    closed = true;
    text += ` ${suspect.name} se levanta. «Ya no tengo nada más que decir».`;
  }

  inter.closed = closed || inter.closed;
  inter.broke = inter.broke || broke;
  inter.brokeTooHard = inter.brokeTooHard || brokeTooHard;

  // Historial para que El Espectro se adapte.
  if (!state.flags.interrogationHistory[suspect.id]) state.flags.interrogationHistory[suspect.id] = [];
  state.flags.interrogationHistory[suspect.id].push(tacticId);

  inter.log.push({ tacticId, text, tell });

  const collapse = rollCollapse();
  if (collapse) text += '\n\n' + distortText(collapse.text);

  return {
    ok: true,
    text,
    tell,
    closed,
    broke,
    brokeTooHard,
    effects: {
      trust,
      sanity: tacticId === 'hypnosis' ? -7 : 0,
      obsession: tacticId === 'bluff' ? +6 : 0,
    },
    aggression,
  };
}

function tacticFlavor(suspect, tacticId, good) {
  const n = suspect.name.split(' ')[0];
  const map = {
    empathy: good
      ? `Le ofreces comprensión. ${n} baja la guardia un instante y habla más de lo que quería.`
      : `Finges comprensión. ${n} lo nota y te devuelve una sonrisa que no llega a los ojos.`,
    provoke: good
      ? `Le clavas una palabra que no perdona. ${n} pierde el control y se delata.`
      : `Le provocas. ${n} respira hondo y se encierra aún más.`,
    bluff: good
      ? `Dejas caer una prueba que no existe. ${n} se apresura a corregirte y se contradice.`
      : `Faroleas. ${n} te deja hablar, como quien espera a que te equivoques.`,
    silence: good
      ? `No dices nada. El silencio se estira hasta que ${n} no puede soportarlo.`
      : `Callas. ${n} también calla, y el silencio se vuelve de él.`,
    hypnosis: good
      ? `Le cuentas hacia atrás. Los párpados de ${n} pesan. Algo se abre.`
      : `Intentas hipnotizar a ${n}. No te sigue. Te observa como a un aprendiz.`,
    confront: '',
  };
  return map[tacticId] || '';
}

/**
 * Confesión espontánea de un inocente con secreto.
 * Elimina una pista falsa (el engañoso) y cuesta un turno.
 */
export function confessSecret(inter, suspect, caseObj) {
  if (suspect.role !== 'secreto') return { ok: false };
  if (inter.closed || inter.rounds >= inter.maxRounds) {
    return { ok: false, text: 'Ya no hay tiempo para escuchar nada más.' };
  }
  inter.secretConfessed = true;
  inter.rounds++;
  const falseObj = caseObj.objects.find(o => o.misleading && !o.removed);
  if (falseObj) falseObj.removed = true;
  if (inter.rounds >= inter.maxRounds) inter.closed = true;
  return {
    ok: true,
    text: `${suspect.name} se quiebra y confiesa algo que no tiene que ver con el crimen: «${suspect.secretReason}». La pista que lo señalaba pierde peso.`,
    trust: -2,
    closed: inter.closed,
  };
}
