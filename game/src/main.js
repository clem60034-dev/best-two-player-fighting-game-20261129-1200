// Ember Grove Clash — the game loop: states, rounds, hits and sparks.
// One file, one job: run the match from title screen to winner screen.

import { COMBO_WINDOW, FIGHTER_DEFS, GROUND_Y, MAX_HP, PLATFORM, ROUND_TIME, ROUNDS_TO_WIN, VIEW_H, VIEW_W } from './config.js';
import { Fighter, resolveAttack } from './fighters.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { Particles } from './particles.js';

const $ = (id) => document.getElementById(id);

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);
    this.input = new Input();
    this.sfx = new SoundBank();
    this.p1 = new Fighter(FIGHTER_DEFS.fox, 420, 1);
    this.p2 = new Fighter(FIGHTER_DEFS.heron, 860, -1);
    this.particles = new Particles();
    this.particles.seedEmbers();
    this.tick = 0;
    this.timer = ROUND_TIME;
    this.timerAcc = 0;
    this.round = 1;
    this.state = 'title'; // title | intro | fight | roundEnd | matchEnd
    this.stateT = 0;
    this.hitstop = 0;
    this.slowmo = 0; // KO slow-motion frames remaining
    this.flash = 0; // white impact flash, 0..1
    this.paused = false;
    this.banner = null;
    this.winner = null;
    this.frozen = false; // screenshot mode: hold a pose, never advance
    this.combo = { p1: { count: 0, timer: 0 }, p2: { count: 0, timer: 0 } };
    this.shot = new URLSearchParams(location.search).get('shot');
    this.setupDom();
    this.applyShotPreset();
    requestAnimationFrame((t) => this.loop(t));
  }

  setupDom() {
    const start = $('start-btn');
    if (start) start.addEventListener('click', () => { this.sfx.ensure(); this.sfx.click(); this.startMatch(); });
    const rematch = $('rematch-btn');
    if (rematch) rematch.addEventListener('click', () => { this.sfx.click(); this.startMatch(); });
    const rematch2 = $('rematch-btn2');
    if (rematch2) rematch2.addEventListener('click', () => { this.sfx.click(); this.startMatch(); });
    const cpu = $('cpu-btn');
    if (cpu) cpu.addEventListener('click', () => { this.sfx.click(); this.toggleCpu(); });
    const mute = $('mute-btn');
    if (mute) mute.addEventListener('click', () => { this.sfx.ensure(); this.sfx.click(); this.toggleMute(); });
    document.querySelectorAll('[data-player][data-action]').forEach((b) => {
      this.input.bindPadButton(b);
      b.addEventListener('click', () => { this.sfx.ensure(); this.sfx.click(); });
    });
    this.specialBtn = {
      p1: document.querySelector('[data-player="p1"][data-action="special"]'),
      p2: document.querySelector('[data-player="p2"][data-action="special"]'),
    };
    this.input.onAnyKey = () => {
      this.sfx.ensure();
      if (this.state === 'title') this.startMatch();
    };
    this.input.onRematch = () => { if (this.state === 'matchEnd') this.startMatch(); };
    this.input.onToggleCpu = () => this.toggleCpu();
    this.input.onToggleMute = () => this.toggleMute();
    this.input.onTogglePause = () => this.togglePause();
  }

  togglePause() {
    if (!['fight', 'intro', 'roundEnd'].includes(this.state)) return;
    this.paused = !this.paused;
  }

  // Gold glow on a pad Special button the moment its meter can pay for it.
  syncSpecialButtons() {
    for (const [key, f] of [['p1', this.p1], ['p2', this.p2]]) {
      const btn = this.specialBtn[key];
      if (btn) btn.classList.toggle('ready', f.meter >= 50);
    }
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
    this.particles.seedEmbers();
    if (this.shot === '1') {
      // Cover shot: Rook dives off the platform with an air punch at Sable.
      this.p1.x = 600; this.p1.y = PLATFORM.y - 60;
      this.p2.x = 690; this.p2.y = GROUND_Y;
      this.p1.hp = 64; this.p2.hp = 47;
      this.p1.meter = 62; this.p2.meter = 38;
      this.p1.displayHp = 64; this.p2.displayHp = 58;
      this.combo.p1.count = 3; this.combo.p1.timer = 40;
      this.p1.startAttack('punch');
      this.p1.attack.frame = 5;
      this.p2.state = 'hit'; this.p2.hitTimer = 3;
      this.particles.spawnSparks(665, GROUND_Y - 110, '#ffd23e', 16, 1.5);
      this.particles.spawnSparks(665, GROUND_Y - 110, '#ff7b2f', 10, 1.5);
      this.particles.spawnFlash(665, GROUND_Y - 110, 52);
      this.particles.spawnDamageNumber(690, GROUND_Y - 190, '6!', '#ffd23e', 26);
      this.round = 1;
      this.timer = 42;
    } else if (this.shot === '2') {
      // Special landing: Sable's reed-blade special, big burst, Rook reeling.
      this.p1.x = 700; this.p2.x = 560;
      this.p1.hp = 31; this.p2.hp = 58;
      this.p1.meter = 12; this.p2.meter = 74;
      this.p1.displayHp = 44; this.p2.displayHp = 58;
      this.p2.startAttack('special');
      this.p2.attack.frame = 15;
      this.p1.state = 'hit'; this.p1.hitTimer = 3;
      this.particles.spawnSparks(690, GROUND_Y - 100, '#7fe3c3', 22, 1.6);
      this.particles.spawnSparks(690, GROUND_Y - 100, '#ffd23e', 12, 1.6);
      this.particles.spawnSparks(640, GROUND_Y - 120, '#7fe3c3', 12, 1.6);
      this.particles.spawnSparks(640, GROUND_Y - 120, '#ffffff', 8, 1.6);
      this.particles.spawnRing(690, GROUND_Y - 100, '#7fe3c3', 84);
      this.particles.spawnRing(690, GROUND_Y - 100, '#ffd23e', 56);
      this.particles.spawnFlash(690, GROUND_Y - 100, 64);
      this.particles.spawnDamageNumber(690, GROUND_Y - 190, '16!', '#ffd23e', 26);
      this.round = 2;
      this.timer = 27;
    } else if (this.shot === '3') {
      // Winner screen: Rook takes the match, Sable down, embers celebrating.
      this.state = 'matchEnd';
      this.winner = this.p1;
      this.p1.roundsWon = 2;
      this.p2.roundsWon = 1;
      this.p1.state = 'win';
      this.p2.state = 'ko';
      this.p2.hp = 0;
      this.p2.displayHp = 0;
      this.p1.hp = 38;
      this.p2.x = 880;
      this.p1.x = 560;
      this.particles.spawnCelebration(640, 300, 60);
      this.banner = {
        kind: 'winner',
        title: 'ROOK WINS!',
        sub: 'Rook the Fox Brawler takes the match 2 – 1',
        hint: 'Press R or click Rematch to fight again',
      };
      const rematch = $('rematch-btn');
      if (rematch) rematch.hidden = false;
      const overlay = $('winner-overlay');
      if (overlay) overlay.hidden = false;
    }
    // Frozen shots still want particles mid-flight: advance them a few steps
    // so rings and flashes show at size instead of at their spawn point.
    for (let i = 0; i < 4; i++) this.particles.update();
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
    const winnerOverlay = $('winner-overlay');
    if (winnerOverlay) winnerOverlay.hidden = true;
  }

  startRound() {
    this.p1.reset(420, 1);
    this.p2.reset(860, -1);
    this.timer = ROUND_TIME;
    this.timerAcc = 0;
    this.particles.fx = [];
    this.combo = { p1: { count: 0, timer: 0 }, p2: { count: 0, timer: 0 } };
    this.flash = 0;
    this.slowmo = 0;
    this.state = 'intro';
    this.stateT = 0;
    const finalRound = this.p1.roundsWon === ROUNDS_TO_WIN - 1 || this.p2.roundsWon === ROUNDS_TO_WIN - 1;
    this.banner = { kind: 'big', title: finalRound ? 'FINAL ROUND' : `ROUND ${this.round}`, sub: `${this.p1.def.name} vs ${this.p2.def.name}`, big: true };
    this.sfx.roundCall();
  }

  endRound(winner, reason) {
    this.winner = winner;
    if (winner) winner.roundsWon += 1;
    this.state = 'roundEnd';
    this.stateT = 0;
    this.sfx.ko();
    this.renderer.addShake(18);
    // KO slow-motion + white flash so the finishing blow lands on screen.
    this.slowmo = 36;
    this.flash = 1;
    if (winner) winner.state = 'win';
    const loser = winner === this.p1 ? this.p2 : this.p1;
    if (loser.hp <= 0) loser.state = 'ko';
    else { loser.state = 'hit'; loser.hitTimer = 40; }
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
    this.sfx.fanfare();
    this.particles.spawnCelebration(this.winner.x, GROUND_Y - 160, 60);
    this.particles.spawnCelebration(640, 240, 40);
    this.banner = {
      kind: 'winner',
      title: `${this.winner.def.name.toUpperCase()} WINS!`,
      sub: `${this.winner.def.name} ${this.winner.def.title} takes the match ${this.winner.roundsWon} – ${this.winner === this.p1 ? this.p2.roundsWon : this.p1.roundsWon}`,
      hint: 'Press R or click Fight again to play again',
    };
    const rematch = $('rematch-btn');
    if (rematch) rematch.hidden = false;
    const overlay = $('winner-overlay');
    if (overlay) overlay.hidden = false;
  }

  updateFight(dt) {
    const keys = this.input.read();
    let p2keys = keys.p2;
    if (this.input.cpuP2) p2keys = this.p2.cpuInput(this.p1, this.tick, this.round);
    // Attacks are edge-triggered inside read(); route them now.
    this.tryAttacks(keys.p1, this.p1);
    this.tryAttacks(p2keys, this.p2);
    this.p1.update(keys.p1, this.p2);
    this.p2.update(p2keys, this.p1);
    // Landing and walking kick up dust.
    for (const f of [this.p1, this.p2]) {
      if (f.justLanded) {
        this.particles.spawnDust(f.x, GROUND_Y, 8);
        f.justLanded = false;
      } else if (f.state === 'walk' && this.tick % 18 === 0) {
        this.particles.spawnDust(f.x, GROUND_Y, 2);
      }
    }
    // Push fighters apart when their bodies overlap.
    const minDist = (this.p1.width + this.p2.width) / 2 - 4;
    const overlap = minDist - Math.abs(this.p1.x - this.p2.x);
    if (overlap > 0 && this.p1.onGround && this.p2.onGround) {
      const dir = this.p1.x < this.p2.x ? -1 : 1;
      this.p1.x += dir * overlap / 2;
      this.p2.x -= dir * overlap / 2;
    }
    // Resolve hits.
    for (const [att, vic, key] of [[this.p1, this.p2, 'p1'], [this.p2, this.p1, 'p2']]) {
      const result = resolveAttack(att, vic);
      if (result === 'hit') {
        this.hitstop = att.attack.def.hitstop;
        const isSpecial = att.attack.key === 'special';
        this.renderer.addShake(isSpecial ? 12 : 8);
        this.sfx.punch();
        const hx = vic.x;
        const hy = vic.y - vic.height * 0.6;
        this.particles.spawnSparks(hx, hy, '#ffd23e', 16, 1.5);
        this.particles.spawnSparks(hx, hy, '#ff7b2f', 10, 1.5);
        this.particles.spawnFlash(hx, hy, isSpecial ? 64 : 46);
        if (isSpecial) this.particles.spawnRing(hx, hy, '#7fe3c3', 84);
        this.particles.spawnDamageNumber(hx, vic.y - vic.height - 40, `${att.attack.def.damage}!`, '#ffd23e', 26);
        // Combo: hits chained within the window count up and pay bonus meter.
        const c = this.combo[key];
        c.count += 1;
        c.timer = COMBO_WINDOW;
        if (c.count >= 2) {
          att.meter = Math.min(100, att.meter + 4);
          this.sfx.comboBlip(c.count);
          this.particles.spawnComboText(att.x, att.y - att.height - 64, `${c.count} HITS!`);
        }
      } else if (result === 'blocked') {
        this.hitstop = 3;
        this.sfx.block();
        this.particles.spawnSparks(vic.x, vic.y - vic.height * 0.6, '#9fb6c9', 8, 1);
        this.particles.spawnDamageNumber(vic.x, vic.y - vic.height - 40, 'BLOCK', '#9fb6c9', 18);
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
    if (this.frozen) {
      // Screenshot mode: keep particles visible, advance nothing else.
      return;
    }
    if (this.hitstop > 0) {
      this.hitstop -= 1;
      return;
    }
    // Ghost health bars chase real health; combo windows tick down.
    for (const f of [this.p1, this.p2]) {
      f.displayHp += (f.hp - f.displayHp) * 0.06;
      if (Math.abs(f.displayHp - f.hp) < 0.5) f.displayHp = f.hp;
    }
    for (const c of [this.combo.p1, this.combo.p2]) {
      if (c.timer > 0) {
        c.timer -= 1;
        if (c.timer === 0) c.count = 0;
      }
    }
    if (this.flash > 0) this.flash = Math.max(0, this.flash - 0.05);
    this.syncSpecialButtons();
    this.particles.update();
    // During slow-motion the world advances at a third of its speed, so the
    // state clock counts triple to keep round timing in wall-clock time.
    this.stateT += this.slowmo > 0 ? 3 : 1;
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

  loop(t) {
    const dt = 1 / 60;
    this.tick += 1;
    if (!this.paused) {
      if (this.slowmo > 0) {
        // KO slow-motion: the world advances at a third of its speed.
        this.slowmo -= 1;
        if (this.tick % 3 === 0) this.update(dt);
      } else {
        this.update(dt);
      }
    }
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
