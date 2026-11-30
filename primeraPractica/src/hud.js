/**
 * HUD persistente con aspecto de expediente policial:
 * marca de la consultoría, semilla, caso, variables visibles y acciones.
 */

import { W, C, FONT, sanityColor, lerpColor } from './ui.js';
import { state } from './state.js';

export class Hud {
  constructor(scene) {
    this.scene = scene;
    this.container = scene.add.container(0, 0).setDepth(800).setScrollFactor(0);
    this.container.isHudElement = true;

    // Fondo con vetas de papel y una fina línea dorada.
    const bg = scene.add.rectangle(0, 0, W, 58, 0x07080a).setOrigin(0).setAlpha(0.96);
    const topLine = scene.add.rectangle(0, 0, W, 2, 0x3a2f1d).setOrigin(0);
    const goldLine = scene.add.rectangle(0, 57, W, 1, 0x6b5628).setOrigin(0).setAlpha(0.8);
    const redSeal = scene.add.rectangle(0, 2, 168, 2, 0x7d1f1f).setOrigin(0).setAlpha(0.85);
    this.container.add([bg, topLine, goldLine, redSeal]);

    // Marca y expediente.
    this.brand = scene.add.text(20, 8, 'VANCE / CONSULTORÍA CRIMINAL', {
      fontFamily: FONT.mono, fontSize: '9px', color: '#8a7450', letterSpacing: 2,
    });
    this.seedText = scene.add.text(20, 24, '', {
      fontFamily: FONT.mono, fontSize: '9px', color: '#5d5a52', letterSpacing: 1,
    });
    this.caseText = scene.add.text(20, 39, '', {
      fontFamily: FONT.serif, fontSize: '13px', color: '#b7ae9d', letterSpacing: 1,
    });
    this.container.add([this.brand, this.seedText, this.caseText]);

    // Barras.
    this.bars = {};
    const defs = [
      { key: 'elenaTrust', label: 'ELENA', x: 282, color: 0x9a7fb0 },
      { key: 'sanity', label: 'CORDURA', x: 454, color: 0x6f9c7a },
      { key: 'obsession', label: 'OBSESIÓN', x: 626, color: 0xa83232 },
    ];

    for (const d of defs) {
      const label = scene.add.text(d.x, 12, d.label, {
        fontFamily: FONT.mono, fontSize: '9px', color: '#7d786c', letterSpacing: 2,
      });
      const track = scene.add.rectangle(d.x, 29, 148, 5, 0x22252b).setOrigin(0);
      const fill = scene.add.rectangle(d.x, 29, 148, 5, d.color).setOrigin(0);
      const glow = scene.add.rectangle(d.x, 29, 148, 1, 0xffffff).setOrigin(0).setAlpha(0.08);
      const val = scene.add.text(d.x + 152, 22, '0', {
        fontFamily: FONT.mono, fontSize: '11px', color: '#b9b3a4',
      });
      // Marcas de calibración.
      const ticks = scene.add.graphics();
      ticks.lineStyle(1, 0x000000, 0.45);
      for (let i = 1; i < 10; i++) {
        ticks.lineBetween(d.x + i * 14.8, 29, d.x + i * 14.8, 34);
      }
      this.container.add([label, track, fill, glow, ticks, val]);
      this.bars[d.key] = { fill, val, baseColor: d.color, glow };
    }

    // Contadores.
    this.counters = scene.add.text(W - 24, 13, '', {
      fontFamily: FONT.mono, fontSize: '10px', color: '#b9b3a4', align: 'right', lineSpacing: 4,
    }).setOrigin(1, 0);
    this.phaseText = scene.add.text(W - 24, 33, '', {
      fontFamily: FONT.mono, fontSize: '9px', color: '#6b675c', align: 'right', letterSpacing: 1,
    }).setOrigin(1, 0);
    this.container.add([this.counters, this.phaseText]);

    // Acciones: pequeños testigos de latón.
    this.actionLabel = scene.add.text(W - 24, 46, '', {
      fontFamily: FONT.mono, fontSize: '8px', color: '#8a7450', align: 'right', letterSpacing: 1,
    }).setOrigin(1, 0);
    this.actionDots = [];
    for (let i = 0; i < 8; i++) {
      const dot = scene.add.circle(W - 36 - i * 13, 51, 3.2, 0x3b3426)
        .setStrokeStyle(1, 0x7a6438);
      this.container.add(dot);
      this.actionDots.push(dot);
    }
    this.container.add(this.actionLabel);

    this.refresh();
  }

  refresh() {
    const c = state.cases?.[state.currentCaseIndex];
    this.seedText.setText(`SEMILLA ${state.lastSeedString || state.seed || '—'}  /  CASO ${String(state.currentCaseIndex + 1).padStart(2, '0')} DE 03`);
    this.caseText.setText(c ? c.title.toUpperCase() : 'EL EXPEDIENTE ESPECTRO');

    for (const key of Object.keys(this.bars)) {
      const v = state[key];
      const bar = this.bars[key];
      bar.fill.width = Math.max(0, (148 * v) / 100);
      bar.val.setText(String(Math.round(v)));
      if (key === 'sanity') {
        const col = sanityColor(v);
        bar.fill.fillColor = col;
        bar.glow.fillColor = col;
      } else if (key === 'elenaTrust') {
        const col = lerpColor(0xa83232, 0x9a7fb0, v / 100);
        bar.fill.fillColor = col;
        bar.glow.fillColor = col;
      }
    }

    this.counters.setText(`VIDAS ${String(state.livesSaved).padStart(2, '0')}   MUERTES ${String(state.avoidableDeaths).padStart(2, '0')}`);
    const phaseLabels = {
      briefing: 'BRIEFING', crime: 'ESCENA', interrogation: 'INTERROGATORIO',
      verdict: 'VEREDICTO', between: 'ENTRE CASOS', finale: 'ACTO FINAL', ending: 'EPÍLOGO',
    };
    this.phaseText.setText(phaseLabels[state.phase] || '');

    const showActions = state.phase === 'crime';
    this.actionLabel.setVisible(showActions).setText(showActions ? 'ACCIONES' : '');
    this.actionDots.forEach((dot, i) => {
      dot.setVisible(showActions);
      const active = i < state.actionsLeft;
      dot.setFillStyle(active ? 0xc9a227 : 0x24211b);
      dot.setStrokeStyle(1, active ? 0x9b8241 : 0x4b4232);
      dot.setAlpha(active ? 0.95 : 0.45);
    });

    document.body.classList.toggle('obsession-high', state.obsession >= 70);
  }

  pulse(key) {
    const bar = this.bars[key];
    if (!bar) return;
    this.scene.tweens.add({
      targets: [bar.fill, bar.glow],
      scaleY: { from: 2.4, to: 1 },
      duration: 300,
      ease: 'Cubic.out',
    });
  }
}
