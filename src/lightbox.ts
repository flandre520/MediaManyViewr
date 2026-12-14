import { convertFileSrc } from "@tauri-apps/api/core";
import { revealItemInDir } from "@tauri-apps/plugin-opener";
import { mediaBadgeLabel, formatSize } from "./types";
import type { MediaInfo } from "./types";

export class Lightbox {
  onOpenChange?: (open: boolean) => void;
  private items: MediaInfo[] = [];
  private index = 0;
  private el: HTMLElement;
  private stage: HTMLElement;
  private titleEl: HTMLElement;
  private counterEl: HTMLElement;
  private badgeEl: HTMLElement;
  private revealBtn: HTMLButtonElement;

  constructor() {
    this.el = document.createElement("div");
    this.el.className = "lightbox";
    this.el.inert = true;
    this.el.setAttribute("role", "dialog");
    this.el.innerHTML = `
      <button class="lb-btn lb-close" aria-label="关闭" title="关闭 (Esc)">✕</button>
      <button class="lb-btn lb-prev" aria-label="上一项" title="上一项 (←)">‹</button>
      <button class="lb-btn lb-next" aria-label="下一项" title="下一项 (→)">›</button>
      <div class="lb-stage"></div>
      <div class="lb-bar">
        <span class="lb-title"></span>
        <button class="lb-reveal">在文件夹中显示</button>
        <span class="lb-badge"></span>
        <span class="lb-meta"></span>
        <span class="lb-counter"></span>
      </div>
    `;
    document.body.appendChild(this.el);

    this.stage = this.el.querySelector<HTMLElement>(".lb-stage")!;
    this.titleEl = this.el.querySelector<HTMLElement>(".lb-title")!;
    this.counterEl = this.el.querySelector<HTMLElement>(".lb-counter")!;
    this.badgeEl = this.el.querySelector<HTMLElement>(".lb-badge")!;
    this.revealBtn = this.el.querySelector<HTMLButtonElement>(".lb-reveal")!;

    this.el.querySelector(".lb-close")!.addEventListener("click", () => this.close());
    this.el.querySelector(".lb-prev")!.addEventListener("click", () => this.prev());
    this.el.querySelector(".lb-next")!.addEventListener("click", () => this.next());
    this.el.addEventListener("mousedown", (e) => {
      if (e.target === this.el) this.close();
    });
    this.revealBtn.addEventListener("click", async () => {
      const item = this.items[this.index];
      if (!item) return;
      try {
        await revealItemInDir(item.path);
      } catch {
        // 无法定位时尝试打开文件
      }
    });
  }

  open(items: MediaInfo[], startIndex: number) {
    this.items = items;
    this.index = startIndex;
    this.el.inert = false;
    this.el.classList.add("open");
    this.onOpenChange?.(true);
    this.show();
  }

  close() {
    this.el.classList.remove("open");
    this.el.inert = true;
    this.clearStage();
    this.onOpenChange?.(false);
  }

  prev() {
    if (this.items.length === 0) return;
    this.index = (this.index - 1 + this.items.length) % this.items.length;
    this.show();
  }

  next() {
    if (this.items.length === 0) return;
    this.index = (this.index + 1) % this.items.length;
    this.show();
  }

  private clearStage() {
    const video = this.stage.querySelector("video");
    if (video) {
      video.pause();
      video.removeAttribute("src");
      video.load();
    }
    this.stage.replaceChildren();
  }

  private show() {
    const item = this.items[this.index];
    if (!item) return;
    this.clearStage();
    const url = convertFileSrc(item.path);
    if (item.kind === "video") {
      const video = document.createElement("video");
      video.className = "lb-video";
      video.controls = true;
      video.autoplay = true;
      video.playsInline = true;
      video.setAttribute("aria-label", item.name);
      video.addEventListener("error", () => {
        if (!this.stage.contains(video)) return;
        this.clearStage();
        this.stage.textContent = "无法播放此视频，请检查文件是否可读，以及系统是否支持其编码。";
      });
      video.src = url;
      this.stage.appendChild(video);
      video.focus();
    } else {
      const img = document.createElement("img");
      img.className = "lb-img";
      img.draggable = false;
      img.alt = item.name;
      img.src = url;
      this.stage.appendChild(img);
    }
    this.titleEl.textContent = item.name;
    this.titleEl.title = item.path;
    this.counterEl.textContent = `${this.index + 1} / ${this.items.length}`;
    const label = mediaBadgeLabel(item);
    this.badgeEl.textContent = label;
    this.badgeEl.classList.toggle("on", Boolean(label));
    const meta = this.el.querySelector<HTMLElement>(".lb-meta")!;
    meta.textContent = formatSize(item.size);
  }

  bindKeyboard() {
    window.addEventListener("keydown", (e) => {
      if (!this.el.classList.contains("open")) return;
      if (e.key === "Escape") this.close();
      else if (e.target instanceof HTMLVideoElement) return;
      else if (e.key === "ArrowLeft") this.prev();
      else if (e.key === "ArrowRight") this.next();
    });
  }
}
