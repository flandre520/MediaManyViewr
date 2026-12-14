export class ZoomControl {
  private zoom = 1;
  private min = 0.25;
  private max = 3;
  private wheelStep = 0.25;
  private keyStep = 0.25;
  onChange: ((zoom: number) => void) | null = null;

  constructor(private labelEl: HTMLElement) {
    this.apply();
  }

  set(zoom: number) {
    this.zoom = Math.min(this.max, Math.max(this.min, zoom));
    this.apply();
  }

  change(delta: number) {
    this.set(this.zoom + delta);
  }

  reset() {
    this.set(1);
  }

  private apply() {
    this.labelEl.textContent = `${Math.round(this.zoom * 100)}%`;
    this.labelEl.title = `缩放 ${this.zoom.toFixed(2)} 倍 · 点击恢复 100%`;
    this.onChange?.(this.zoom);
  }

  bindWheel() {
    window.addEventListener(
      "wheel",
      (e) => {
        if (!e.ctrlKey) return;
        e.preventDefault();
        this.change(e.deltaY > 0 ? -this.wheelStep : this.wheelStep);
      },
      { passive: false },
    );
  }

  bindKeyboard() {
    window.addEventListener("keydown", (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.key === "=" || e.key === "+") {
        e.preventDefault();
        this.change(this.keyStep);
      } else if (e.key === "-" || e.key === "_") {
        e.preventDefault();
        this.change(-this.keyStep);
      } else if (e.key === "0") {
        e.preventDefault();
        this.reset();
      }
    });
  }
}
