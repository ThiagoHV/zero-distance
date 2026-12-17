export class Input {
  constructor(canvas, profile) {
    this.canvas = canvas;
    this.profile = profile;
    this.down = new Set();
    this.pressed = new Set();
    this.dx = 0;
    this.dy = 0;
    this.wheel = 0;
    this.capture = null;
    this.overlayOpen = false;
    this.activeNoLock = false;
    this._dragging = false;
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
      if (code === "Mouse0" && this.activeNoLock && !document.pointerLockElement) {
        this._dragging = on;
      }
      const binds = profile.data.keybinds;
      const locked = document.pointerLockElement === canvas || (this.activeNoLock && !this.overlayOpen);
      const allowWhileUnlocked =
        code === binds.pause ||
        code === binds.photoMode ||
        (this.overlayOpen && (code === binds.buy || code === "Escape"));
      if (locked || allowWhileUnlocked) {
        if (on && !this.down.has(code)) this.pressed.add(code);
        on ? this.down.add(code) : this.down.delete(code);
        if (document.pointerLockElement === canvas) e.preventDefault();
      }
    };
    window.addEventListener("keydown", (e) => set(e.code, true, e));
    window.addEventListener("keyup", (e) => set(e.code, false, e));
    window.addEventListener("mousedown", (e) => set("Mouse" + e.button, true, e));
    window.addEventListener("mouseup", (e) => set("Mouse" + e.button, false, e));
    window.addEventListener("mousemove", (e) => {
      if (document.pointerLockElement === canvas || (this.activeNoLock && !this.overlayOpen && this._dragging)) {
        this.dx += e.movementX;
        this.dy += e.movementY;
      }
    });
    window.addEventListener("wheel", (e) => {
      if (document.pointerLockElement === canvas && Math.abs(e.deltaY) > 2) {
        this.wheel += Math.sign(e.deltaY);
      }
    }, { passive: true });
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
  heldKey(code) {
    return this.down.has(code);
  }
  tapKey(code) {
    return this.pressed.has(code);
  }
  end() {
    this.pressed.clear();
    this.dx = 0;
    this.dy = 0;
    this.wheel = 0;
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
