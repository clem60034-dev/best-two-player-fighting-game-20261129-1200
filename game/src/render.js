// Ember Grove Clash — everything the eye sees, drawn on one canvas.
// One file, one job: arena, fighters, sparks, HUD and announcements.

import { FIGHTER_SCALE, GROUND_Y, MAX_HP, MAX_METER, PLATFORM, VIEW_H, VIEW_W } from './config.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.shake = 0;
  }

  addShake(n) { this.shake = Math.max(this.shake, n); }

  draw(game) {
    const { ctx } = this;
    ctx.save();
    if (this.shake > 0.3) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      this.shake *= 0.86;
    }
    this.drawArena(game);
    this.drawFighter(game.p2, game);
    this.drawFighter(game.p1, game);
    this.drawParticles(game);
    this.drawHud(game);
    this.drawAnnouncement(game);
    // KO impact flash and the pause veil sit above everything.
    if (game.flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${(game.flash * 0.55).toFixed(3)})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }
    if (game.paused) {
      ctx.fillStyle = 'rgba(20,10,30,0.72)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 64px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', 640, 330);
      ctx.fillStyle = '#fff';
      ctx.font = '22px system-ui, sans-serif';
      ctx.fillText('Press P to resume', 640, 380);
    }
    ctx.restore();
  }

  drawArena(game) {
    const { ctx } = this;
    // Sunset sky.
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, '#2b1d4e');
    sky.addColorStop(0.45, '#7a3b6e');
    sky.addColorStop(0.8, '#e8703f');
    sky.addColorStop(1, '#f7b267');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW_W, GROUND_Y + 4);
    // Low sun with slow rays, and clouds that drift across the sky.
    ctx.save();
    ctx.translate(640, 300);
    ctx.fillStyle = 'rgba(255, 214, 140, 0.18)';
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(96, -14);
      ctx.lineTo(150, 0);
      ctx.lineTo(96, 14);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.arc(640, 300, 64, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 214, 140, 0.35)';
    ctx.beginPath();
    ctx.arc(640, 300, 92, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    for (const [cx, cy, s] of [[220, 120, 1], [980, 90, 1.3], [520, 170, 0.8]]) {
      // Drift with the game clock, wrapping around the screen.
      const drift = ((cx + game.tick * 0.12) % (VIEW_W + 240)) - 120;
      ctx.beginPath();
      ctx.ellipse(drift, cy, 90 * s, 20 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(drift + 52 * s, cy + 8, 55 * s, 15 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Two layers of distant hills for depth.
    ctx.fillStyle = '#5d3568';
    ctx.beginPath();
    ctx.moveTo(0, 430);
    ctx.quadraticCurveTo(360, 350, 700, 420);
    ctx.quadraticCurveTo(1020, 480, 1280, 400);
    ctx.lineTo(1280, GROUND_Y);
    ctx.lineTo(0, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#4a2b5e';
    ctx.beginPath();
    ctx.moveTo(0, 470);
    ctx.quadraticCurveTo(320, 380, 640, 460);
    ctx.quadraticCurveTo(960, 540, 1280, 430);
    ctx.lineTo(1280, GROUND_Y);
    ctx.lineTo(0, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#33244a';
    for (let x = 30; x < VIEW_W; x += 86) {
      const h = 60 + ((x * 7) % 40);
      ctx.beginPath();
      ctx.moveTo(x, GROUND_Y);
      ctx.lineTo(x + 22, GROUND_Y - h);
      ctx.lineTo(x + 44, GROUND_Y);
      ctx.closePath();
      ctx.fill();
    }
    const floor = ctx.createLinearGradient(0, GROUND_Y, 0, VIEW_H);
    floor.addColorStop(0, '#8a6b4f');
    floor.addColorStop(1, '#5d4630');
    ctx.fillStyle = floor;
    ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 160 - 40, GROUND_Y);
      ctx.lineTo(i * 160 - 110, VIEW_H);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y + 46);
    ctx.lineTo(VIEW_W, GROUND_Y + 46);
    ctx.stroke();
    // Grass tufts and stones along the floor edge.
    ctx.strokeStyle = '#6f8f4f';
    ctx.lineWidth = 2;
    for (let x = 60; x < VIEW_W; x += 130) {
      const gx = x + ((x * 13) % 50);
      ctx.beginPath();
      ctx.moveTo(gx, GROUND_Y);
      ctx.lineTo(gx - 5, GROUND_Y - 12);
      ctx.moveTo(gx + 4, GROUND_Y);
      ctx.lineTo(gx + 8, GROUND_Y - 10);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    for (const [sx, sy, sr] of [[300, 640, 7], [760, 668, 9], [1050, 640, 6], [150, 678, 8]]) {
      ctx.beginPath();
      ctx.ellipse(sx, sy, sr, sr * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // The mid-arena platform: vines from above, a mossy wooden plank.
    ctx.strokeStyle = '#5d8f4f';
    ctx.lineWidth = 3;
    for (const vx of [PLATFORM.x + 30, PLATFORM.x + PLATFORM.w - 30]) {
      ctx.beginPath();
      ctx.moveTo(vx, 0);
      ctx.quadraticCurveTo(vx + 12, PLATFORM.y / 2, vx, PLATFORM.y);
      ctx.stroke();
    }
    const plank = ctx.createLinearGradient(0, PLATFORM.y, 0, PLATFORM.y + PLATFORM.h);
    plank.addColorStop(0, '#a9805a');
    plank.addColorStop(1, '#6f4e2e');
    ctx.fillStyle = plank;
    rr(ctx, PLATFORM.x, PLATFORM.y, PLATFORM.w, PLATFORM.h, 7);
    ctx.fill();
    ctx.fillStyle = '#6f8f4f';
    rr(ctx, PLATFORM.x + 4, PLATFORM.y - 2, PLATFORM.w - 8, 6, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(PLATFORM.x + PLATFORM.w / 2, PLATFORM.y + PLATFORM.h + 6, 90, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Torches at both ends, with a warm glow.
    for (const tx of [96, 1184]) {
      const glow = ctx.createRadialGradient(tx, GROUND_Y - 74, 4, tx, GROUND_Y - 74, 64);
      glow.addColorStop(0, 'rgba(255, 180, 80, 0.45)');
      glow.addColorStop(1, 'rgba(255, 180, 80, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(tx - 64, GROUND_Y - 138, 128, 128);
      ctx.fillStyle = '#3a2a1c';
      ctx.fillRect(tx - 4, GROUND_Y - 64, 8, 64);
      const flick = 8 + Math.sin(game.tick * 0.25 + tx) * 3;
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.ellipse(tx, GROUND_Y - 74, 10, 14 + flick * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff7b2f';
      ctx.beginPath();
      ctx.ellipse(tx, GROUND_Y - 70, 5, 8 + flick * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Ambient embers drift through the grove, behind the fighters.
    if (game.particles && game.particles.drawEmbers) game.particles.drawEmbers(ctx);
  }

  drawFighter(f, game) {
    const { ctx } = this;
    const def = f.def;
    const bob = f.state === 'idle' ? Math.sin(f.idlePhase) * 3 : 0;
    const walkBob = f.state === 'walk' ? Math.abs(Math.sin(f.walkPhase)) * 4 : 0;
    // A match winner cheers with a bigger bounce.
    const winBob = f.state === 'win' ? Math.abs(Math.sin(game.tick * 0.12)) * 8 : 0;
    const top = f.y - f.height - bob - walkBob - winBob;
    const cx = f.x;
    // Shadow shrinks as the fighter leaves the floor underfoot.
    const airH = Math.max(0, f.groundY - f.y);
    const shScale = Math.max(0.45, 1 - airH / 260);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(cx, f.groundY + 12, 46 * shScale, 9 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    if (f.state === 'ko') {
      // Fall around the feet, not the head: the loser ends up lying on the floor.
      ctx.translate(cx, f.y);
      ctx.rotate(f.facing * 1.5);
      ctx.scale(f.facing * FIGHTER_SCALE, FIGHTER_SCALE);
      ctx.translate(0, -f.height / FIGHTER_SCALE);
    } else {
      ctx.translate(cx, top);
      ctx.scale(f.facing * FIGHTER_SCALE, FIGHTER_SCALE);
      if (f.state === 'hit') ctx.rotate(-0.12 * f.facing);
    }
    // Hit flash: the victim flares bright for a few frames after a clean hit.
    if (f.state === 'hit' && f.hitTimer > 4) ctx.filter = 'brightness(1.9) saturate(0.6)';
    if (def.id === 'fox') this.drawFox(f, game);
    else this.drawHeron(f, game);
    ctx.restore();
    // Special charge glow.
    if (f.attack && f.attack.key === 'special' && f.attack.frame < f.attack.def.startup) {
      ctx.fillStyle = 'rgba(255, 210, 62, 0.25)';
      ctx.beginPath();
      ctx.arc(cx, f.y - f.height / 2, 70 + f.attack.frame * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Rook the fox: orange brawler, big ears, bushy tail, boxing wraps.
  drawFox(f) {
    const { ctx } = this;
    const def = f.def;
    const punch = f.attack && f.attack.key === 'punch' && f.attack.frame >= f.attack.def.startup;
    const kick = f.attack && f.attack.key === 'kick' && f.attack.frame >= f.attack.def.startup;
    const special = f.attack && f.attack.key === 'special';
    // Tail.
    ctx.fillStyle = def.body;
    ctx.beginPath();
    ctx.moveTo(-18, 96);
    ctx.quadraticCurveTo(-58, 92, -62, 58);
    ctx.quadraticCurveTo(-52, 40, -34, 52);
    ctx.quadraticCurveTo(-24, 68, -14, 76);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(-58, 62);
    ctx.quadraticCurveTo(-64, 52, -54, 48);
    ctx.quadraticCurveTo(-46, 52, -50, 62);
    ctx.closePath();
    ctx.fill();
    // Back leg, front leg.
    ctx.fillStyle = def.dark;
    ctx.fillRect(-16, 96, 12, 30);
    ctx.fillStyle = def.body;
    ctx.fillRect(4, 96, 12, 30);
    if (kick) {
      ctx.fillStyle = def.body;
      ctx.fillRect(14, 84, 52, 13);
      ctx.fillStyle = def.accent;
      ctx.fillRect(60, 82, 12, 17);
    }
    // Body.
    ctx.fillStyle = def.body;
    rr(ctx, -22, 34, 46, 66, 16);
    ctx.fill();
    ctx.fillStyle = def.belly;
    rr(ctx, -12, 48, 26, 48, 12);
    ctx.fill();
    // Back arm / guard arm.
    ctx.fillStyle = def.dark;
    ctx.fillRect(-24, 44, 12, 30);
    // Punching arm.
    ctx.fillStyle = def.body;
    if (punch || special) {
      ctx.fillRect(20, 48, 52, 13);
      ctx.fillStyle = def.accent;
      ctx.beginPath();
      ctx.arc(76, 54, 10, 0, Math.PI * 2);
      ctx.fill();
    } else if (f.state === 'block') {
      ctx.fillRect(16, 38, 12, 34);
      ctx.fillStyle = def.accent;
      ctx.fillRect(14, 36, 16, 8);
    } else {
      ctx.fillRect(18, 46, 12, 32);
    }
    // Head with ears.
    ctx.fillStyle = def.body;
    ctx.beginPath();
    ctx.moveTo(-16, 36);
    ctx.lineTo(-20, 4);
    ctx.lineTo(-4, 22);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(6, 30);
    ctx.lineTo(12, 0);
    ctx.lineTo(22, 26);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = def.belly;
    ctx.beginPath();
    ctx.moveTo(-14, 30);
    ctx.lineTo(-16, 12);
    ctx.lineTo(-6, 22);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(2, 26, 20, 0, Math.PI * 2);
    ctx.fill();
    // Snout, eye, nose.
    ctx.fillStyle = def.belly;
    ctx.beginPath();
    ctx.ellipse(16, 32, 12, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#241505';
    ctx.beginPath();
    ctx.arc(26, 30, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#241505';
    ctx.beginPath();
    ctx.arc(8, 20, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(9, 19, 1.2, 0, Math.PI * 2);
    ctx.fill();
    // Headband.
    ctx.fillStyle = def.accent;
    ctx.fillRect(-18, 12, 40, 6);
    ctx.fillRect(-22, 14, 8, 4);
  }

  // Sable the heron: tall slate-blue swordsman, long beak, reed blade.
  drawHeron(f) {
    const { ctx } = this;
    const def = f.def;
    const punch = f.attack && f.attack.key === 'punch' && f.attack.frame >= f.attack.def.startup;
    const kick = f.attack && f.attack.key === 'kick' && f.attack.frame >= f.attack.def.startup;
    const special = f.attack && f.attack.key === 'special';
    const lunging = (punch || kick || special) && f.attack.frame >= f.attack.def.startup;
    // Long legs.
    ctx.fillStyle = def.dark;
    ctx.fillRect(-12, 108, 9, 42);
    ctx.fillRect(6, 108, 9, 42);
    if (kick) {
      ctx.fillStyle = def.body;
      ctx.fillRect(12, 116, 56, 11);
    }
    // Wing on the back.
    ctx.fillStyle = def.dark;
    ctx.beginPath();
    ctx.moveTo(-16, 52);
    ctx.quadraticCurveTo(-52, 66, -48, 104);
    ctx.quadraticCurveTo(-30, 96, -18, 78);
    ctx.closePath();
    ctx.fill();
    // Body: slim robe.
    ctx.fillStyle = def.body;
    ctx.beginPath();
    ctx.moveTo(-20, 46);
    ctx.quadraticCurveTo(-24, 96, -18, 112);
    ctx.lineTo(16, 112);
    ctx.quadraticCurveTo(22, 96, 18, 46);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = def.belly;
    ctx.beginPath();
    ctx.moveTo(-8, 52);
    ctx.lineTo(10, 52);
    ctx.lineTo(6, 108);
    ctx.lineTo(-6, 108);
    ctx.closePath();
    ctx.fill();
    // Belt.
    ctx.fillStyle = def.accent;
    ctx.fillRect(-21, 84, 40, 6);
    // Sword arm: reed blade.
    ctx.strokeStyle = '#cfe8dd';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (lunging) {
      ctx.moveTo(14, 58);
      ctx.lineTo(96, 52);
    } else if (f.state === 'block') {
      ctx.moveTo(14, 58);
      ctx.lineTo(34, 6);
    } else {
      ctx.moveTo(14, 58);
      ctx.lineTo(52, 96);
    }
    ctx.stroke();
    ctx.strokeStyle = def.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (lunging) {
      ctx.moveTo(14, 58);
      ctx.lineTo(96, 52);
    } else if (f.state === 'block') {
      ctx.moveTo(14, 58);
      ctx.lineTo(34, 6);
    } else {
      ctx.moveTo(14, 58);
      ctx.lineTo(52, 96);
    }
    ctx.stroke();
    // Free wing-arm.
    ctx.fillStyle = def.body;
    if (punch) {
      ctx.fillRect(16, 56, 52, 10);
    } else {
      ctx.fillRect(14, 54, 10, 34);
    }
    // Head, crest, long beak.
    ctx.fillStyle = def.body;
    ctx.beginPath();
    ctx.arc(0, 28, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = def.dark;
    ctx.beginPath();
    ctx.moveTo(-6, 14);
    ctx.quadraticCurveTo(-26, 2, -34, 12);
    ctx.quadraticCurveTo(-18, 12, -8, 18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = def.accent;
    ctx.beginPath();
    ctx.moveTo(-2, 12);
    ctx.lineTo(8, -6);
    ctx.lineTo(12, 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f2b705';
    ctx.beginPath();
    ctx.moveTo(14, 24);
    ctx.lineTo(48, 30);
    ctx.lineTo(14, 34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#241505';
    ctx.beginPath();
    ctx.arc(6, 24, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(7, 23, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }

  drawParticles(game) {
    if (game.particles && game.particles.drawFx) game.particles.drawFx(this.ctx);
  }

  drawHud(game) {
    const { ctx } = this;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    this.healthBar(game.p1, 48, 28, false);
    this.healthBar(game.p2, VIEW_W - 48, 28, true);
    // Combo callouts under each health bar.
    this.comboCallout(game, game.p1, 48, false);
    this.comboCallout(game, game.p2, VIEW_W - 48, true);
    // Timer, pulsing red when it runs low.
    const lowTime = game.state === 'fight' && game.timer <= 10;
    const timerR = lowTime ? 34 + Math.sin(game.tick * 0.3) * 3 : 34;
    ctx.fillStyle = '#1c1428';
    ctx.beginPath();
    ctx.arc(640, 52, timerR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = lowTime ? '#ff5a3c' : '#ffd23e';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = lowTime ? '#ff8a70' : '#fff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(Math.max(0, Math.ceil(game.timer))), 640, 62);
    // Round pips under the timer.
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = '#ffd23e';
    ctx.fillText(`ROUND ${game.round}`, 640, 108);
    this.roundPips(game.p1, 600, 122);
    this.roundPips(game.p2, 680, 122);
    // Meter bars.
    this.meterBar(game.p1, 48, 74, false);
    this.meterBar(game.p2, VIEW_W - 48, 74, true);
    // Move hint line.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('P1: A/D move · W jump (×2) · S block · F punch · G kick · H special      P2: ←/→ move · ↑ jump (×2) · ↓ block · K punch · L kick · ; special', 640, VIEW_H - 12);
  }

  comboCallout(game, f, x, right) {
    const { ctx } = this;
    const key = f === game.p1 ? 'p1' : 'p2';
    const c = game.combo && game.combo[key];
    if (!c || c.count < 2) return;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = right ? 'right' : 'left';
    ctx.fillStyle = '#ffd23e';
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 8;
    ctx.fillText(`${c.count} HITS!`, right ? x : x, 138);
    ctx.shadowBlur = 0;
  }

  healthBar(f, x, y, right) {
    const { ctx } = this;
    const w = 480;
    const h = 26;
    const bx = right ? x - w : x;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, bx - 3, y - 3, w + 6, h + 6, 6);
    ctx.fill();
    ctx.fillStyle = '#3a1520';
    rr(ctx, bx, y, w, h, 4);
    ctx.fill();
    // Ghost bar: white damage that drains a beat after the real bar.
    const ghostFrac = Math.max(0, (f.displayHp ?? f.hp) / MAX_HP);
    const gw = Math.max(0, (w - 4) * ghostFrac);
    if (gw > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      if (right) rr(ctx, bx + w - 2 - gw, y + 2, gw, h - 4, 3);
      else rr(ctx, bx + 2, y + 2, gw, h - 4, 3);
      ctx.fill();
    }
    const frac = Math.max(0, f.hp / MAX_HP);
    const grad = ctx.createLinearGradient(bx, 0, bx + w, 0);
    grad.addColorStop(0, '#ffe14d');
    grad.addColorStop(1, '#ff5a3c');
    ctx.fillStyle = grad;
    const fw = Math.max(0, (w - 4) * frac);
    if (right) rr(ctx, bx + w - 2 - fw, y + 2, fw, h - 4, 3);
    else rr(ctx, bx + 2, y + 2, fw, h - 4, 3);
    ctx.fill();
    // Low-health flash.
    if (frac < 0.25 && Math.floor(Date.now() / 300) % 2 === 0) {
      ctx.fillStyle = 'rgba(255,60,60,0.35)';
      rr(ctx, bx, y, w, h, 4);
      ctx.fill();
    }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = right ? 'right' : 'left';
    ctx.fillText(`${f.def.name} — ${f.def.title}`, right ? bx + w : bx, y + h + 20);
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = right ? 'left' : 'right';
    ctx.fillText(`${Math.ceil(f.hp)}`, right ? bx - 10 : bx + w + 10, y + 20);
  }

  meterBar(f, x, y, right) {
    const { ctx } = this;
    const w = 240;
    const h = 10;
    const bx = right ? x - w : x;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, bx - 2, y - 2, w + 4, h + 4, 5);
    ctx.fill();
    ctx.fillStyle = '#12303a';
    rr(ctx, bx, y, w, h, 4);
    ctx.fill();
    const frac = f.meter / MAX_METER;
    const ready = f.meter >= 50;
    ctx.fillStyle = ready ? '#ffd23e' : (frac >= 0.5 ? '#7fe3c3' : '#4d9db8');
    if (frac > 0) {
      if (ready) {
        ctx.shadowColor = 'rgba(255, 210, 62, 0.9)';
        ctx.shadowBlur = 10 + Math.sin(Date.now() / 120) * 4;
      }
      if (right) rr(ctx, bx + w - frac * w, y, frac * w, h, 4);
      else rr(ctx, bx, y, frac * w, h, 4);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.fillStyle = ready ? '#ffd23e' : 'rgba(255,255,255,0.8)';
    ctx.font = ready ? 'bold 12px system-ui, sans-serif' : '11px system-ui, sans-serif';
    ctx.textAlign = right ? 'right' : 'left';
    ctx.fillText(ready ? 'SPECIAL READY!' : 'METER', right ? bx + w : bx, y + h + 12);
  }

  roundPips(f, x, y) {
    const { ctx } = this;
    for (let i = 0; i < 2; i++) {
      ctx.fillStyle = i < f.roundsWon ? '#ffd23e' : 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(x + i * 18, y, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawAnnouncement(game) {
    const { ctx } = this;
    if (!game.banner) return;
    const t = game.banner;
    ctx.textAlign = 'center';
    if (t.kind === 'winner') {
      ctx.fillStyle = 'rgba(20,10,30,0.72)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 84px system-ui, sans-serif';
      ctx.fillText(t.title, 640, 300);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.fillText(t.sub, 640, 356);
      ctx.font = '20px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillText(t.hint, 640, 410);
      return;
    }
    const scale = t.big ? 1 : 0.9;
    ctx.save();
    ctx.translate(640, 300);
    ctx.scale(scale, scale);
    ctx.fillStyle = t.color || '#ffd23e';
    ctx.font = 'bold 76px system-ui, sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 18;
    ctx.fillText(t.title, 0, 0);
    ctx.restore();
    if (t.sub) {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.fillText(t.sub, 640, 352);
    }
  }
}
