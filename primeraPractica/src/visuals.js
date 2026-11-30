/**
 * visuals.js — Fondos ilustrados y atmósfera procedural.
 *
 * Todo se dibuja con SVG y se rasteriza a textura de Phaser. No hay imágenes
 * externas: el juego puede abrirse sin conexión una vez cargado Phaser.
 */

import { W, H } from './ui.js';

const encode = (svg) => 'data:image/svg+xml;base64,' +
  btoa(unescape(encodeURIComponent(svg)));

function svgScene(defs, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
    <defs>${defs}</defs>
    ${body}
  </svg>`;
}

function registerTexture(scene, key, svg) {
  if (scene.textures.exists(key)) return;
  scene.textures.addBase64(key, encode(svg));
}

/**
 * Añade un fondo ilustrado. Evita duplicarlo si ya existe en la escena.
 * Devuelve el objeto imagen (puede tardar un frame en tener textura).
 */
export function addBackdrop(scene, kind = 'office', opts = {}) {
  const key = `backdrop_${kind}`;
  const builders = {
    office: officeScene,
    crime: crimeScene,
    interrogation: interrogationScene,
    finale: finaleScene,
    between: betweenScene,
    ending: endingScene,
    title: titleScene,
  };
  const builder = builders[kind] || officeScene;
  const svg = builder(opts);

  const add = () => {
    if (!scene.textures.exists(key)) return null;
    if (scene.backdropImage && scene.backdropImage.active) return scene.backdropImage;
    const img = scene.add.image(W / 2, H / 2, key)
      .setDisplaySize(W, H)
      .setDepth(-40)
      .setAlpha(opts.alpha ?? 1);
    img.isBackdrop = true;
    scene.backdropImage = img;

    // Capa de color para unificar la iluminación.
    const wash = scene.add.rectangle(W / 2, H / 2, W, H, opts.wash ?? 0x080a0d, opts.washAlpha ?? 0.14)
      .setDepth(-39);
    wash.isBackdrop = true;
    scene.backdropWash = wash;
    return img;
  };

  if (scene.textures.exists(key)) {
    add();
  } else {
    // El SVG se rasteriza de forma asíncrona. No dependemos del reloj de la
    // escena (que puede estar pausado en una pestaña oculta).
    scene.textures.once(`addtexture-${key}`, add);
    registerTexture(scene, key, svg);
    if (scene.textures.exists(key)) add();
  }
  return null;
}

/* -------------------------------------------------------------------------- */
/* Fondos                                                                     */
/* -------------------------------------------------------------------------- */

function commonDefs() {
  return `
    <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#16191c"/>
      <stop offset="55%" stop-color="#0f1114"/>
      <stop offset="100%" stop-color="#08090b"/>
    </linearGradient>
    <radialGradient id="lampGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#e8b66a" stop-opacity=".52"/>
      <stop offset="45%" stop-color="#b97d38" stop-opacity=".16"/>
      <stop offset="100%" stop-color="#b97d38" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="coldGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#6d99b5" stop-opacity=".25"/>
      <stop offset="100%" stop-color="#6d99b5" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="rainSky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#0a1119"/>
      <stop offset="55%" stop-color="#142330"/>
      <stop offset="100%" stop-color="#241d1b"/>
    </linearGradient>
    <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#8fb3c7" stop-opacity=".10"/>
      <stop offset="45%" stop-color="#c7d8df" stop-opacity=".02"/>
      <stop offset="100%" stop-color="#9ac2d6" stop-opacity=".12"/>
    </linearGradient>
    <filter id="soft"><feGaussianBlur stdDeviation="9"/></filter>
    <filter id="soft2"><feGaussianBlur stdDeviation="2.2"/></filter>
    <filter id="noise">
      <feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="7"/>
      <feColorMatrix type="saturate" values="0"/>
      <feComponentTransfer><feFuncA type="linear" slope=".13"/></feComponentTransfer>
    </filter>
    <pattern id="wallpaper" width="64" height="64" patternUnits="userSpaceOnUse">
      <rect width="64" height="64" fill="#121417"/>
      <path d="M0 32h64M32 0v64" stroke="#1c2024" stroke-width="1"/>
      <circle cx="32" cy="32" r="2.4" fill="#1f2429"/>
    </pattern>
  `;
}

function cityWindow(x, y, w, h, id = 'city') {
  return `
    <clipPath id="winClip${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath>
    <g>
      <rect x="${x - 12}" y="${y - 12}" width="${w + 24}" height="${h + 24}" fill="#090a0c" stroke="#2b3036" stroke-width="2"/>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#rainSky)"/>
      <g clip-path="url(#winClip${id})">
        <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#coldGlow)" opacity=".8"/>
        <path d="M${x + 18} ${y + h * .62} h${w * .18} v${h * .22} h-${w * .18}z" fill="#090b0d" opacity=".9"/>
        <path d="M${x + w * .42} ${y + h * .48} h${w * .14} v${h * .36} h-${w * .14}z" fill="#080a0c" opacity=".92"/>
        <path d="M${x + w * .68} ${y + h * .58} h${w * .22} v${h * .3} h-${w * .22}z" fill="#07090a" opacity=".9"/>
        <g fill="#d7a958" opacity=".55">
          <rect x="${x + 30}" y="${y + h * .66}" width="5" height="4"/>
          <rect x="${x + 58}" y="${y + h * .7}" width="4" height="3"/>
          <rect x="${x + w * .47}" y="${y + h * .55}" width="4" height="3"/>
          <rect x="${x + w * .73}" y="${y + h * .64}" width="5" height="3"/>
          <rect x="${x + w * .82}" y="${y + h * .72}" width="3" height="3"/>
        </g>
        <g stroke="#a9c7d8" stroke-width="1.1" opacity=".28">
          <path d="M${x + 14} ${y + 20} l-18 74M${x + 68} ${y + 5} l-24 96M${x + 134} ${y + 12} l-20 86M${x + 196} ${y + 30} l-17 72M${x + 254} ${y + 4} l-22 92M${x + 306} ${y + 42} l-16 64M${x + 360} ${y + 18} l-21 88"/>
        </g>
        <path d="M${x} ${y + h * .8} Q${x + w * .3} ${y + h * .74} ${x + w * .55} ${y + h * .82} T${x + w} ${y + h * .79} v${h * .3} h-${w}z" fill="#0a0c0f" opacity=".7"/>
      </g>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#glass)"/>
      <path d="M${x + w * .33} ${y} v${h} M${x + w * .66} ${y} v${h} M${x} ${y + h * .48} h${w}" stroke="#2d3339" stroke-width="7"/>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#0a0b0d" stroke-width="2"/>
    </g>`;
}

function deskProps() {
  return `
    <g>
      <path d="M0 610 L1280 610 L1280 720 L0 720Z" fill="#0b0b0d"/>
      <path d="M0 610 L1280 610 L1180 650 L90 650Z" fill="#18130f"/>
      <path d="M0 650 L1280 650 L1280 720 L0 720Z" fill="#0d0b0a"/>
      <g opacity=".8">
        <path d="M790 604 l190 -18 42 12 -196 22z" fill="#cbbfa8"/>
        <path d="M812 590 l170 -14 20 8 -176 15z" fill="#8f846f"/>
        <path d="M860 585 l130 -8 12 5 -134 10z" fill="#5c5548"/>
      </g>
      <g>
        <path d="M1030 580 l80 -12 34 20 -86 12z" fill="#151515"/>
        <path d="M1074 542 l9 -58 22 3 -3 68z" fill="#232323"/>
        <ellipse cx="1085" cy="538" rx="31" ry="16" fill="#1a1a1a" stroke="#5c4a2a" stroke-width="2"/>
        <ellipse cx="1085" cy="536" rx="20" ry="9" fill="#e4b96b" opacity=".7" filter="url(#soft2)"/>
        <path d="M1077 546 l8 28 7 -29" fill="#2b2419"/>
        <circle cx="1084" cy="570" r="9" fill="#d6a756" opacity=".15" filter="url(#soft)"/>
      </g>
      <g opacity=".55">
        <path d="M250 580 l130 -10 22 20 -140 8z" fill="#1a1714"/>
        <path d="M282 560 l84 -7 12 9 -88 8z" fill="#2a241d"/>
        <path d="M296 548 l58 -4 8 6 -60 5z" fill="#121212"/>
      </g>
    </g>`;
}

function vanceSilhouette(x, y, scale = 1) {
  return `
    <g transform="translate(${x} ${y}) scale(${scale})" opacity=".92">
      <path d="M-130 520 Q-100 300 -48 250 Q-25 225 0 222 Q28 225 54 252 Q108 306 136 520Z" fill="#060708"/>
      <path d="M-44 246 Q-38 180 0 176 Q39 180 46 246 Q42 304 0 314 Q-42 304 -44 246Z" fill="#090a0b"/>
      <path d="M-30 180 Q-20 132 0 128 Q22 132 32 180 Q24 206 0 210 Q-24 206 -30 180Z" fill="#0b0c0d"/>
      <path d="M-9 314 l9 34 10 -34" fill="#111"/>
      <path d="M-16 344 l16 10 17 -10" stroke="#6f5b36" stroke-width="2" opacity=".4"/>
      <path d="M-44 300 Q-8 322 42 300" stroke="#24272b" stroke-width="1.4" opacity=".5"/>
    </g>`;
}

/* -------------------------------------------------------------------------- */
/* Escenas                                                                    */
/* -------------------------------------------------------------------------- */

function titleScene() {
  return svgScene(commonDefs(), `
    <rect width="${W}" height="${H}" fill="url(#wall)"/>
    <rect width="${W}" height="${H}" fill="url(#wallpaper)" opacity=".32"/>
    ${cityWindow(742, 68, 448, 432, 'title')}
    <ellipse cx="900" cy="310" rx="390" ry="330" fill="url(#coldGlow)" opacity=".55"/>
    ${deskProps()}
    ${vanceSilhouette(232, 175, 1.05)}
    <ellipse cx="260" cy="360" rx="170" ry="260" fill="#d9a65a" opacity=".045" filter="url(#soft)"/>
    <path d="M0 0 h1280 v720 h-1280z" fill="none" stroke="#000" stroke-width="2"/>
    <rect width="${W}" height="${H}" fill="#000" opacity=".18"/>
    <rect width="${W}" height="${H}" filter="url(#noise)" opacity=".8"/>
  `);
}

function officeScene() {
  return svgScene(commonDefs(), `
    <rect width="${W}" height="${H}" fill="url(#wall)"/>
    <rect width="${W}" height="${H}" fill="url(#wallpaper)" opacity=".38"/>
    ${cityWindow(770, 62, 420, 400, 'office')}
    <ellipse cx="900" cy="300" rx="380" ry="300" fill="url(#coldGlow)" opacity=".55"/>
    <g opacity=".8">
      <path d="M70 120 h310 v430 h-310z" fill="#0c0e10" stroke="#25292d" stroke-width="2"/>
      <rect x="94" y="146" width="262" height="24" fill="#15181b"/>
      <rect x="94" y="190" width="206" height="3" fill="#2a2e32"/>
      <rect x="94" y="210" width="238" height="3" fill="#23272b"/>
      <rect x="94" y="230" width="174" height="3" fill="#2a2e32"/>
      <g fill="#b9aa8f" opacity=".5">
        <rect x="96" y="272" width="94" height="72" transform="rotate(-3 96 272)"/>
        <rect x="200" y="286" width="112" height="82" transform="rotate(2 200 286)"/>
        <rect x="122" y="382" width="142" height="88" transform="rotate(-1 122 382)"/>
      </g>
      <g stroke="#a83232" stroke-width="2" opacity=".55">
        <path d="M142 286 l42 48M198 300 l58 52M238 402 l56 44"/>
      </g>
      <circle cx="150" cy="300" r="5" fill="#c9a227"/>
      <circle cx="236" cy="318" r="5" fill="#c9a227"/>
      <circle cx="276" cy="436" r="5" fill="#c9a227"/>
    </g>
    ${deskProps()}
    <ellipse cx="1060" cy="560" rx="230" ry="190" fill="url(#lampGlow)" opacity=".7"/>
    <rect width="${W}" height="${H}" fill="#000" opacity=".12"/>
    <rect width="${W}" height="${H}" filter="url(#noise)" opacity=".7"/>
  `);
}

function crimeScene() {
  return svgScene(commonDefs(), `
    <rect width="${W}" height="${H}" fill="#0a0c0e"/>
    <rect width="${W}" height="${H}" fill="url(#wallpaper)" opacity=".5"/>
    <path d="M0 0 h1280 v420 h-1280z" fill="url(#wall)"/>
    <path d="M0 420 L1280 420 L1280 720 L0 720Z" fill="#0c0b09"/>
    <path d="M0 420 L1280 420 L1080 700 L180 700Z" fill="#14110d"/>
    <g stroke="#241f18" stroke-width="1" opacity=".55">
      <path d="M0 470 L1280 470M0 530 L1280 530M0 610 L1280 610M80 720 L240 420M240 720 L400 420M440 720 L560 420M700 720 L720 420M920 720 L880 420M1120 720 L1040 420"/>
    </g>
    ${cityWindow(86, 76, 330, 300, 'crime')}
    <ellipse cx="250" cy="240" rx="280" ry="230" fill="url(#coldGlow)" opacity=".45"/>
    <g>
      <path d="M870 150 h300 v250 h-300z" fill="#0b0c0d" stroke="#2a2c2e" stroke-width="3"/>
      <rect x="890" y="170" width="260" height="210" fill="#121416"/>
      <circle cx="1020" cy="270" r="6" fill="#b99755"/>
      <rect x="950" y="330" width="140" height="8" fill="#1b1e20"/>
      <path d="M1190 400 h-330" stroke="#050505" stroke-width="8"/>
    </g>
    <g>
      <path d="M640 404 l260 -28 120 44 -280 30z" fill="#1c1712" stroke="#31261c" stroke-width="2"/>
      <path d="M650 410 v78 M900 410 v78 M1070 420 v78" stroke="#2b2118" stroke-width="9"/>
      <path d="M720 380 l70 -8 12 12 -72 8z" fill="#c9b99e" opacity=".5"/>
      <path d="M790 392 l50 -4 8 6 -52 5z" fill="#8e7d62" opacity=".4"/>
    </g>
    <g>
      <path d="M480 540 q70 -30 150 -6 q44 12 22 34 q-80 22 -170 -2 q-20 -12 -2 -26z" fill="#070707" opacity=".55"/>
      <path d="M500 532 q54 -16 112 -2" stroke="#a6a092" stroke-width="4" fill="none" stroke-dasharray="8 6" opacity=".8"/>
      <path d="M516 548 q50 -8 84 2 q30 8 8 18 q-66 12 -96 -6 q-8 -8 4 -14z" fill="#4c1112" opacity=".8"/>
      <path d="M528 560 q42 8 78 0" stroke="#7a1d1e" stroke-width="2" opacity=".6"/>
    </g>
    <g transform="translate(1010 500) rotate(8)">
      <path d="M0 0 h110 v54 h-110z" fill="#d6c6a5" opacity=".7"/>
      <path d="M10 12 h88 M10 26 h64 M10 40 h76" stroke="#7d6e54" stroke-width="2" opacity=".8"/>
      <path d="M0 0 h110 v54 h-110z" fill="none" stroke="#9b8a6c" stroke-width="1"/>
    </g>
    <g opacity=".85">
      <path d="M360 460 l210 -12" stroke="#c9a227" stroke-width="6" opacity=".55"/>
      <path d="M360 460 l-30 12 M570 448 l28 -14" stroke="#c9a227" stroke-width="3" opacity=".55"/>
    </g>
    <g>
      <path d="M1100 530 l100 -4 18 70 -112 6z" fill="#13110e" stroke="#2e261b" stroke-width="2"/>
      <path d="M1122 540 l58 -2" stroke="#4c3d2a" stroke-width="2"/>
    </g>
    <ellipse cx="780" cy="430" rx="360" ry="260" fill="url(#lampGlow)" opacity=".18"/>
    <rect width="${W}" height="${H}" fill="#000" opacity=".16"/>
    <rect width="${W}" height="${H}" filter="url(#noise)" opacity=".8"/>
  `);
}

function interrogationScene() {
  return svgScene(commonDefs(), `
    <rect width="${W}" height="${H}" fill="#0b0c0d"/>
    <rect width="${W}" height="${H}" fill="url(#wallpaper)" opacity=".32"/>
    <path d="M0 0 h1280 v470 h-1280z" fill="url(#wall)"/>
    <g opacity=".9">
      <rect x="86" y="90" width="430" height="240" fill="#11161a" stroke="#30363b" stroke-width="2"/>
      <rect x="98" y="102" width="406" height="216" fill="#18242b"/>
      <rect x="98" y="102" width="406" height="216" fill="url(#glass)" opacity=".7"/>
      <path d="M198 102 v216 M302 102 v216" stroke="#2f363c" stroke-width="2" opacity=".5"/>
      <path d="M100 208 q100 -40 200 0 t204 0" stroke="#5b7480" stroke-width="1" opacity=".2" fill="none"/>
      <rect x="86" y="90" width="430" height="240" fill="none" stroke="#090a0b" stroke-width="6"/>
    </g>
    <g>
      <rect x="720" y="86" width="460" height="300" fill="#0d1013" stroke="#252a2f" stroke-width="2"/>
      <g fill="#1b2125">
        <rect x="736" y="102" width="200" height="126"/>
        <rect x="948" y="102" width="216" height="126"/>
        <rect x="736" y="240" width="200" height="130"/>
        <rect x="948" y="240" width="216" height="130"/>
      </g>
      <g fill="#a83232" opacity=".3">
        <rect x="780" y="150" width="90" height="4"/>
        <rect x="780" y="164" width="54" height="3"/>
      </g>
    </g>
    <ellipse cx="640" cy="250" rx="460" ry="300" fill="url(#lampGlow)" opacity=".25"/>
    <g>
      <path d="M240 520 l800 -26 120 180 -900 46z" fill="#11100e" stroke="#30291f" stroke-width="2"/>
      <path d="M240 520 l800 -26 20 30 -800 30z" fill="#1c1914"/>
      <path d="M370 556 v130 M1050 532 v120" stroke="#2d261c" stroke-width="14"/>
      <g transform="translate(560 500) rotate(-4)">
        <rect x="0" y="0" width="190" height="58" fill="#d0c3a8" opacity=".88"/>
        <path d="M16 14 h120 M16 28 h84 M16 42 h150" stroke="#8a7a5e" stroke-width="2" opacity=".8"/>
        <rect x="0" y="0" width="190" height="58" fill="none" stroke="#9c8b6c" stroke-width="1"/>
      </g>
      <g>
        <path d="M860 460 l60 -70 44 26 -44 80z" fill="#17181a" stroke="#303236" stroke-width="2"/>
        <path d="M876 464 l44 -54" stroke="#4a4d50" stroke-width="2"/>
        <circle cx="902" cy="482" r="6" fill="#c9a227" opacity=".6"/>
      </g>
      <g>
        <ellipse cx="1080" cy="500" rx="44" ry="20" fill="#1a1917" stroke="#3c3223" stroke-width="2"/>
        <path d="M1080 480 l-4 -90" stroke="#2d2a24" stroke-width="6"/>
        <ellipse cx="1076" cy="386" rx="34" ry="18" fill="#26221a" stroke="#5a4a2e" stroke-width="2"/>
        <ellipse cx="1076" cy="388" rx="20" ry="9" fill="#e7bd6c" opacity=".75" filter="url(#soft2)"/>
        <ellipse cx="1076" cy="470" rx="150" ry="90" fill="url(#lampGlow)" opacity=".7" filter="url(#soft)"/>
      </g>
      <path d="M420 540 l60 -40 120 4 40 30 -80 18z" fill="#1c1a16" opacity=".8"/>
      <path d="M620 520 l70 -6 50 28 -90 6z" fill="#171613" opacity=".8"/>
    </g>
    <rect width="${W}" height="${H}" fill="#000" opacity=".18"/>
    <rect width="${W}" height="${H}" filter="url(#noise)" opacity=".8"/>
  `);
}

function finaleScene() {
  return svgScene(commonDefs(), `
    <rect width="${W}" height="${H}" fill="#090a0b"/>
    <rect width="${W}" height="${H}" fill="url(#wallpaper)" opacity=".22"/>
    <g opacity=".9">
      <path d="M0 0 h170 v720 h-170z" fill="#0c0d0e"/>
      <path d="M1110 0 h170 v720 h-170z" fill="#0c0d0e"/>
      <g stroke="#22272b" stroke-width="2" fill="#111315">
        <rect x="16" y="80" width="138" height="26"/>
        <rect x="16" y="180" width="138" height="26"/>
        <rect x="16" y="280" width="138" height="26"/>
        <rect x="16" y="380" width="138" height="26"/>
        <rect x="1126" y="100" width="138" height="26"/>
        <rect x="1126" y="200" width="138" height="26"/>
        <rect x="1126" y="300" width="138" height="26"/>
      </g>
      <g fill="#1b1d1f">
        <rect x="30" y="108" width="22" height="58"/>
        <rect x="58" y="112" width="18" height="54"/>
        <rect x="86" y="104" width="24" height="62"/>
        <rect x="120" y="110" width="16" height="56"/>
        <rect x="1140" y="128" width="20" height="58"/>
        <rect x="1168" y="124" width="24" height="62"/>
        <rect x="1200" y="132" width="16" height="54"/>
      </g>
    </g>
    <g>
      <path d="M280 0 v180 M640 0 v140 M1000 0 v180" stroke="#151719" stroke-width="2"/>
      <g>
        <path d="M278 180 h4 v80 h-4z" fill="#282420"/>
        <ellipse cx="280" cy="270" rx="30" ry="12" fill="#171512" stroke="#4b3d28" stroke-width="2"/>
        <ellipse cx="280" cy="270" rx="16" ry="6" fill="#e8b86b" opacity=".8"/>
        <ellipse cx="280" cy="310" rx="220" ry="130" fill="url(#lampGlow)" opacity=".55" filter="url(#soft)"/>
      </g>
      <g>
        <path d="M638 140 h4 v60 h-4z" fill="#282420"/>
        <ellipse cx="640" cy="208" rx="24" ry="10" fill="#171512" stroke="#4b3d28" stroke-width="2"/>
        <ellipse cx="640" cy="208" rx="12" ry="4" fill="#e8b86b" opacity=".75"/>
      </g>
      <g>
        <path d="M998 180 h4 v70 h-4z" fill="#282420"/>
        <ellipse cx="1000" cy="258" rx="28" ry="11" fill="#171512" stroke="#4b3d28" stroke-width="2"/>
        <ellipse cx="1000" cy="258" rx="14" ry="5" fill="#e8b86b" opacity=".7"/>
      </g>
    </g>
    <g>
      <rect x="200" y="500" width="880" height="220" fill="#0b0b0c" opacity=".7"/>
      <path d="M200 500 h880" stroke="#2c241a" stroke-width="3"/>
      <g opacity=".6" fill="#c9bca5">
        <rect x="260" y="520" width="100" height="72" transform="rotate(-3 260 520)"/>
        <rect x="900" y="530" width="120" height="84" transform="rotate(2 900 530)"/>
      </g>
    </g>
    <rect width="${W}" height="${H}" fill="#000" opacity=".2"/>
    <rect width="${W}" height="${H}" filter="url(#noise)" opacity=".75"/>
  `);
}

function betweenScene() {
  return svgScene(commonDefs(), `
    <rect width="${W}" height="${H}" fill="url(#wall)"/>
    <rect width="${W}" height="${H}" fill="url(#wallpaper)" opacity=".3"/>
    ${cityWindow(780, 70, 400, 390, 'between')}
    <ellipse cx="930" cy="300" rx="360" ry="300" fill="url(#coldGlow)" opacity=".5"/>
    ${deskProps()}
    <g transform="translate(600 500) rotate(-4)">
      <path d="M0 0 h330 v210 h-330z" fill="#171410" stroke="#3a3022" stroke-width="2"/>
      <path d="M26 32 h260 M26 54 h210 M26 76 h280 M26 98 h190" stroke="#6f5d42" stroke-width="2" opacity=".6"/>
      <path d="M0 0 h330 v210 h-330z" fill="none" stroke="#a88955" stroke-width="1" opacity=".4"/>
    </g>
    <g>
      <path d="M300 620 q30 -110 90 -160 q40 -34 80 -8 q30 22 18 58 q-20 54 -50 110z" fill="#1a1712" opacity=".9"/>
      <path d="M330 610 q28 -90 76 -140" stroke="#c9a227" stroke-width="2" opacity=".25" fill="none"/>
    </g>
    <ellipse cx="700" cy="580" rx="230" ry="120" fill="url(#lampGlow)" opacity=".35"/>
    <rect width="${W}" height="${H}" fill="#000" opacity=".2"/>
    <rect width="${W}" height="${H}" filter="url(#noise)" opacity=".8"/>
  `);
}

function endingScene() {
  return svgScene(commonDefs(), `
    <rect width="${W}" height="${H}" fill="#070708"/>
    <g opacity=".7">
      <path d="M0 560 L120 470 L210 520 L300 430 L420 500 L530 400 L650 480 L760 380 L880 470 L1010 360 L1120 450 L1280 350 L1280 720 L0 720Z" fill="#0a0b0c"/>
      <g fill="#d6a956" opacity=".35">
        <rect x="150" y="490" width="5" height="4"/><rect x="240" y="505" width="4" height="3"/>
        <rect x="450" y="450" width="4" height="3"/><rect x="790" y="420" width="5" height="4"/>
        <rect x="1030" y="400" width="4" height="3"/>
      </g>
      <g stroke="#9db7c7" stroke-width="1" opacity=".18">
        <path d="M100 0 l-70 360M340 0 l-80 410M610 0 l-70 380M880 0 l-90 420M1150 0 l-80 390"/>
      </g>
    </g>
    <ellipse cx="640" cy="300" rx="500" ry="300" fill="url(#coldGlow)" opacity=".25"/>
    <rect width="${W}" height="${H}" fill="#000" opacity=".25"/>
    <rect width="${W}" height="${H}" filter="url(#noise)" opacity=".9"/>
  `);
}

/* -------------------------------------------------------------------------- */
/* Partículas y luz                                                           */
/* -------------------------------------------------------------------------- */

export function addRain(scene, opts = {}) {
  if (!scene.textures.exists('rainDrop')) {
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(0xcfe2ec, 0.8);
    g.fillRect(0, 0, 1, 18);
    g.generateTexture('rainDrop', 1, 18);
    g.destroy();
  }
  const emitter = scene.add.particles(0, 0, 'rainDrop', {
    x: { min: opts.x ?? 0, max: opts.x2 ?? W },
    y: opts.y ?? -30,
    lifespan: opts.life ?? 1100,
    speedY: { min: 420, max: 780 },
    speedX: { min: -110, max: -35 },
    scaleY: { min: 0.5, max: 1.5 },
    alpha: { start: opts.alpha ?? 0.18, end: 0 },
    frequency: opts.frequency ?? 38,
    quantity: opts.quantity ?? 2,
    blendMode: 'ADD',
  }).setDepth(opts.depth ?? -8);
  emitter.isRain = true;
  return emitter;
}

export function addDust(scene, opts = {}) {
  if (!scene.textures.exists('dustMote')) {
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(0xffffff, 0.5);
    g.fillCircle(3, 3, 3);
    g.generateTexture('dustMote', 6, 6);
    g.destroy();
  }
  return scene.add.particles(0, 0, 'dustMote', {
    x: { min: 0, max: W },
    y: { min: 0, max: H },
    lifespan: { min: 4000, max: 9000 },
    speedX: { min: -6, max: 12 },
    speedY: { min: -10, max: 4 },
    scale: { start: 0.22, end: 0.02 },
    alpha: { start: opts.alpha ?? 0.14, end: 0 },
    frequency: 260,
    quantity: 1,
    blendMode: 'ADD',
  }).setDepth(opts.depth ?? -5);
}

export function addLightFlicker(scene, x, y, radius = 220, color = 0xd6a65a) {
  const glow = scene.add.circle(x, y, radius, color, 0.055)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setDepth(-6);
  scene.tweens.add({
    targets: glow,
    alpha: { from: 0.035, to: 0.085 },
    scale: { from: 0.94, to: 1.04 },
    duration: 90 + Math.random() * 120,
    yoyo: true,
    repeat: -1,
    repeatDelay: 900 + Math.random() * 1800,
  });
  return glow;
}

export function addVignette(scene) {
  const g = scene.add.graphics().setDepth(890);
  g.fillStyle(0x000000, 0.62);
  for (let i = 0; i < 18; i++) {
    const a = i / 18;
    const inset = a * 120;
    g.fillStyle(0x000000, 0.045);
    g.fillRect(inset, 0, 1, H);
    g.fillRect(W - inset, 0, 1, H);
    g.fillRect(0, inset, W, 1);
    g.fillRect(0, H - inset, W, 1);
  }
  return g;
}
