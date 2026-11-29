// Ember Grove Clash — the fighters: physics, states and combat.
// One file, one job: what a fighter is and what a fighter can do.

import { ARENA_LEFT, ARENA_RIGHT, GROUND_Y, MAX_HP, MAX_METER, MOVES, PLATFORM } from './config.js';

const GRAVITY = 0.85;

export class Fighter {
  constructor(def, x, facing) {
    this.def = def;
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing; // 1 faces right, -1 faces left
    this.hp = MAX_HP;
    this.meter = 25;
    this.state = 'idle'; // idle | walk | jump | attack | block | hit | ko | win
    this.attack = null; // { key, def, frame, hitDone }
    this.attackCooldown = 0;
    this.hitTimer = 0;
    this.blocking = false;
    this.onGround = true;
    this.groundY = GROUND_Y; // floor currently underfoot: ground or platform
    this.airJumps = 0; // double jump: one extra jump per airtime
    this.walkPhase = 0;
    this.idlePhase = Math.random() * 10;
    this.roundsWon = 0;
    this.lastMoveName = '';
    this.justLanded = false;
    // Health shown by the ghost bar: it chases hp so damage reads in two stages.
    this.displayHp = MAX_HP;
  }

  get width() { return this.def.width; }
  get height() { return this.def.height; }

  get busy() {
    return this.state === 'attack' || this.state === 'hit' || this.state === 'ko';
  }

  reset(x, facing) {
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.hp = MAX_HP;
    this.meter = 25;
    this.state = 'idle';
    this.attack = null;
    this.attackCooldown = 0;
    this.hitTimer = 0;
    this.blocking = false;
    this.onGround = true;
    this.groundY = GROUND_Y;
    this.airJumps = 0;
    this.lastMoveName = '';
    this.justLanded = false;
    this.displayHp = MAX_HP;
  }

  startAttack(key) {
    const def = MOVES[key];
    if (!def) return false;
    if (this.busy || this.attackCooldown > 0) return false;
    if (def.meterCost > 0 && this.meter < def.meterCost) return false;
    this.meter = Math.max(0, this.meter - def.meterCost);
    this.attack = { key, def, frame: 0, hitDone: false };
    this.state = 'attack';
    // Air attacks keep a little of the fighter's drift instead of freezing.
    if (!this.onGround) this.vx *= 0.5;
    else this.vx = 0;
    this.lastMoveName = def.name;
    return true;
  }

  // Returns a hitbox while the attack is in its active frames, else null.
  attackHitbox() {
    if (!this.attack) return null;
    const { def, frame } = this.attack;
    if (frame < def.startup || frame >= def.startup + def.active) return null;
    const reach = def.range + this.def.reachBonus;
    const front = this.x + (this.facing * this.width) / 2;
    return {
      x: this.facing === 1 ? front : front - reach,
      y: this.y - this.height - 6,
      w: reach,
      h: this.height * 0.72,
      def,
      key: this.attack.key,
    };
  }

  hurtbox() {
    return {
      x: this.x - this.width / 2,
      y: this.y - this.height,
      w: this.width,
      h: this.height,
    };
  }

  takeHit(def, fromX) {
    if (this.state === 'ko') return 0;
    const dir = this.x < fromX ? -1 : 1;
    if (this.blocking && this.onGround) {
      this.hp = Math.max(0, this.hp - 1); // chip damage through a block
      this.vx = dir * 2;
      this.hitTimer = 6;
      this.state = 'hit';
      return 1; // blocked
    }
    this.hp = Math.max(0, this.hp - def.damage);
    this.vx = dir * def.knock;
    this.hitTimer = 12;
    this.state = 'hit';
    this.attack = null;
    // Clean hits launch the victim a little: hits feel weighty, air juggles open up.
    if (this.onGround) {
      this.vy = -(2 + def.damage * 0.15);
      this.onGround = false;
    }
    if (this.hp <= 0) {
      this.state = 'ko';
      this.vy = -4;
      this.onGround = false;
    }
    return 2; // clean hit
  }

  update(input, opponent) {
    this.idlePhase += 0.06;
    if (this.attackCooldown > 0) this.attackCooldown -= 1;
    if (this.state === 'ko' || this.state === 'win') {
      this.applyPhysics();
      return;
    }
    if (this.state === 'hit') {
      this.hitTimer -= 1;
      if (this.hitTimer <= 0) this.state = 'idle';
      this.applyPhysics();
      return;
    }
    // Face the opponent while free.
    if (opponent) this.facing = opponent.x >= this.x ? 1 : -1;

    // Attack in progress: advance its frames, freeze in place.
    if (this.attack) {
      this.attack.frame += 1;
      const total = this.attack.def.startup + this.attack.def.active + this.attack.def.recover;
      if (this.attack.frame >= total) {
        this.attackCooldown = 4;
        this.attack = null;
        this.state = 'idle';
      }
      this.applyPhysics();
      return;
    }

    this.blocking = Boolean(input.block) && this.onGround;
    if (this.blocking) {
      this.state = 'block';
      this.vx = 0;
    } else if (input.jump && this.onGround) {
      this.vy = -this.def.jump;
      this.onGround = false;
      this.state = 'jump';
    } else if (input.jump && this.airJumps < 1) {
      // Double jump: one extra leap per airtime, for platform play and air attacks.
      this.vy = -this.def.jump * 0.92;
      this.airJumps += 1;
      this.onGround = false;
      this.state = 'jump';
    } else if (input.left || input.right) {
      const dir = input.left ? -1 : 1;
      this.vx = dir * this.def.speed;
      this.state = this.onGround ? 'walk' : 'jump';
      this.walkPhase += 0.25;
    } else {
      this.vx = 0;
      this.state = this.onGround ? 'idle' : 'jump';
    }
    this.applyPhysics();
  }

  applyPhysics() {
    const wasAirborne = !this.onGround;
    // Stepped off the platform edge: start falling.
    if (this.onGround && this.groundY === PLATFORM.y &&
        (this.x < PLATFORM.x - this.width / 2 || this.x > PLATFORM.x + PLATFORM.w + this.width / 2)) {
      this.onGround = false;
    }
    const prevY = this.y;
    this.vy += GRAVITY;
    this.x += this.vx;
    this.y += this.vy;
    if (this.y >= GROUND_Y) {
      this.y = GROUND_Y;
      this.vy = 0;
      this.onGround = true;
      this.groundY = GROUND_Y;
      if (wasAirborne) this.justLanded = true;
      this.airJumps = 0;
      if (this.state === 'jump') this.state = 'idle';
    } else if (this.vy >= 0 && prevY <= PLATFORM.y + 2 && this.y >= PLATFORM.y &&
        this.x > PLATFORM.x - this.width / 2 && this.x < PLATFORM.x + PLATFORM.w + this.width / 2) {
      // Land on the platform from above (jump through it freely from below).
      this.y = PLATFORM.y;
      this.vy = 0;
      this.onGround = true;
      this.groundY = PLATFORM.y;
      if (wasAirborne) this.justLanded = true;
      this.airJumps = 0;
      if (this.state === 'jump') this.state = 'idle';
    } else {
      this.onGround = false;
      if (this.y > PLATFORM.y) this.groundY = GROUND_Y;
    }
    // Keep fighters inside the arena and stop them overlapping.
    this.x = Math.max(ARENA_LEFT + this.width / 2, Math.min(ARENA_RIGHT - this.width / 2, this.x));
    if (this.state === 'hit' || this.state === 'ko') this.vx *= 0.86;
  }

  // Simple CPU brain for player 2: walk in, strike, block sometimes, jump rarely.
  // Aggression ramps with the round number: round 2+ reacts faster, blocks
  // more, and spends meter on specials more often.
  cpuInput(opponent, tick, round = 1) {
    const input = { left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false };
    if (this.busy || !this.onGround) return input;
    const dist = Math.abs(opponent.x - this.x);
    const toward = opponent.x > this.x ? 'right' : 'left';
    const r = Math.random();
    const blockChance = Math.min(0.55, 0.35 + 0.08 * (round - 1));
    const specialChance = Math.min(0.6, 0.4 + 0.1 * (round - 1));
    const cadence = Math.max(2, 4 - round);
    if (opponent.attack && dist < 190 && r < blockChance) {
      input.block = true;
      return input;
    }
    // Chase an opponent fighting from the platform.
    if (opponent.y < this.y - 60 && r < 0.3) {
      input.jump = true;
      return input;
    }
    if (dist > 120) {
      input[toward] = true;
      if (r < 0.02) input.jump = true;
    } else if (tick % cadence === 0) {
      if (this.meter >= 50 && r < specialChance) input.special = true;
      else if (dist > 85 && r < 0.5) input.kick = true;
      else input.punch = true;
    }
    return input;
  }
}

export function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// Resolve one attack against its victim. Returns 'hit' | 'blocked' | 'whiff' | null.
export function resolveAttack(attacker, victim) {
  if (!attacker.attack || attacker.attack.hitDone) return null;
  const box = attacker.attackHitbox();
  if (!box) return null;
  const victimBox = victim.hurtbox();
  if (!boxesOverlap(box, victimBox)) return null;
  attacker.attack.hitDone = true;
  attacker.meter = Math.min(MAX_METER, attacker.meter + attacker.attack.def.meterGain);
  victim.meter = Math.min(MAX_METER, victim.meter + 4);
  const result = victim.takeHit(attacker.attack.def, attacker.x);
  return result === 2 ? 'hit' : 'blocked';
}
