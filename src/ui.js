/**
 * ui.js — Utilidades de render para Phaser 3:
 *  - paleta noir, tipografías y helpers de texto
 *  - retratos SVG procedurales (se convierten a textura) con microexpresiones
 *  - máquina de escribir, viñeta, grano de película
 *  - tablero de corcho con hilos
 *  - sonido sintetizado (Web Audio API)
 */

export const W = 1280;
export const H = 720;

export const C = {
  bg: 0x07080a,
  panel: 0x131519,
  panelHi: 0x1d2026,
  line: 0x33373d,
  ink: '#d8d2c4',
  inkDim: '#8a8578',
  gold: '#c9a227',
  red: '#a83232',
  teal: '#5f8f89',
  violet: '#8970a5',
  paper: 0xcbbfa6,
};

export const FONT = {
  serif: '"Bodoni MT", Didot, "Times New Roman", Georgia, serif',
  body: '"Palatino Linotype", "Book Antiqua", Georgia, serif',
  mono: '"Cascadia Mono", "Courier New", Courier, monospace',
};

// ---------------------------------------------------------------------------
// Retratos SVG
// ---------------------------------------------------------------------------

/**
 * Construye el SVG de un retrato con parámetros de microexpresión.
 */
export function buildPortraitSvg(suspect, opts = {}) {
  const {
    sweat = 0,
    jaw = 0,
    gaze = 0,
    blink = 0,
    corrupt = false,
    tension = 0,
    id = 'p',
  } = opts;

  const skin = hex(suspect.skin || 0xd9b38c);
  const hair = hex(suspect.hair || 0x222222);
  const accent = hex(suspect.color || 0x8b2f2f);
  const eye = suspect.id === 'cruz' ? '#5d7c7b'
    : suspect.id === 'brandt' ? '#6f5b4d'
      : suspect.id === 'pardo' ? '#4d5b47' : '#5b4b3d';
  const uid = String(id).replace(/[^a-z0-9]/gi, '');
  const style = suspect.portraitStyle
    || (suspect.id === 'leon' ? 'slick'
      : suspect.id === 'cruz' ? 'bun'
        : suspect.id === 'pardo' ? 'military'
          : suspect.id === 'brandt' ? 'long'
            : suspect.id === 'vance' ? 'vance' : 'short');
  const glasses = suspect.id === 'cruz' || !!suspect.glasses;
  const mustache = suspect.id === 'pardo' || !!suspect.mustache;
  const earrings = suspect.id === 'brandt' || !!suspect.earrings;
  const gazeX = 200 + gaze * 14;
  const jawShift = jaw * 2.4;
  const blinkOpen = Math.max(0.03, 1 - blink);
  const browTilt = tension * 4;

  const sweatDrops = sweat > 0 ? `
    <g opacity="${0.35 + sweat * 0.55}">
      <path d="M278 142 q5 11 0 16 q-6 -5 0 -16z" fill="#d9f1fb" opacity=".85"/>
      <path d="M258 162 q4 8 0 12 q-5 -4 0 -12z" fill="#d9f1fb" opacity=".55"/>
      <path d="M124 176 q4 8 0 12 q-5 -4 0 -12z" fill="#d9f1fb" opacity=".4"/>
    </g>` : '';

  const corruption = corrupt ? `
    <g opacity=".7">
      <rect x="62" y="128" width="150" height="3" fill="${accent}"/>
      <rect x="188" y="210" width="160" height="2" fill="#d7b3b3"/>
      <rect x="80" y="292" width="240" height="4" fill="#6b1d1d"/>
      <rect x="112" y="74" width="90" height="2" fill="#9e8a6b"/>
    </g>` : '';

  const hairShape = {
    slick: `
      <path d="M116 168 Q110 92 200 78 Q288 90 284 172 Q274 124 246 112 Q210 96 170 114 Q134 128 116 168Z" fill="${hair}"/>
      <path d="M124 154 Q132 108 196 96 Q244 92 272 128" fill="none" stroke="#ffffff" stroke-width="2" opacity=".09"/>
      <path d="M132 134 Q158 108 202 102" fill="none" stroke="#ffffff" stroke-width="1.5" opacity=".06"/>`,
    bun: `
      <path d="M112 174 Q104 88 200 76 Q294 88 288 178 Q276 124 240 110 Q204 96 168 112 Q132 128 112 174Z" fill="${hair}"/>
      <circle cx="286" cy="146" r="35" fill="${hair}"/>
      <path d="M274 124 Q296 144 290 166" fill="none" stroke="#ffffff" stroke-width="2" opacity=".08"/>
      <path d="M122 144 Q150 108 198 100" fill="none" stroke="#ffffff" stroke-width="2" opacity=".07"/>`,
    military: `
      <path d="M112 166 Q110 100 200 88 Q290 100 288 166 Q270 126 238 118 Q204 110 170 120 Q138 130 112 166Z" fill="${hair}"/>
      <path d="M118 154 Q154 122 202 118 Q250 120 278 150" fill="none" stroke="#ffffff" stroke-width="1.6" opacity=".06"/>`,
    long: `
      <path d="M108 190 Q98 88 200 74 Q300 88 292 190 Q286 260 262 316 L238 306 Q258 232 250 182 Q230 132 200 130 Q168 132 150 182 Q142 236 162 306 L138 316 Q114 260 108 190Z" fill="${hair}"/>
      <path d="M128 156 Q156 108 202 102 Q248 104 272 152" fill="none" stroke="#ffffff" stroke-width="2" opacity=".08"/>
      <path d="M148 214 Q138 260 152 300" fill="none" stroke="#ffffff" stroke-width="1.3" opacity=".06"/>`,
    vance: `
      <path d="M112 170 Q108 98 200 86 Q292 98 288 170 Q272 128 240 116 Q204 104 170 120 Q136 134 112 170Z" fill="${hair}"/>
      <path d="M132 136 Q162 110 206 106 Q246 108 268 132" fill="none" stroke="#ffffff" stroke-width="1.8" opacity=".07"/>
      <path d="M160 128 q-16 34 -8 56" fill="none" stroke="${hair}" stroke-width="9" opacity=".65"/>`,
    short: `
      <path d="M112 170 Q108 94 200 82 Q292 94 288 170 Q274 126 240 114 Q204 102 168 118 Q136 132 112 170Z" fill="${hair}"/>
      <path d="M124 152 Q158 112 204 108 Q250 110 274 144" fill="none" stroke="#ffffff" stroke-width="1.6" opacity=".07"/>`,
  }[style];

  const facialHair = mustache ? `
    <path d="M166 252 Q200 242 234 252 Q222 264 200 262 Q178 264 166 252Z" fill="${hair}" opacity=".92"/>
    <path d="M172 250 Q188 244 198 248 M202 248 Q216 244 230 250" stroke="#000" stroke-width="1" opacity=".25"/>` : '';

  const glassesSvg = glasses ? `
    <g fill="none" stroke="#b9aa88" stroke-width="2.2" opacity=".8">
      <rect x="138" y="164" width="54" height="34" rx="12"/>
      <rect x="208" y="164" width="54" height="34" rx="12"/>
      <path d="M192 178 h16 M138 176 l-18 -4 M262 176 l18 -4"/>
      <path d="M146 170 q20 8 38 0" stroke="#e7dcc4" stroke-width="1" opacity=".4"/>
    </g>` : '';

  const earringsSvg = earrings ? `
    <g fill="#c9a227" opacity=".75">
      <circle cx="116" cy="226" r="5"/>
      <path d="M116 230 v12" stroke="#c9a227" stroke-width="1.5"/>
      <circle cx="116" cy="246" r="3"/>
    </g>` : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
    <defs>
      <radialGradient id="bg${uid}" cx="50%" cy="30%" r="72%">
        <stop offset="0%" stop-color="#30343a"/>
        <stop offset="52%" stop-color="#171a1e"/>
        <stop offset="100%" stop-color="#08090b"/>
      </radialGradient>
      <linearGradient id="skin${uid}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${skin}" stop-opacity="1"/>
        <stop offset="58%" stop-color="${skin}" stop-opacity=".93"/>
        <stop offset="100%" stop-color="#8f6a51" stop-opacity=".92"/>
      </linearGradient>
      <linearGradient id="coat${uid}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${accent}"/>
        <stop offset="100%" stop-color="#111318"/>
      </linearGradient>
      <linearGradient id="rim${uid}" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#f3d6a0" stop-opacity=".22"/>
        <stop offset="20%" stop-color="#f3d6a0" stop-opacity="0"/>
        <stop offset="78%" stop-color="#7da4b8" stop-opacity="0"/>
        <stop offset="100%" stop-color="#7da4b8" stop-opacity=".18"/>
      </linearGradient>
      <radialGradient id="cheek${uid}" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#7b3d3a" stop-opacity=".28"/>
        <stop offset="100%" stop-color="#7b3d3a" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="fade${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#000" stop-opacity=".02"/>
        <stop offset="72%" stop-color="#000" stop-opacity="0"/>
        <stop offset="100%" stop-color="#000" stop-opacity=".58"/>
      </linearGradient>
    </defs>

    <rect width="400" height="400" fill="url(#bg${uid})"/>
    <path d="M0 300 h400 v100 h-400z" fill="#0b0c0e" opacity=".55"/>
    <path d="M0 0 h400 v400 h-400z" fill="url(#rim${uid})"/>

    <!-- hombros y ropa -->
    <path d="M22 400 Q38 312 112 286 Q154 272 200 272 Q246 272 288 286 Q362 312 378 400Z" fill="url(#coat${uid})"/>
    <path d="M132 288 Q154 318 200 322 Q246 318 268 288 L282 400 L118 400Z" fill="#0e1013"/>
    <path d="M164 290 L200 344 L236 290 L222 278 L200 296 L178 278Z" fill="#d9d0bd" opacity=".82"/>
    <path d="M200 296 L188 352 L200 382 L212 352Z" fill="#3b2f24"/>
    <path d="M200 296 L196 344 L200 360 L205 344Z" fill="#5e4a31" opacity=".7"/>
    <path d="M120 292 Q144 316 158 354" fill="none" stroke="#000" stroke-width="2" opacity=".25"/>
    <path d="M280 292 Q256 316 242 354" fill="none" stroke="#000" stroke-width="2" opacity=".25"/>

    <!-- cuello -->
    <path d="M162 270 Q166 312 200 320 Q234 312 238 270 L224 252 L176 252Z" fill="url(#skin${uid})"/>
    <path d="M176 276 Q200 292 224 276 L220 302 Q200 314 180 302Z" fill="#000" opacity=".18"/>

    <!-- orejas -->
    <path d="M118 194 Q98 186 100 216 Q102 242 124 246Z" fill="${skin}" opacity=".95"/>
    <path d="M282 194 Q302 186 300 216 Q298 242 276 246Z" fill="${skin}" opacity=".95"/>
    <path d="M112 206 q8 8 4 18" stroke="#7f5844" stroke-width="1.6" fill="none" opacity=".45"/>
    <path d="M288 206 q-8 8 -4 18" stroke="#7f5844" stroke-width="1.6" fill="none" opacity=".45"/>

    <!-- cara -->
    <path d="M126 166 Q126 104 200 100 Q274 104 274 166 Q274 240 236 272 Q218 288 200 290 Q182 288 164 272 Q126 240 126 166Z" fill="url(#skin${uid})"/>
    <ellipse cx="146" cy="218" rx="34" ry="24" fill="url(#cheek${uid})"/>
    <ellipse cx="254" cy="218" rx="34" ry="24" fill="url(#cheek${uid})"/>
    <path d="M134 184 Q148 162 166 158" fill="none" stroke="#f3d7ba" stroke-width="2" opacity=".16"/>
    <path d="M200 160 Q186 196 198 214 Q202 220 208 218" fill="none" stroke="#6f4a3b" stroke-width="2.2" opacity=".55"/>
    <path d="M188 222 Q200 228 212 222" fill="none" stroke="#5b3b31" stroke-width="1.8" opacity=".5"/>

    <!-- cejas -->
    <path d="M142 162 Q164 ${156 - browTilt} 188 164" fill="none" stroke="${hair}" stroke-width="5.2" stroke-linecap="round"/>
    <path d="M212 164 Q236 ${156 - browTilt} 258 162" fill="none" stroke="${hair}" stroke-width="5.2" stroke-linecap="round"/>
    <path d="M144 158 Q164 152 186 160" fill="none" stroke="#000" stroke-width="1" opacity=".2"/>
    <path d="M214 160 Q236 152 256 158" fill="none" stroke="#000" stroke-width="1" opacity=".2"/>

    <!-- ojos -->
    <g transform="translate(0 ${blink > .45 ? 1 : 0})">
      <ellipse cx="164" cy="184" rx="21" ry="${19 * blinkOpen}" fill="#e8dfd1"/>
      <ellipse cx="236" cy="184" rx="21" ry="${19 * blinkOpen}" fill="#e8dfd1"/>
      ${blink < .6 ? `
        <circle cx="${gazeX - 36}" cy="185" r="8.5" fill="${eye}"/>
        <circle cx="${gazeX + 36}" cy="185" r="8.5" fill="${eye}"/>
        <circle cx="${gazeX - 36}" cy="185" r="3.4" fill="#111"/>
        <circle cx="${gazeX + 36}" cy="185" r="3.4" fill="#111"/>
        <circle cx="${gazeX - 39}" cy="181" r="2.2" fill="#fff" opacity=".8"/>
        <circle cx="${gazeX + 33}" cy="181" r="2.2" fill="#fff" opacity=".8"/>
      ` : `
        <path d="M145 184 Q164 190 183 184" fill="none" stroke="#3b2a24" stroke-width="2.4"/>
        <path d="M217 184 Q236 190 255 184" fill="none" stroke="#3b2a24" stroke-width="2.4"/>
      `}
      <path d="M142 180 Q164 168 186 180" fill="none" stroke="#3c2a24" stroke-width="2.4"/>
      <path d="M214 180 Q236 168 258 180" fill="none" stroke="#3c2a24" stroke-width="2.4"/>
      <path d="M144 193 Q164 198 184 192" fill="none" stroke="#8f6557" stroke-width="1.2" opacity=".55"/>
      <path d="M216 192 Q236 198 256 193" fill="none" stroke="#8f6557" stroke-width="1.2" opacity=".55"/>
    </g>

    <!-- nariz y boca -->
    <path d="M200 190 Q192 218 196 226 Q200 230 205 226 Q208 218 204 196" fill="none" stroke="#6d4638" stroke-width="2.1" opacity=".55"/>
    <path d="M184 246 Q200 ${242 + jawShift} 216 246 Q204 ${254 + jawShift} 196 250Z" fill="#774b43" opacity=".8"/>
    <path d="M184 246 Q200 ${244 + jawShift} 216 246" fill="none" stroke="#3e2521" stroke-width="2"/>
    <path d="M188 260 Q200 ${264 + jawShift} 212 260" fill="none" stroke="#5c3831" stroke-width="1.4" opacity=".5"/>

    <!-- mandíbula y sombra -->
    <path d="M164 272 Q182 292 200 294 Q218 292 236 272" fill="none" stroke="#6a4437" stroke-width="2.2" opacity=".45"/>
    <path d="M176 282 Q200 300 224 282" fill="none" stroke="#f0c9a3" stroke-width="1.5" opacity=".12"/>
    <ellipse cx="200" cy="282" rx="34" ry="8" fill="#000" opacity=".14"/>

    ${facialHair}
    ${glassesSvg}
    ${earringsSvg}
    ${hairShape}
    ${sweatDrops}

    <!-- luz y textura -->
    <path d="M0 0 h400 v400 h-400z" fill="url(#rim${uid})" opacity=".9"/>
    <rect width="400" height="400" fill="url(#fade${uid})"/>
    <g opacity=".06" fill="#fff">
      <circle cx="104" cy="98" r="1"/><circle cx="316" cy="124" r="1.2"/><circle cx="344" cy="316" r="1"/>
      <circle cx="62" cy="248" r="1.1"/><circle cx="280" cy="56" r="1"/>
    </g>
    ${corruption}
  </svg>`;
}

/**
 * Carga el retrato como textura de Phaser.
 */
export function addPortrait(scene, key, suspect, opts = {}) {
  const svg = buildPortraitSvg(suspect, { ...opts, id: key });
  const uri = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg)));
  if (scene.textures.exists(key)) scene.textures.remove(key);
  scene.textures.addBase64(key, uri);
  return key;
}

function hex(n) {
  return '#' + (n >>> 0).toString(16).padStart(6, '0');
}

// ---------------------------------------------------------------------------
// Texto
// ---------------------------------------------------------------------------

export function txt(scene, x, y, str, size = 18, color = C.ink, opts = {}) {
  return scene.add.text(x, y, str, {
    fontFamily: opts.mono ? FONT.mono : (opts.body ? FONT.body : FONT.serif),
    fontSize: `${size}px`,
    color,
    wordWrap: opts.wrap ? { width: opts.wrap } : undefined,
    lineSpacing: opts.lineSpacing || 4,
    align: opts.align || 'left',
    resolution: 2,
  }).setOrigin(opts.ox || 0, opts.oy || 0);
}

/**
 * Máquina de escribir. Devuelve una promesa que resuelve al terminar.
 */
export function typewriter(scene, textObj, fullText, speed = 16) {
  return new Promise((resolve) => {
    let i = 0;
    let done = false;
    textObj.setText('');
    const finish = () => {
      if (done) return;
      done = true;
      textObj.setText(fullText);
      resolve();
    };
    const timer = scene.time.addEvent({
      delay: speed,
      repeat: fullText.length,
      callback: () => {
        if (done) return;
        i++;
        textObj.setText(fullText.slice(0, i));
        if (i % 3 === 0) sfx.type();
        if (i >= fullText.length) {
          timer.remove();
          finish();
        }
      },
    });
    textObj.setInteractive();
    textObj.once('pointerdown', () => {
      timer.remove();
      finish();
    });
  });
}

// ---------------------------------------------------------------------------
// Botones
// ---------------------------------------------------------------------------

export function button(scene, x, y, w, h, label, onClick, opts = {}) {
  const container = scene.add.container(x, y);
  const color = opts.color ?? 0x1b1c21;
  const hover = opts.hover ?? 0x2a2c33;
  const stroke = opts.stroke ?? 0x4a4d54;
  const shadow = scene.add.rectangle(2, 3, w, h, 0x000000, 0.5);
  const rect = scene.add.rectangle(0, 0, w, h, color).setStrokeStyle(1, stroke);
  const sheen = scene.add.rectangle(0, -h / 2 + 1, w - 2, 1, 0xffffff, 0.035).setOrigin(0.5, 0);
  const text = scene.add.text(0, 0, label, {
    fontFamily: opts.mono ? FONT.mono : FONT.serif,
    fontSize: `${opts.size || 16}px`,
    color: opts.textColor || C.ink,
    align: 'center',
    wordWrap: { width: w - 18 },
    resolution: 2,
  }).setOrigin(0.5);
  if (opts.letterSpacing) text.setLetterSpacing(opts.letterSpacing);

  container.add([shadow, rect, sheen, text]);
  container.setSize(w, h);
  rect.setInteractive({ useHandCursor: true });
  rect.on('pointerover', () => {
    rect.setFillStyle(hover);
    rect.setStrokeStyle(1, opts.hoverStroke ?? 0x9b8241);
    scene.tweens.add({ targets: container, scaleX: 1.012, scaleY: 1.012, duration: 120, ease: 'Sine.out' });
    if (opts.sound !== false) sfx.hover();
  });
  rect.on('pointerout', () => {
    rect.setFillStyle(color);
    rect.setStrokeStyle(1, stroke);
    scene.tweens.add({ targets: container, scaleX: 1, scaleY: 1, duration: 140, ease: 'Sine.out' });
  });
  rect.on('pointerdown', () => {
    if (opts.sound !== false) sfx.click();
    onClick();
  });
  container.setData('label', text);
  container.setData('rect', rect);
  container.setData('baseColor', color);
  return container;
}

// ---------------------------------------------------------------------------
// Efectos
// ---------------------------------------------------------------------------

export function addAtmosphere(scene) {
  const vig = scene.add.graphics().setDepth(900);
  // Viñeta lateral en capas: más suave que un borde duro.
  for (let i = 0; i < 26; i++) {
    const a = i / 26;
    const inset = 10 + a * 92;
    vig.fillStyle(0x000000, 0.034 + a * 0.018);
    vig.fillRect(inset, 0, 2, H);
    vig.fillRect(W - inset - 2, 0, 2, H);
    vig.fillRect(0, inset, W, 2);
    vig.fillRect(0, H - inset - 2, W, 2);
  }
  vig.fillStyle(0x000000, 0.3);
  vig.fillRect(0, 0, W, 54);
  vig.fillRect(0, H - 44, W, 44);
  vig.fillStyle(0xc9a227, 0.018);
  vig.fillRect(0, 54, W, 1);
  vig.fillRect(0, H - 45, W, 1);

  const grainG = scene.add.graphics().setDepth(901).setAlpha(0.045);
  for (let i = 0; i < 600; i++) {
    grainG.fillStyle(Math.random() < 0.5 ? 0xffffff : 0x000000, Math.random() * 0.5);
    grainG.fillRect(Math.random() * W, Math.random() * H, 1.2, 1.2);
  }
  scene.tweens.add({
    targets: grainG,
    alpha: { from: 0.035, to: 0.06 },
    duration: 260,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.inOut',
  });
  return { vig, grainG };
}

export function flash(scene, color = 0xffffff, alpha = 0.5, duration = 180) {
  const r = scene.add.rectangle(W / 2, H / 2, W, H, color).setAlpha(alpha).setDepth(950);
  scene.tweens.add({ targets: r, alpha: 0, duration, onComplete: () => r.destroy() });
}

export function shake(scene, intensity = 0.008, duration = 180) {
  scene.cameras.main.shake(duration, intensity);
}

export function corkboard(scene, x, y, w, h) {
  const g = scene.add.graphics();
  g.fillStyle(0x2a2118, 1);
  g.fillRoundedRect(x, y, w, h, 6);
  for (let i = 0; i < 700; i++) {
    g.fillStyle(Math.random() < 0.5 ? 0x3a2d20 : 0x201a13, Math.random() * 0.8);
    g.fillRect(x + Math.random() * w, y + Math.random() * h, 2, 2);
  }
  g.lineStyle(3, 0x14100c, 1);
  g.strokeRoundedRect(x, y, w, h, 6);
  return g;
}

export function drawThreads(scene, nodes, links, depth = 5) {
  const g = scene.add.graphics().setDepth(depth);
  g.lineStyle(2, 0x9b1c1c, 0.85);
  links.forEach(([i, j]) => {
    const a = nodes[i];
    const b = nodes[j];
    if (!a || !b) return;
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2 + 12;
    g.beginPath();
    g.moveTo(a.x, a.y);
    g.lineTo(mx, my);
    g.lineTo(b.x, b.y);
    g.strokePath();
  });
  return g;
}

export function pin(scene, x, y, color = 0xa83232) {
  return scene.add.circle(x, y, 6, color).setStrokeStyle(2, 0x3a1010).setDepth(8);
}

// ---------------------------------------------------------------------------
// Audio sintetizado
// ---------------------------------------------------------------------------

let ctx = null;
let master = null;
let ambient = null;

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.22;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function unlockAudio() {
  ensureCtx();
}

function tone(freq, dur, type = 'sine', gain = 0.2, slideTo = null) {
  const c = ensureCtx();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, c.currentTime);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
  g.gain.setValueAtTime(0.0001, c.currentTime);
  g.gain.exponentialRampToValueAtTime(gain, c.currentTime + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  o.connect(g);
  g.connect(master);
  o.start();
  o.stop(c.currentTime + dur + 0.02);
}

function noise(dur = 0.3, gain = 0.12, filterFreq = 900) {
  const c = ensureCtx();
  if (!c) return;
  const bufferSize = Math.max(1, Math.floor(c.sampleRate * dur));
  const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
  const src = c.createBufferSource();
  src.buffer = buffer;
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = filterFreq;
  const g = c.createGain();
  g.gain.value = gain;
  src.connect(bp); bp.connect(g); g.connect(master);
  src.start();
}

export const sfx = {
  click: () => tone(520, 0.05, 'square', 0.055),
  hover: () => tone(720, 0.03, 'sine', 0.02),
  reveal: () => { tone(220, 0.5, 'sine', 0.14, 440); noise(0.4, 0.05, 400); },
  tension: () => tone(110, 1.2, 'sawtooth', 0.06),
  fail: () => tone(180, 0.5, 'sawtooth', 0.14, 70),
  success: () => { tone(330, 0.2, 'triangle', 0.14); setTimeout(() => tone(495, 0.35, 'triangle', 0.12), 140); },
  whisper: () => noise(0.9, 0.03, 1600),
  heartbeat: () => { tone(60, 0.18, 'sine', 0.22); setTimeout(() => tone(52, 0.2, 'sine', 0.16), 190); },
  gunshot: () => { noise(0.5, 0.28, 300); tone(90, 0.4, 'square', 0.18, 40); },
  type: () => tone(1180 + Math.random() * 260, 0.012, 'square', 0.012),
  paper: () => noise(0.18, 0.025, 2200),
  lab: () => { tone(640, 0.08, 'sine', 0.035); setTimeout(() => tone(820, 0.1, 'sine', 0.03), 80); },
  door: () => { noise(0.32, 0.05, 240); tone(82, 0.4, 'sine', 0.06, 48); },
};

let rainNodes = null;

export function startAmbient(sanity = 100) {
  const c = ensureCtx();
  if (!c) return;
  stopAmbient();
  const g = c.createGain();
  g.gain.value = 0.04;
  g.connect(master);
  const osc1 = c.createOscillator();
  osc1.type = 'sine';
  osc1.frequency.value = 55;
  const osc2 = c.createOscillator();
  osc2.type = 'sine';
  osc2.frequency.value = 55.6;
  const lfo = c.createOscillator();
  lfo.frequency.value = 0.12;
  const lfoGain = c.createGain();
  lfoGain.gain.value = 2.5;
  lfo.connect(lfoGain);
  lfoGain.connect(osc1.frequency);
  osc1.connect(g);
  osc2.connect(g);
  osc1.start(); osc2.start(); lfo.start();

  // Lluvia sintetizada: ruido filtrado en bucle, apenas audible.
  const rainBuffer = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const rainData = rainBuffer.getChannelData(0);
  for (let i = 0; i < rainData.length; i++) {
    rainData[i] = (Math.random() * 2 - 1) * (0.4 + Math.random() * 0.6);
  }
  const rain = c.createBufferSource();
  rain.buffer = rainBuffer;
  rain.loop = true;
  const rainFilter = c.createBiquadFilter();
  rainFilter.type = 'lowpass';
  rainFilter.frequency.value = 900;
  const rainGain = c.createGain();
  rainGain.gain.value = 0.013;
  rain.connect(rainFilter);
  rainFilter.connect(rainGain);
  rainGain.connect(master);
  rain.start();

  ambient = { g, osc1, osc2, lfo, rain, rainGain, rainFilter };
  rainNodes = ambient;
  setAmbientSanity(sanity);
}

export function setAmbientSanity(sanity) {
  if (!ambient || !ctx) return;
  const t = Math.max(0.02, 0.05 + (100 - sanity) / 1600);
  ambient.g.gain.setTargetAtTime(t, ctx.currentTime, 0.5);
  ambient.osc2.frequency.setTargetAtTime(55 + (100 - sanity) * 0.12, ctx.currentTime, 0.8);
  if (ambient.rainGain) {
    ambient.rainGain.gain.setTargetAtTime(0.013 + (100 - sanity) * 0.00008, ctx.currentTime, 1.2);
    ambient.rainFilter.frequency.setTargetAtTime(900 + (100 - sanity) * 4, ctx.currentTime, 1.2);
  }

  // La atmósfera también se refleja en el DOM.
  const body = document.body;
  body.classList.toggle('sanity-low', sanity < 70);
  body.classList.toggle('sanity-mid', sanity < 50);
  body.classList.toggle('paranoia', sanity < 30);
}

export function stopAmbient() {
  if (!ambient) return;
  try {
    ambient.osc1.stop(); ambient.osc2.stop(); ambient.lfo.stop();
    if (ambient.rain) ambient.rain.stop();
    ambient.g.disconnect();
    if (ambient.rainGain) ambient.rainGain.disconnect();
  } catch (e) {}
  ambient = null;
  rainNodes = null;
  document.body.classList.remove('sanity-low', 'sanity-mid', 'paranoia');
}

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------

export function lerpColor(a, b, t) {
  const ar = (a >> 16) & 0xff, ag = (a >> 8) & 0xff, ab = a & 0xff;
  const br = (b >> 16) & 0xff, bg = (b >> 8) & 0xff, bb = b & 0xff;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return (r << 16) | (g << 8) | bl;
}

export function sanityColor(v) {
  if (v >= 70) return 0x6f9c7a;
  if (v >= 50) return 0xb9a24a;
  if (v >= 30) return 0xb5723a;
  return 0xa83232;
}
