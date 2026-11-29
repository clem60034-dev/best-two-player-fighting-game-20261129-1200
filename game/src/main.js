// Ember Grove Clash — the game loop: states, rounds, hits and sparks.
// One file, one job: run the match from title screen to winner screen.

import { FIGHTER_DEFS, GROUND_Y, MAX_HP, ROUND_TIME, ROUNDS_TO_WIN, VIEW_H, VIEW_W } from './config.js';
import { Fighter, resolveAttack } from './fighters.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';

const $ = (id) => document.getElementById(id);

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);
    this.input = new Input();
    this.sfx = new SoundBank();
    this.p1 = new Fighter(FIGHTER_DEFS.fox, 420, 1);
    this.p2 = new Fighter(FIGHTER_DEFS.heron, 860, -1);
    this.particles = [];
    this.tick = 0;
    this.timer = ROUND_TIME;
    this.timerAcc = 0;
    this.round = 1;
    this.state = 'title'; // title | intro | fight | roundEnd | matchEnd
    this.stateT = 0;
    this.hitstop = 0;
    this.banner = null;
    this.winner = null;
    this.frozen = false; // screenshot mode: hold a pose, never advance
    this.shot = new URLSearchParams(location.search).get('shot');
    this.setupDom();
    this.applyShotPreset();
    requestAnimationFrame((t) => this.loop(t));
  }

  setupDom() {
    const start = $('start-btn');
    if (start) start.addEventListener('click', () => this.startMatch());
    const rematch = $('rematch-btn');
    if (rematch) rematch.addEventListener('click', () => this.startMatch());
    const cpu = $('cpu-btn');
    if (cpu) cpu.addEventListener('click', () => this.toggleCpu());
    const mute = $('mute-btn');
    if (mute) mute.addEventListener('click', () => this.toggleMute());
    document.querySelectorAll('[data-player][data-action]').forEach((b) => this.input.bindPadButton(b));
    this.input.onAnyKey = () => {
      this.sfx.ensure();
      if (this.state === 'title') this.startMatch();
    };
    this.input.onRematch = () => { if (this.state === 'matchEnd') this.startMatch(); };
    this.input.onToggleCpu = () => this.toggleCpu();
    this.input.onToggleMute = () => this.toggleMute();
  }

  toggleCpu() {
    this.input.cpuP2 = !this.input.cpuP2;
    const btn = $('cpu-btn');
    if (btn) btn.textContent = this.input.cpuP2 ? 'P2: CPU ✓' : 'P2: CPU';
    const tag = $('cpu-tag');
    if (tag) tag.textContent = this.input.cpuP2 ? 'CPU controls Sable' : '';
  }

  toggleMute() {
    const muted = this.sfx.toggleMute();
    const btn = $('mute-btn');
    if (btn) btn.textContent = muted ? 'Sound: off' : 'Sound: on';
  }

  // Screenshot presets (?shot=1|2|3): freeze a readable, dramatic moment.
  applyShotPreset() {
    if (!this.shot) return;
    this.state = 'fight';
    this.frozen = true;
    this.sfx.ensure = () => {};
    if (this.shot === '1') {
      // Mid-fight: both hurt, Rook's punch landing with sparks.
      this.p1.x = 560; this.p2.x = 660;
      this.p1.hp = 64; this.p2.hp = 47;
      this.p1.meter = 62; this.p2.meter = 38;
      this.p1.startAttack('punch');
      this.p1.attack.frame = 5;
      this.p2.state = 'hit'; this.p2.hitTimer = 99;
      this.spawnSparks(640, GROUND_Y - 90, '#ffd23e', 14);
      this.spawnSparks(640, GROUND_Y - 90, '#ff7b2f', 8);
      this.particles.push({ kind: 'text', x: 660, y: GROUND_Y - 180, size: 26, life: 20, maxLife: 24, color: '#ffd23e', text: '6!' });
      this.round = 1;
      this.timer = 42;
    } else if (this.shot === '2') {
      // Special landing: Sable's reed-blade special, big burst, Rook reeling.
      this.p1.x = 700; this.p2.x = 560;
      this.p1.hp = 31; this.p2.hp = 58;
      this.p1.meter = 12; this.p2.meter = 74;
      this.p2.startAttack('special');
      this.p2.attack.frame = 15;
      this.p1.state = 'hit'; this.p1.hitTimer = 99;
      this.spawnSparks(690, GROUND_Y - 100, '#7fe3c3', 18);
      this.spawnSparks(690, GROUND_Y - 100, '#ffd23e', 10);
      this.spawnSparks(640, GROUND_Y - 120, '#7fe3c3', 10);
      this.spawnSparks(640, GROUND_Y - 120, '#ffffff', 6);
      this.particles.push({ kind: 'ring', x: 690, y: GROUND_Y - 100, size: 60, life: 25, maxLife: 99, color: '#7fe3c3' });
      this.particles.push({ kind: 'ring', x: 690, y: GROUND_Y - 100, size: 40, life: 15, maxLife: 99, color: '#ffd23e' });
      this.particles.push({ kind: 'text', x: 690, y: GROUND_Y - 190, size: 26, life: 99, maxLife: 99, color: '#ffd23e', text: '16!' });
      this.round = 2;
      this.timer = 27;
    } else if (this.shot === '3') {
      // Winner screen: Rook takes the match, Sable down.
      this.state = 'matchEnd';
      this.winner = this.p1;
      this.p1.roundsWon = 2;
      this.p2.roundsWon = 1;
      this.p1.state = 'win';
      this.p2.state = 'ko';
      this.p2.hp = 0;
      this.p1.hp = 38;
      this.p2.x = 880;
      this.p1.x = 560;
      this.banner = {
        kind: 'winner',
        title: 'ROOK WINS!',
        sub: 'Rook the Fox Brawler takes the match 2 – 1',
        hint: 'Press R or click Rematch to fight again',
      };
      const rematch = $('rematch-btn');
      if (rematch) rematch.hidden = false;
    }
    const overlay = $('title-overlay');
    if (overlay) overlay.hidden = true;
  }

  startMatch() {
    this.sfx.ensure();
    this.sfx.jingle();
    this.p1.roundsWon = 0;
    this.p2.roundsWon = 0;
    this.round = 1;
    this.startRound();
    const overlay = $('title-overlay');
    if (overlay) overlay.hidden = true;
    const rematch = $('rematch-btn');
    if (rematch) rematch.hidden = true;
  }

  startRound() {
    this.p1.reset(420, 1);
    this.p2.reset(860, -1);
    this.timer = ROUND_TIME;
    this.timerAcc = 0;
    this.particles = [];
    this.state = 'intro';
    this.stateT = 0;
    this.banner = { kind: 'big', title: `ROUND ${this.round}`, sub: `${this.p1.def.name} vs ${this.p2.def.name}`, big: true };
    this.sfx.roundCall();
  }

  endRound(winner, reason) {
    this.winner = winner;
    if (winner) winner.roundsWon += 1;
    this.state = 'roundEnd';
    this.stateT = 0;
    this.sfx.ko();
    this.renderer.addShake(14);
    if (winner) winner.state = 'win';
    const loser = winner === this.p1 ? this.p2 : this.p1;
    if (loser.hp <= 0) loser.state = 'ko';
    this.banner = {
      kind: 'big',
      title: reason === 'time' ? 'TIME UP!' : 'K.O.!',
      sub: winner ? `${winner.def.name} takes round ${this.round}` : 'Draw round',
      color: '#ff5a3c',
      big: true,
    };
  }

  endMatch() {
    this.state = 'matchEnd';
    this.stateT = 0;
    this.banner = {
      kind: 'winner',
      title: `${this.winner.def.name.toUpperCase()} WINS!`,
      sub: `${this.winner.def.name} ${this.winner.def.title} takes the match ${this.winner.roundsWon} – ${this.winner === this.p1 ? this.p2.roundsWon : this.p1.roundsWon}`,
      hint: 'Press R or click Rematch to fight again',
    };
    const rematch = $('rematch-btn');
    if (rematch) rematch.hidden = false;
  }

  spawnSparks(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 2 + Math.random() * 6;
      this.particles.push({
        kind: 'spark', x, y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1,
        size: 8 + Math.random() * 14, rot: Math.random() * Math.PI,
        life: 14 + Math.random() * 10, maxLife: 24, color,
      });
    }
  }

  spawnDamageNumber(x, y, amount, blocked) {
    this.particles.push({
      kind: 'text', x, y: y - 40, vx: 0, vy: -1.2,
      size: blocked ? 18 : 24, life: 30, maxLife: 30,
      color: blocked ? '#9fb6c9' : '#ffd23e',
      text: blocked ? 'BLOCK' : `${amount}!`,
    });
  }

  updateFight(dt) {
    const keys = this.input.read();
    let p2keys = keys.p2;
    if (this.input.cpuP2) p2keys = this.p2.cpuInput(this.p1, this.tick);
    // Attacks are edge-triggered inside read(); route them now.
    this.tryAttacks(keys.p1, this.p1);
    this.tryAttacks(p2keys, this.p2);
    this.p1.update(keys.p1, this.p2);
    this.p2.update(p2keys, this.p1);
    // Push fighters apart when their bodies overlap.
    const minDist = (this.p1.width + this.p2.width) / 2 - 4;
    const overlap = minDist - Math.abs(this.p1.x - this.p2.x);
    if (overlap > 0 && this.p1.onGround && this.p2.onGround) {
      const dir = this.p1.x < this.p2.x ? -1 : 1;
      this.p1.x += dir * overlap / 2;
      this.p2.x -= dir * overlap / 2;
    }
    // Resolve hits.
    for (const [att, vic] of [[this.p1, this.p2], [this.p2, this.p1]]) {
      const result = resolveAttack(att, vic);
      if (result === 'hit') {
        this.hitstop = att.attack.def.hitstop;
        this.renderer.addShake(6);
        this.sfx.punch();
        this.spawnSparks(vic.x, vic.y - vic.height * 0.6, '#ffd23e', 12);
        this.spawnSparks(vic.x, vic.y - vic.height * 0.6, '#ff7b2f', 6);
        this.spawnDamageNumber(vic.x, vic.y - vic.height, att.attack.def.damage, false);
      } else if (result === 'blocked') {
        this.hitstop = 3;
        this.sfx.block();
        this.spawnSparks(vic.x, vic.y - vic.height * 0.6, '#9fb6c9', 8);
        this.spawnDamageNumber(vic.x, vic.y - vic.height, 0, true);
      }
    }
    // Round timer.
    this.timerAcc += dt;
    if (this.timerAcc >= 1) {
      this.timerAcc -= 1;
      this.timer -= 1;
      if (this.timer <= 0) {
        const winner = this.p1.hp === this.p2.hp ? null : this.p1.hp > this.p2.hp ? this.p1 : this.p2;
        this.endRound(winner, 'time');
        return;
      }
    }
    if (this.p1.hp <= 0 || this.p2.hp <= 0) {
      this.endRound(this.p1.hp <= 0 ? this.p2 : this.p1, 'ko');
    }
  }

  tryAttacks(keys, fighter) {
    if (keys.special && fighter.startAttack('special')) this.sfx.special();
    else if (keys.kick && fighter.startAttack('kick')) this.sfx.whiff();
    else if (keys.punch && fighter.startAttack('punch')) this.sfx.whiff();
  }

  update(dt) {
    this.tick += 1;
    if (this.frozen) {
      // Screenshot mode: keep particles visible, advance nothing else.
      return;
    }
    if (this.hitstop > 0) {
      this.hitstop -= 1;
      return;
    }
    this.updateParticles(dt);
    this.stateT += 1;
    if (this.state === 'title') {
      // Idle demo behind the title: the two fighters square up.
      this.p1.update({ left: false, right: false, jump: false, block: false }, this.p2);
      this.p2.update({ left: false, right: false, jump: false, block: false }, this.p1);
      return;
    }
    if (this.state === 'intro') {
      if (this.stateT === 55) {
        this.banner = { kind: 'big', title: 'FIGHT!', color: '#ffd23e', big: true };
        this.sfx.roundCall();
      }
      if (this.stateT >= 80) {
        this.state = 'fight';
        this.banner = null;
        this.stateT = 0;
      }
      return;
    }
    if (this.state === 'fight') {
      this.updateFight(dt);
      return;
    }
    if (this.state === 'roundEnd') {
      if (this.stateT >= 110) {
        if (this.winner && this.winner.roundsWon >= ROUNDS_TO_WIN) this.endMatch();
        else {
          this.round += 1;
          this.startRound();
        }
      }
      return;
    }
    if (this.state === 'matchEnd') {
      // Winner idles; loser stays down.
      return;
    }
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.life -= 1;
      if (p.vx !== undefined) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.25;
      }
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  loop(t) {
    const dt = 1 / 60;
    this.update(dt);
    this.renderer.draw(this);
    requestAnimationFrame((nt) => this.loop(nt));
  }
}

const canvas = $('game');
if (canvas) {
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  // Debug hook for automated play-tests; the game never reads it.
  window.__game = new Game(canvas);
}
