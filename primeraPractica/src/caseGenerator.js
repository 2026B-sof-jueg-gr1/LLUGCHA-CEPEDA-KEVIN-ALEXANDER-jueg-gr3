/**
 * Generador de casos + verificador de solvabilidad.
 *
 * Reglas críticas:
 *  - 3 casos, cada uno con 3 sospechosos locales (culpable / inocente con secreto / inocente limpio).
 *  - La coartada del culpable tiene EXACTAMENTE una contradicción verificable.
 *  - Ningún inocente es incriminable por lógica estricta.
 *  - En la campaña, con todas las pistas verdaderas, solo UN sospechoso es compatible.
 *  - Si algo falla, se regenera con otra sub-semilla (máx. 50 intentos) y queda registro.
 */

import { createRng } from './rng.js';
import {
  RECURRENT_SUSPECTS, TRAITS, OBJECT_POOL, VICTIM_NAMES,
  WITNESS_NAMES, CRIME_SCENES,
} from './data.js';

const CASE_TITLES = ['La Sonrisa del Cadáver', 'Noche Sin Testigos', 'El Último Recuerdo'];
const ALL_TRAIT_IDS = TRAITS.map(t => t.id);

// ---------------------------------------------------------------------------
// Campaña: quién es El Espectro y qué rasgos son suyos
// ---------------------------------------------------------------------------

/**
 * Genera la identidad oculta de El Espectro y la matriz de rasgos de los 4.
 * Reglas:
 *  - Cada pista es verdadera para El Espectro.
 *  - Se comparte con 1 o 2 inocentes (nunca con los 3): ninguna pista aislada identifica.
 *  - Algunas pistas son trampas que EL ESPECTRO PLANTÓ para incriminar a otro (frames).
 *  - Cada inocente debe compartir al menos 1 rasgo verdadero con el Espectro.
 *  - El conjunto de 3+ rasgos verdaderos identifica únicamente al Espectro.
 */
export function generateCampaign(seed, attempt = 0) {
  // Cada intento desplaza la semilla: permite regenerar también la matriz de rasgos
  const rng = createRng((seed ^ (attempt * 0x85ebca6b)) >>> 0);
  const espectro = rng.pick(RECURRENT_SUSPECTS);
  const innocents = RECURRENT_SUSPECTS.filter(s => s.id !== espectro.id);

  // 6 pistas: suficientes para que 3+ formen un perfil único sin ser trivial
  const traitIds = rng.shuffle(ALL_TRAIT_IDS).slice(0, 6);

  const traits = traitIds.map((traitId, idx) => {
    // Trampa: el Espectro coloca esta pista en un inocente para que parezca culpable
    const isTrap = idx >= 4; // 2 de las 6 son trampas
    const holderCount = idx < 4 ? rng.int(1, 2) : rng.int(0, 1);
    const holders = rng.shuffle(innocents).slice(0, holderCount).map(s => s.id);

    return {
      traitId,
      trueFor: [espectro.id], // siempre verdadero para el Espectro
      heldBy: holders,        // inocentes que también lo cumplen (compartida)
      isTrap,
      plantedOn: isTrap && holders.length ? holders[0] : null,
      // Fiabilidad de la pista según cómo la obtengas (se fija al obtenerla)
      reliability: rng.pick(['alta', 'media', 'baja']),
    };
  });

  // Garantía: cada inocente comparte al menos un rasgo con el Espectro
  const covered = new Set();
  traits.filter(t => !t.isTrap).forEach(t => t.heldBy.forEach(id => covered.add(id)));
  const uncovered = innocents.filter(s => !covered.has(s.id));
  if (uncovered.length) {
    const freeTraits = traits.filter(t => !t.isTrap && t.heldBy.length < 2);
    for (const s of uncovered) {
      if (freeTraits.length) freeTraits.shift().heldBy.push(s.id);
    }
  }

  const suspects = RECURRENT_SUSPECTS.map(s => ({
    ...s,
    profile: buildProfile(rng, s),
    traits: traits
      .filter(t => t.trueFor.includes(s.id) || t.heldBy.includes(s.id))
      .map(t => t.traitId),
  }));

  return {
    seed,
    espectroId: espectro.id,
    espectroName: `${espectro.title} ${espectro.name}`,
    suspects,
    traits,
  };
}

/**
 * Perfil psicológico oculto: rasgo dominante, umbrales y debilidades.
 */
function buildProfile(rng, suspect) {
  return {
    dominant: suspect.personality,
    baseline: suspect.baseline,
    breakThreshold: rng.int(65, 90),
    stressThreshold: rng.int(50, 80),
    // Una de las dos debilidades declaradas es real, la otra es una máscara
    weaknesses: rng.shuffle(suspect.weakVs),
    resistances: rng.shuffle(suspect.resistVs),
  };
}

// ---------------------------------------------------------------------------
// Casos
// ---------------------------------------------------------------------------

/**
 * Genera los 3 casos con verificación de solvabilidad y regeneración.
 * Devuelve { cases, attempts, log }.
 */
export function generateCases(campaign) {
  const maxAttempts = 50;
  const log = [];
  let last = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    // Sub-semilla para los casos (independiente de la matriz de rasgos, que se
    // regenera más arriba en generateCampaign cuando la campaña se reconstruye)
    const subSeed = (campaign.seed ^ (attempt * 0x9e3779b1)) >>> 0;
    const rng = createRng(subSeed);

    const cases = [];
    for (let i = 0; i < 3; i++) cases.push(buildCase(campaign, rng, i));

    const caseReport = cases.map((c, i) => verifyCase(c, i));
    const campaignReport = verifyCampaign(cases, campaign);

    const ok = caseReport.every(r => r.ok) && campaignReport.ok;
    log.push({
      attempt,
      subSeed,
      ok,
      caseIssues: caseReport.filter(r => !r.ok).map(r => ({ case: r.index, issues: r.issues })),
      campaignIssue: campaignReport.ok ? null : campaignReport.issue,
    });

    last = { cases, attempts: attempt, log };
    if (ok) return { cases, attempts: attempt, log, campaignOk: true };
  }

  // El generador de campaña (generateSolvableWorld) reintenta con otra identidad
  // de Espectro; aquí solo devolvemos el último resultado marcado como degradado.
  return { ...last, degraded: true, campaignOk: false, log };
}

/**
 * Orquestador de alto nivel: genera campaña + casos, regenerando la campaña
 * completa (identidad de El Espectro y rasgos) si la verificación falla.
 * Máximo 50 intentos combinados.
 */
export function generateSolvableWorld(seed) {
  let lastResult = null;
  for (let attempt = 0; attempt < 50; attempt++) {
    const campaign = generateCampaign(seed, attempt);
    const result = generateCases(campaign);
    lastResult = { campaign, ...result };
    if (result.campaignOk) return lastResult;
    console.warn(`Intento ${attempt + 1}: campaña no verificable, regenerando identidad.`);
  }
  console.error('No se logró una campaña verificable en 50 intentos; entregando el último resultado.');
  return { ...lastResult, degraded: true };
}

function buildCase(campaign, rng, index) {
  const local = rng.shuffle(campaign.suspects).slice(0, 3);
  const roleIds = rng.shuffle(['culpable', 'secreto', 'limpio']);

  const suspects = local.map((s, i) => ({
    id: s.id,
    name: s.name,
    title: s.title,
    color: s.color,
    hair: s.hair,
    skin: s.skin,
    personality: s.personality,
    baseline: s.baseline,
    baselineKey: s.baselineKey,
    profile: s.profile,
    secret: s.secret,
    tellTruth: s.tellTruth,
    tellLie: s.tellLie,
    campaignTraits: s.traits,
    role: roleIds[i], // interno
    guilt: roleIds[i] === 'culpable',
  }));

  const victim = rng.pick(VICTIM_NAMES);
  const witness = rng.pick(WITNESS_NAMES);
  const scene = CRIME_SCENES[index % CRIME_SCENES.length];
  const timeOfDeath = `${rng.int(21, 23)}:${String(rng.int(10, 59)).padStart(2, '0')}`;

  // Objetos: 6-8 totales, 3-4 relevantes, 2 ruido, 1 engañoso
  const objects = buildObjects(rng, suspects, index);

  // Coartadas: el culpable tiene UNA contradicción verificable
  const guilty = suspects.find(s => s.guilt);
  const alibiPlace = rng.pick(['el club de oficiales', 'la cafetería El Faro', 'la sala de vistas 3', 'el gimnasio municipal', 'la biblioteca vieja']);
  const alibiTime = `${rng.int(20, 22)}:${String(rng.int(10, 59)).padStart(2, '0')}`;

  guilty.alibi = `Estaba en ${alibiPlace} hasta las ${alibiTime}, con un compañero que puede confirmarlo.`;
  guilty.contradiction = {
    objectId: objects.find(o => o.relevant && !o.misleading)?.uid,
    fact: `El registro de ${alibiPlace} no muestra su entrada esa noche.`,
  };
  guilty.liar = true;

  const secretOne = suspects.find(s => s.role === 'secreto');
  if (secretOne) {
    secretOne.alibi = `Dice que estaba en casa, solo. No recuerda la hora exacta.`;
    secretOne.liar = true; // miente por su secreto: red herring
    secretOne.secretReason = 'Oculta una infidelidad; no tiene nada que ver con el crimen.';
  }
  const cleanOne = suspects.find(s => s.role === 'limpio');
  if (cleanOne) {
    cleanOne.alibi = `Estaba cenando con un vecino hasta las ${rng.int(21, 23)}:${String(rng.int(10, 59)).padStart(2, '0')}. El vecino lo confirma.`;
    cleanOne.liar = false;
  }

  // Microexpresiones: desviaciones de línea base del culpable vs. tells de los secretos
  const tells = {};
  for (const s of suspects) {
    if (s.guilt) tells[s.id] = rng.pick(['sudor en la sien', 'temblor de mandíbula', 'desvío de mirada culpable']);
    else if (s.role === 'secreto') tells[s.id] = rng.pick(['manos que se cierran', 'voz que se quiebra']);
    else tells[s.id] = 'ninguna desviación clara';
  }

  // Pista del Espectro que puede caer si se rompe al culpable
  const droppedTrait = rng.pick(campaign.traits);

  return {
    index,
    title: CASE_TITLES[index],
    place: scene.place,
    detail: scene.detail,
    victim,
    witness,
    timeOfDeath,
    suspects,
    guiltyId: guilty.id,
    objects,
    tells,
    droppedTrait: droppedTrait.traitId,
    solved: false,
    verdict: null,
  };
}

function buildObjects(rng, suspects, caseIndex) {
  const guilty = suspects.find(s => s.guilt);
  const secretS = suspects.find(s => s.role === 'secreto');
  const pool = rng.shuffle(OBJECT_POOL);

  // Selección: 4 relevantes + 2 ruido + 1 engañoso (7 objetos)
  const relevant = pool.slice(0, 4);
  const noise = pool.slice(4, 6);
  const deceptive = pool[6];
  const chosen = [...relevant, ...noise, deceptive];

  const positions = [
    { x: 0.18, y: 0.36 }, { x: 0.39, y: 0.61 }, { x: 0.56, y: 0.28 },
    { x: 0.72, y: 0.55 }, { x: 0.84, y: 0.32 }, { x: 0.47, y: 0.79 },
    { x: 0.25, y: 0.20 },
  ];

  return rng.shuffle(chosen).map((o, i) => {
    const isGuiltyRel = relevant.includes(o);
    const isDeceptive = o === deceptive;
    let text;
    let suspectId = null;
    let real = true;

    if (isGuiltyRel) {
      suspectId = guilty.id;
      text = clueText(o.id, guilty);
    } else if (isDeceptive) {
      // El engañoso incrimina al inocente con secreto: parece una prueba
      suspectId = secretS ? secretS.id : guilty.id;
      text = `Parece relacionar a ${secretS ? secretS.name : guilty.name} con la escena. Demasiado limpio para ser casual.`;
      real = false;
    } else {
      text = noiseText(o.id);
    }

    return {
      uid: `c${caseIndex}_o${i}`,
      id: o.id,
      name: o.name,
      baseDesc: o.desc,
      detail: text,
      pos: positions[i % positions.length],
      relevant: isGuiltyRel,
      noise: !isGuiltyRel && !isDeceptive,
      misleading: isDeceptive,
      suspectId,
      real, // false = engañoso / alucinación, nunca incrimina por lógica estricta
      inspected: false,
      deep: false,
    };
  });
}

function clueText(id, guilty) {
  const short = guilty.name.split(' ')[0];
  const map = {
    carta: `Letra apresurada: "Nos vemos a la hora de siempre". La firma empieza por ${short[0]}.`,
    cenicero: `Ceniza con boquilla dorada. ${short} fuma esa marca, y solo esa.`,
    huella: `Una huella de zapato talla 43 bajo la ventana. ${short} calza 43.`,
    reloj: `El reloj se detuvo. No a la hora de la muerte, sino veinte minutos antes: alguien manipuló la escena.`,
    foto: `Dos personas discutiendo junto a una puerta. Una tiene la altura de ${short}.`,
    llave: `Abre la puerta lateral del edificio. Solo un juego de esas llaves salió del registro.`,
    telefono: `Última llamada saliente: 12 segundos, a un número de la fiscalía.`,
    flor: `Un lirio seco en el jarrón. Nadie lo ha movido en semanas.`,
    guante: `Un guante de cuero negro, talla grande, doblado con cuidado.`,
    botella: `Vidrio caro. El fondo tiene un sedimento rojizo, no vino.`,
    periodico: `La edición de ayer. Alguien subrayó una esquela con tinta negra.`,
    mancha: `Pisadas de barro que entran y salen. Ninguna se detiene junto al cuerpo.`,
  };
  return map[id] || 'No logras identificar el detalle.';
}

function noiseText(id) {
  const map = {
    botella: 'Una botella vacía. Nada que ver con la hora de la muerte.',
    periodico: 'El periódico de ayer. Nadie lo leyó después de llegar.',
    mancha: 'Una mancha de barro vieja, de pisadas que no van a ninguna parte.',
    flor: 'Un florero con un lirio seco. Triste, pero irrelevante.',
  };
  return map[id] || 'No parece tener relación con el crimen.';
}

// ---------------------------------------------------------------------------
// Verificación
// ---------------------------------------------------------------------------

/**
 * Verifica un caso individual.
 * ok si:
 *  - existe cadena lógica (objeto relevante + contradicción) que señala SOLO al culpable
 *  - ningún inocente tiene objeto relevante real que lo incrimine
 *  - el culpable tiene exactamente una contradicción
 */
export function verifyCase(c, index) {
  const issues = [];
  const guilty = c.suspects.find(s => s.guilt);
  const innocents = c.suspects.filter(s => !s.guilt);

  if (!guilty) issues.push('No hay culpable asignado.');
  if (c.suspects.filter(s => s.guilt).length !== 1) issues.push('Debe haber exactamente un culpable.');

  const realCluesOnGuilty = c.objects.filter(o => o.relevant && o.real && o.suspectId === guilty.id);
  if (realCluesOnGuilty.length < 2) issues.push('Cadena lógica insuficiente: menos de 2 pistas reales sobre el culpable.');

  if (!guilty.contradiction || !guilty.contradiction.fact) issues.push('El culpable no tiene contradicción verificable.');

  const contradictions = c.objects.filter(o => o.real && o.relevant && o.suspectId !== guilty.id && o.suspectId);
  if (contradictions.length > 0) issues.push('Alguna pista real incrimina a un inocente.');

  for (const inocente of innocents) {
    const incriminating = c.objects.filter(o => o.real && o.relevant && o.suspectId === inocente.id);
    if (incriminating.length > 0) issues.push(`${inocente.name} es incriminable por lógica estricta.`);
  }

  // El engañoso no debe ser "real", para que la lógica estricta no cierre sobre un inocente
  if (c.objects.some(o => o.misleading && o.real)) issues.push('Un objeto engañoso está marcado como real.');

  return { ok: issues.length === 0, index, issues };
}

/**
 * Verifica la campaña completa: con TODAS las pistas verdaderas,
 * solo un sospechoso (El Espectro) es compatible.
 */
export function verifyCampaign(cases, campaign) {
  // Reunimos los rasgos verdaderos revelados por las pistas reales (solo caso resuelto bien)
  const trueTraits = new Set();

  for (const c of cases) {
    const guilty = c.suspects.find(s => s.guilt);
    // Los rasgos del culpable local que coinciden con los del Espectro son pistas verdaderas
    for (const t of guilty.campaignTraits) {
      const holder = campaign.traits.find(ct => ct.traitId === t);
      if (holder && holder.trueFor.includes(campaign.espectroId)) trueTraits.add(t);
    }
  }

  // Con 3+ rasgos, solo El Espectro debe cumplirlos todos
  const candidates = campaign.suspects.filter(s =>
    [...trueTraits].every(t => s.traits.includes(t))
  );

  if (trueTraits.size < 3) {
    return { ok: false, issue: `Solo ${trueTraits.size} pistas verdaderas encadenables (se requieren 3+).` };
  }
  if (candidates.length !== 1 || candidates[0].id !== campaign.espectroId) {
    return { ok: false, issue: `Compatibles: ${candidates.map(c => c.name).join(', ') || 'ninguno'} (debe ser solo El Espectro).` };
  }
  return { ok: true, traitCount: trueTraits.size };
}

/**
 * Modo debug: imprime la solución completa.
 */
export function debugDump(campaign, casesResult) {
  console.group('%c=== EL ESPECTRO · DEBUG ===', 'color:#c9a227;font-weight:bold');
  console.log('Semilla:', campaign.seed);
  console.log('El Espectro es:', campaign.espectroName, `(${campaign.espectroId})`);
  console.log('Rasgos del Espectro:', campaign.traits.map(t =>
    `${TRAITS.find(x => x.id === t.traitId).label}${t.isTrap ? ' [TRAMPA]' : ''}`));
  casesResult.cases.forEach(c => {
    console.group(`Caso ${c.index + 1}: ${c.title}`);
    console.log('Culpable:', c.suspects.find(s => s.guilt).name);
    console.log('Cadena de deducción:', c.objects.filter(o => o.relevant && o.real)
      .map(o => `${o.name} → ${c.suspects.find(s => s.id === o.suspectId)?.name}`));
    console.log('Contradicción:', c.suspects.find(s => s.guilt).contradiction.fact);
    console.log('Pista que suelta al romperse:', c.droppedTrait);
    console.groupEnd();
  });
  console.log('Intentos de generación:', casesResult.attempts);
  console.groupEnd();
}
