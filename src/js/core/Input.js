export class Input {
  constructor(canvas, profile) {
    this.canvas = canvas;
    this.profile = profile;
    this.down = new Set();
    this.pressed = new Set();
    this.dx = 0;
    this.dy = 0;
    this.capture = null;
    const set = (code, on, e) => {
      if (this.capture) {
        if (on) {
          const cb = this.capture;
          this.capture = null;
          cb(code);
        }
        e.preventDefault();
        return;
      }
      if (
        document.pointerLockElement === canvas ||
        code === profile.data.keybinds.pause ||
        code === profile.data.keybinds.photoMode
      ) {
        if (on && !this.down.has(code)) this.pressed.add(code);
        on ? this.down.add(code) : this.down.delete(code);
        if (document.pointerLockElement === canvas) e.preventDefault();
      }
    };
    window.addEventListener("keydown", (e) => set(e.code, true, e));
    window.addEventListener("keyup", (e) => set(e.code, false, e));
    window.addEventListener("mousedown", (e) =>
      set("Mouse" + e.button, true, e),
    );
    window.addEventListener("mouseup", (e) =>
      set("Mouse" + e.button, false, e),
    );
    window.addEventListener("mousemove", (e) => {
      if (document.pointerLockElement === canvas) {
        this.dx += e.movementX;
        this.dy += e.movementY;
      }
    });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    window.addEventListener("blur", () => this.clear());
    document.addEventListener("pointerlockchange", () => this.clear());
  }
  held(a) {
    return this.down.has(this.profile.data.keybinds[a]);
  }
  tap(a) {
    return this.pressed.has(this.profile.data.keybinds[a]);
  }
  end() {
    this.pressed.clear();
    this.dx = 0;
    this.dy = 0;
  }
  clear() {
    this.down.clear();
    this.end();
  }
  async lock() {
    try {
      await this.canvas.requestPointerLock();
      return document.pointerLockElement === this.canvas;
    } catch {
      return false;
    }
  }
}
