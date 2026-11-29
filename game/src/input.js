// Ember Grove Clash — keyboard, mouse and touch input.
// One file, one job: turn keys and button taps into per-player intents.

const P1_KEYS = {
  left: ['KeyA'],
  right: ['KeyD'],
  jump: ['KeyW'],
  block: ['KeyS'],
  punch: ['KeyF'],
  kick: ['KeyG'],
  special: ['KeyH'],
};

const P2_KEYS = {
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
  jump: ['ArrowUp'],
  block: ['ArrowDown'],
  punch: ['KeyK'],
  kick: ['KeyL'],
  special: ['Semicolon'],
};

export class Input {
  constructor() {
    this.down = new Set();
    this.pressed = new Set(); // edge-triggered, consumed once per frame
    this.pad = { p1: {}, p2: {} }; // on-screen buttons held down
    this.padPressed = { p1: {}, p2: {} }; // on-screen button taps
    this.cpuP2 = false;
    this.onAnyKey = null;
    this.onRematch = null;
    this.onToggleCpu = null;
    this.onToggleMute = null;
    this.onTogglePause = null;
    window.addEventListener('keydown', (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) {
        this.down.add(e.code);
        this.pressed.add(e.code);
        if (this.onAnyKey) this.onAnyKey();
      }
      if (e.code === 'KeyR' && this.onRematch) this.onRematch();
      if (e.code === 'KeyC' && this.onToggleCpu) this.onToggleCpu();
      if (e.code === 'KeyM' && this.onToggleMute) this.onToggleMute();
      if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat && this.onTogglePause) this.onTogglePause();
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => {
      this.down.clear();
      this.pad.p1 = {};
      this.pad.p2 = {};
    });
  }

  // Wire a DOM button (data-player + data-action) to a fighter's intent.
  bindPadButton(btn) {
    const player = btn.dataset.player;
    const action = btn.dataset.action;
    if (!player || !action) return;
    const press = (e) => {
      e.preventDefault();
      this.pad[player][action] = true;
      this.padPressed[player][action] = true;
      if (this.onAnyKey) this.onAnyKey();
    };
    const release = (e) => {
      e.preventDefault();
      this.pad[player][action] = false;
    };
    btn.addEventListener('pointerdown', press);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointerleave', release);
    btn.addEventListener('pointercancel', release);
  }

  playerState(map, pad, padPressed) {
    const held = (codes) => codes.some((c) => this.down.has(c));
    const hit = (codes) => codes.some((c) => this.pressed.has(c));
    const out = {};
    for (const action of ['left', 'right', 'jump', 'block']) {
      out[action] = held(map[action]) || Boolean(pad[action]);
    }
    for (const action of ['punch', 'kick', 'special']) {
      out[action] = hit(map[action]) || Boolean(padPressed[action]);
    }
    // Jump is edge-triggered too: holding W must not bunny-hop forever.
    out.jump = hit(map.jump) || Boolean(padPressed.jump);
    return out;
  }

  read() {
    const p1 = this.playerState(P1_KEYS, this.pad.p1, this.padPressed.p1);
    const p2 = this.playerState(P2_KEYS, this.pad.p2, this.padPressed.p2);
    this.pressed.clear();
    this.padPressed = { p1: {}, p2: {} };
    return { p1, p2 };
  }
}
