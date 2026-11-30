/**
 * Datos estáticos del juego: personajes, rasgos, tácticas, textos.
 * Todo el contenido narrativo vive aquí para que los generadores
 * y la UI sean deterministas y fáciles de auditar.
 */

// ---------- Los cuatro sospechosos recurrentes ----------
export const RECURRENT_SUSPECTS = [
  {
    id: 'leon',
    name: 'Arturo León',
    title: 'Fiscal Director',
    color: 0x8b2f2f,
    hair: 0x2b2b2b,
    skin: 0xd9b38c,
    personality: 'orgulloso',
    baseline: 'Erguido, barbilla alta, parpadeo lento.',
    baselineKey: 'chin-up',
    weakVs: ['provoke', 'silence'],
    resistVs: ['empathy', 'bluff'],
    secret: 'Aceptó un soborno para archivar un expediente de su hijo. No es un asesino, pero su carrera depende de ese silencio.',
    tellTruth: 'Al hablar de su hijo, parpadea más lento.',
    tellLie: 'Se toca el anillo cuando miente.',
  },
  {
    id: 'cruz',
    name: 'Valeria Cruz',
    title: 'Médica Forense',
    color: 0x2f6f6a,
    hair: 0x1a1a1a,
    skin: 0xe0bf9b,
    personality: 'calculador',
    baseline: 'Manos quietas, mirada fija, voz medida.',
    baselineKey: 'steady-hands',
    weakVs: ['silence', 'confront'],
    resistVs: ['provoke', 'hypnosis'],
    secret: 'Falsificó la hora de una autopsia anterior para cubrir a un compañero. Si se sabe, pierde la licencia.',
    tellTruth: 'Detalla los minutos exactos.',
    tellLie: 'Redondea las horas cuando evita un tema.',
  },
  {
    id: 'pardo',
    name: 'Ricardo Pardo',
    title: 'Comisario',
    color: 0x5b6b2f,
    hair: 0x4a4a4a,
    skin: 0xc9a17a,
    personality: 'impulsivo',
    baseline: 'Dedos tamborileando, respiración ruidosa.',
    baselineKey: 'drumming',
    weakVs: ['bluff', 'provoke'],
    resistVs: ['silence', 'empathy'],
    secret: 'Debe dinero a un prestamista. Pagó con pruebas de un caso abierto.',
    tellTruth: 'Sube el volumen sin darse cuenta.',
    tellLie: 'Se ríe antes de terminar la frase.',
  },
  {
    id: 'brandt',
    name: 'Lucía Brandt',
    title: 'Abogada',
    color: 0x4a4470,
    hair: 0x301c14,
    skin: 0xdcb896,
    personality: 'empático',
    baseline: 'Sonrisa breve, contacto visual sostenido.',
    baselineKey: 'soft-smile',
    weakVs: ['empathy', 'bluff'],
    resistVs: ['confront', 'silence'],
    secret: 'Defendió a un cliente que después mató a un testigo. Cree que fue su culpa.',
    tellTruth: 'Habla más despacio cuando es sincera.',
    tellLie: 'Sonríe un instante de más.',
  },
];

// ---------- Rasgos del Espectro (12+) ----------
export const TRAITS = [
  { id: 'cedar', label: 'Perfume de cedro', desc: 'Un aroma a madera que se queda en el aire.' },
  { id: 'scar', label: 'Cicatriz en la mano izquierda', desc: 'Una línea blanca, vieja, sobre el dorso.' },
  { id: 'forensic', label: 'Conocimiento de protocolos forenses', desc: 'Sabe qué se hace con un cuerpo antes de que llegue la policía.' },
  { id: 'lefty', label: 'Zurdo', desc: 'Escribe, corta y dispara con la izquierda.' },
  { id: 'sealed', label: 'Acceso a archivos sellados', desc: 'Puede abrir carpetas que no debería existir.' },
  { id: 'watch', label: 'Reloj antiguo', desc: 'Un reloj de cuerda que hace ruido en las pausas.' },
  { id: 'insomnia', label: 'Insomnio crónico', desc: 'Ojeras que no se explican por el trabajo.' },
  { id: 'limp', label: 'Cojera leve', desc: 'Arrastra un pie al girar.' },
  { id: 'gloves', label: 'Siempre usa guantes', desc: 'Incluso a cubierto, incluso en verano.' },
  { id: 'latin', label: 'Cita en latín', desc: 'Suelta frases en latín cuando cree que nadie mira.' },
  { id: 'whiskey', label: 'Olor a whisky caro', desc: 'No bebe en público, pero huele a barrica.' },
  { id: 'polen', label: 'Alergia al polen', desc: 'Estornuda en las salas con flores.' },
];

// ---------- Tácticas de interrogatorio ----------
export const TACTICS = [
  { id: 'empathy', label: 'Empatía Falsa', cost: 0, desc: 'Ofreces comprensión que no sientes.' },
  { id: 'provoke', label: 'Provocación Directa', cost: 0, desc: 'Atacas su orgullo para que se equivoque.' },
  { id: 'bluff', label: 'Farol / Mentira', cost: 0, desc: 'Inventas una prueba que no tienes.' },
  { id: 'confront', label: 'Confrontar con Pista', cost: 0, desc: 'Pones la evidencia sobre la mesa.' },
  { id: 'silence', label: 'Silencio Táctico', cost: 0, desc: 'Dejas que el silencio trabaje.' },
  { id: 'hypnosis', label: 'Hipnosis Ligera', cost: 8, desc: 'Cuentas hacia atrás. Abres un recuerdo bloqueado.' },
];

// ---------- Objetos de escena ----------
export const OBJECT_POOL = [
  { id: 'carta', name: 'Carta arrugada', desc: 'Papel doblado cuatro veces, tinta corrida por la humedad.' },
  { id: 'cenicero', name: 'Cenicero', desc: 'Ceniza fría y una colilla con boquilla dorada.' },
  { id: 'huella', name: 'Huella de zapato', desc: 'Una pisada marcada en la alfombra, a medio borrar.' },
  { id: 'reloj', name: 'Reloj de pared', desc: 'Se detuvo. La hora está grabada en el vidrio.' },
  { id: 'botella', name: 'Botella vacía', desc: 'Vidrio caro, fondo con un residuo oscuro.' },
  { id: 'periodico', name: 'Periódico', desc: 'La edición de ayer. Alguien subrayó una esquela.' },
  { id: 'guante', name: 'Guante', desc: 'Uno solo. Cuero negro, talla grande.' },
  { id: 'foto', name: 'Fotografía', desc: 'Dos personas discutiendo en una puerta.' },
  { id: 'llave', name: 'Llave', desc: 'Sin llavero, gastada por el uso.' },
  { id: 'telefono', name: 'Teléfono', desc: 'Apagado. La pantalla tiene una grieta.' },
  { id: 'flor', name: 'Flor marchita', desc: 'Lirio seco en un jarrón que nadie limpió.' },
  { id: 'mancha', name: 'Mancha de barro', desc: 'Pisadas que vienen y van. Nada más.' },
];

// ---------- Nombres de víctimas y testigos ----------
export const VICTIM_NAMES = [
  'Marcos Peralta', 'Inés Duarte', 'Tomás Robledo', 'Alicia Varela', 'Rubén Salas', 'Clara Moro',
];

export const WITNESS_NAMES = [
  'Elena Quiroga', 'Pablo Iriarte', 'Marta Sáenz', 'Joaquín Ruiz', 'Nora Bermejo',
];

// ---------- Escenarios ----------
export const CRIME_SCENES = [
  { place: 'Un piso en la calle Vergara', detail: 'El radiador sigue caliente. Alguien se fue hace minutos.' },
  { place: 'Un despacho del tribunal viejo', detail: 'Los papeles están ordenados. Demasiado ordenados.' },
  { place: 'El aparcamiento del depósito', detail: 'Una bombilla parpadea. El olor a gasolina no tapa el otro olor.' },
];

// ---------- Mensajes del Espectro ----------
export const SPECTRUM_MESSAGES = {
  brutal: [
    'Vi cómo lo rompiste. Te pareces a mí más de lo que crees.',
    'No necesitabas gritar. Pero gritaste. Y yo escuché.',
    'Ese hombre no volverá a dormir. ¿Tú sí?',
  ],
  saved: [
    'Salvaste a alguien anoche. Yo estuve a tres metros. No me viste.',
    'Crees que ganaste. Solo me diste tiempo para elegir el siguiente.',
    '¿Sabes qué es lo peor de salvar a alguien? Que te acostumbras.',
  ],
  death: [
    'El testigo murió por tu culpa. No por la mía.',
    'Podrías haberlo hecho mejor. Yo contaba con eso.',
    'Tu error tiene nombre. Lo leí en el periódico.',
  ],
  pressure: [
    'Tienes tres pistas. Yo tengo todo el tiempo del mundo.',
    'Me estás buscando por los bordes. Estoy en el centro.',
    'Cada pista que encuentras es una que yo dejé.',
  ],
  idle: [
    'Sigo observando. Siempre observo.',
    'El juego se acaba cuando yo lo diga.',
  ],
  victory: [
    'Bien. Ahora que me has visto, dime: ¿quién crees que me enseñó?',
  ],
};

// ---------- Nombres de finales ----------
export const ENDINGS = {
  ambush: {
    id: 'ambush',
    title: 'Derrota — Emboscada',
    tone: 'red',
    text: 'No había nadie detrás de la puerta. Solo el zumbido de una nevera vieja, y después nada.',
  },
  revenge: {
    id: 'revenge',
    title: 'Venganza',
    tone: 'red',
    text: 'Lo mataste. El arma quedó en tu mano como si siempre hubiera estado ahí.',
  },
  justice: {
    id: 'justice',
    title: 'Justicia — Arresto Magistral',
    tone: 'gold',
    text: 'Las esposas hicieron clic y el tribunal entero contuvo el aliento. Por una vez, la ley bastó.',
  },
  pyrrhic: {
    id: 'pyrrhic',
    title: 'Victoria Pírrica',
    tone: 'grey',
    text: 'Lo atrapaste. Pero la cuenta de lo que perdiste ya no cabe en un informe.',
  },
  killer: {
    id: 'killer',
    title: 'El Asesino de Inocentes',
    tone: 'red',
    text: 'Elena te leyó los derechos. Lo hizo mirándote a los ojos, como si aún esperara otra cosa.',
  },
  free: {
    id: 'free',
    title: 'El Espectro Libre',
    tone: 'violet',
    text: 'La carta quedó quemada en el cenicero. Al día siguiente, otra víctima, otra habitación, el mismo silencio.',
  },
  madman: {
    id: 'madman',
    title: 'Locura',
    tone: 'violet',
    text: 'Algunas de tus pruebas nunca existieron. La habitación blanca no tiene ventanas y Julieta no viene a verte.',
  },
  perfectLie: {
    id: 'perfectLie',
    title: 'La Mentira Perfecta',
    tone: 'gold',
    text: 'Los tres inocentes salieron ilesos. El Espectro no podía soportarlo: se delató solo. Y entonces entendiste quién era para ti.',
  },
};

export function traitById(id) {
  return TRAITS.find(t => t.id === id) || { id, label: id, desc: '' };
}
