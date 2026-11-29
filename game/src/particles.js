// Ember Grove Clash — particles. One file, one job: every speck the fight
// throws into the air. Impact sparks, shockwave rings, floating damage
// numbers, landing dust, ambient embers drifting through the grove, and the
// confetti burst that celebrates a match win.

import { VIEW_W, GROUND_Y } from './config.js';

const EMBER_COLORS = ['#ffd23e', '#ff9a3d', '#ff6b35', '#ffe9a8'];

export class Particles {
  constructor() {
    // Short-lived fight feedback: sparks, rings, floating text, dust.
    this.fx = [];
    // Slow ambient embers that drift up through the arena, drawn behind the fighters.
    this.embers = [];
  }

  spawnSparks(x, y, color, count = 10, power = 1) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (2.4 + Math.random() * 4.4) * power;
      this.fx.push({
        kind: 'spark',
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 1.2,
        life: 13 + Math.random() * 12,
        max: 25,
        size: (2.2 + Math.random() * 3.4) * power,
        color,
      });
    }
  }

  spawnRing(x, y, color, maxR = 70) {
    this.fx.push({ kind: 'ring', x, y, r: 8, maxR, life: 16, max: 16, color });
  }

  // A white impact flash that expands and fades on a clean hit.
  spawnFlash(x, y, maxR = 46) {
    this.fx.push({ kind: 'flash', x, y, r: 6, maxR, life: 9, max: 9, color: '#ffffff' });
  }

  spawnDamageNumber(x, y, text, color = '#ffe9a8', size = 26) {
    this.fx.push({ kind: 'text', x, y, vy: -1.7, life: 42, max: 42, text, color, size });
  }

  spawnComboText(x, y, text) {
    this.fx.push({ kind: 'text', x, y, vy: -1.2, life: 55, max: 55, text, color: '#ffd23e', size: 34 });
  }

  spawnDust(x, y, count = 7) {
    for (let i = 0; i < count; i++) {
      this.fx.push({
        kind: 'dust',
        x: x + (Math.random() - 0.5) * 44,
        y: y - Math.random() * 4,
        vx: (Math.random() - 0.5) * 1.6,
        vy: -0.4 - Math.random() * 0.7,
        life: 22 + Math.random() * 14,
        max: 36,
        size: 5 + Math.random() * 7,
        color: '#c9a06a',
      });
    }
  }

  // Celebration burst: gold and teal embers that pop up and rain down slowly.
  spawnCelebration(x, y, count = 60) {
    for (let i = 0; i < count; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      const sp = 3 + Math.random() * 7;
      this.fx.push({
        kind: 'spark',
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 50 + Math.random() * 50,
        max: 100,
        size: 3 + Math.random() * 4,
        color: EMBER_COLORS[i % EMBER_COLORS.length],
      });
    }
  }

  seedEmbers() {
    this.embers = [];
    for (let i = 0; i < 26; i++) this.addEmber(Math.random() * VIEW_W, Math.random() * (GROUND_Y - 40));
  }

  addEmber(x, y) {
    this.embers.push({
      x, y,
      vy: -(0.25 + Math.random() * 0.55),
      sway: Math.random() * Math.PI * 2,
      size: 1.5 + Math.random() * 2.6,
      life: 600 + Math.random() * 400,
      color: EMBER_COLORS[Math.floor(Math.random() * EMBER_COLORS.length)],
    });
  }

  update() {
    // Fight feedback ages out.
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const p = this.fx[i];
      p.life -= 1;
      if (p.life <= 0) { this.fx.splice(i, 1); continue; }
      if (p.kind === 'spark') { p.vy += 0.16; p.x += p.vx; p.y += p.vy; }
      if (p.kind === 'ring' || p.kind === 'flash') p.r += (p.maxR - p.r) * 0.28;
      if (p.kind === 'text') { p.y += p.vy; p.vy *= 0.96; }
      if (p.kind === 'dust') { p.x += p.vx; p.y += p.vy; p.size *= 1.02; }
    }
    // Ambient embers drift up, sway, and respawn at the floor.
    if (this.embers.length < 26 && Math.random() < 0.25) {
      this.addEmber(Math.random() * VIEW_W, GROUND_Y + 4);
    }
    for (let i = this.embers.length - 1; i >= 0; i--) {
      const e = this.embers[i];
      e.life -= 1;
      e.y += e.vy;
      e.sway += 0.02;
      e.x += Math.sin(e.sway) * 0.35;
      if (e.life <= 0 || e.y < -8) this.embers.splice(i, 1);
    }
  }

  drawEmbers(ctx) {
    for (const e of this.embers) {
      const flicker = 0.45 + 0.35 * Math.sin(e.sway * 3);
      ctx.globalAlpha = flicker;
      ctx.fillStyle = e.color;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawFx(ctx) {
    for (const p of this.fx) {
      const a = Math.max(0, p.life / p.max);
      if (p.kind === 'spark') {
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * a + 0.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'ring') {
        ctx.globalAlpha = a * 0.9;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'flash') {
        ctx.globalAlpha = a * 0.75;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'dust') {
        ctx.globalAlpha = a * 0.5;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'text') {
        ctx.globalAlpha = Math.min(1, a * 1.6);
        ctx.font = `800 ${p.size}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 5;
        ctx.strokeStyle = 'rgba(20,8,20,0.85)';
        ctx.strokeText(p.text, p.x, p.y);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
      }
    }
    ctx.globalAlpha = 1;
  }
}
