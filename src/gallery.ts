import { convertFileSrc } from "@tauri-apps/api/core";
import { createPreviewControls } from "./preview-controls";
import { mediaBadgeLabel, formatSize } from "./types";
import type { MediaInfo, SortMode } from "./types";

interface CardView {
  el: HTMLElement;
  item: MediaInfo;
}

export class Gallery {
  private items: MediaInfo[] = [];
  private shown: MediaInfo[] = [];
  private filter = "";
  private kind: MediaInfo["kind"] | "all" = "all";
  private sort: SortMode = "name";
  private zoom = 1;
  private cards: CardView[] = [];
  private gap = 16;
  private baseCol = 220;
  private minCol = 48;
  private maxCols = 8;
  private raf = 0;
  private previewObserver: IntersectionObserver;
  private previewRatios = new Map<string, string>();
  private previewsEnabled = true;
  private autoPlayPreviews = true;
  private previewVolume = 0;
  onItemClick: ((item: MediaInfo) => void) | null = null;

  constructor(
    private root: HTMLElement,
    private empty: HTMLElement,
  ) {
    const parent = this.root.parentElement;
    this.previewObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const video = entry.target as HTMLVideoElement;
        if (!this.previewsEnabled || !this.root.contains(video)) continue;
        if (entry.isIntersecting) {
          if (!video.hasAttribute("src")) video.src = video.dataset.src!;
          if (this.autoPlayPreviews) this.playPreview(video);
        } else {
          this.releasePreview(video);
        }
      }
    }, { root: parent });
    if (parent) {
      new ResizeObserver(() => this.layout()).observe(parent);
    }
  }

  setItems(items: MediaInfo[]) {
    this.previewRatios.clear();
    this.items = items;
    this.render();
  }

  setFilter(filter: string) {
    this.filter = filter.toLowerCase();
    this.render();
  }

  setKind(kind: MediaInfo["kind"] | "all") {
    this.kind = kind;
    this.render();
  }

  setSort(sort: SortMode) {
    this.sort = sort;
    this.render();
  }

  setZoom(zoom: number) {
    this.zoom = zoom;
    this.layout();
  }

  getItems(): MediaInfo[] {
    return this.shown;
  }

  setPreviewVolume(volume: number) {
    this.previewVolume = volume;
    for (const video of this.root.querySelectorAll("video")) this.applyPreviewVolume(video);
  }

  private applyPreviewVolume(video: HTMLVideoElement) {
    if (this.previewVolume > 0) video.volume = this.previewVolume;
    video.muted = this.previewVolume === 0;
  }

  get previewPlaybackEnabled(): boolean {
    return this.autoPlayPreviews;
  }

  setPreviewPlayback(enabled: boolean) {
    this.autoPlayPreviews = enabled;
    for (const video of this.root.querySelectorAll<HTMLVideoElement>("video[src]")) {
      if (enabled) this.playPreview(video);
      else video.pause();
    }
  }

  private playPreview(video: HTMLVideoElement) {
    // A visibility change or pause can interrupt an outstanding play request.
    void video.play().catch(() => {});
  }

  setPreviewsEnabled(enabled: boolean) {
    if (this.previewsEnabled === enabled) return;
    this.previewsEnabled = enabled;
    if (enabled) {
      this.observePreviews();
    } else {
      this.stopPreviews();
    }
  }

  private observePreviews() {
    for (const video of this.root.querySelectorAll("video")) {
      this.previewObserver.observe(video);
    }
  }

  private stopPreviews() {
    this.previewObserver.disconnect();
    for (const video of this.root.querySelectorAll<HTMLVideoElement>("video[src]")) {
      this.releasePreview(video);
    }
  }

  private releasePreview(video: HTMLVideoElement) {
    if (!video.hasAttribute("src")) return;
    video.pause();
    video.removeAttribute("src");
    video.load();
  }

  private apply() {
    const list = this.items.filter((item) =>
      (this.kind === "all" || item.kind === this.kind) &&
      item.name.toLowerCase().includes(this.filter),
    );
    switch (this.sort) {
      case "name":
        list.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" }));
        break;
      case "nameDesc":
        list.sort((a, b) => b.name.localeCompare(a.name, undefined, { numeric: true, sensitivity: "base" }));
        break;
      case "size":
        list.sort((a, b) => a.size - b.size);
        break;
      case "sizeDesc":
        list.sort((a, b) => b.size - a.size);
        break;
      case "newest":
        list.sort((a, b) => b.path.localeCompare(a.path, undefined, { numeric: true }));
        break;
    }
    this.shown = list;
  }

  render() {
    this.apply();
    this.stopPreviews();
    this.root.innerHTML = "";
    this.cards = [];
    const frag = document.createDocumentFragment();
    for (const item of this.shown) {
      const view = this.buildCard(item);
      this.cards.push(view);
      frag.appendChild(view.el);
    }
    this.root.appendChild(frag);

    if (this.shown.length === 0) {
      this.empty.classList.add("visible");
      const typeLabel = this.kind === "image" ? "图片" : this.kind === "video" ? "视频" : "图片或视频";
      this.empty.textContent = this.filter || this.kind !== "all"
        ? `没有匹配的${typeLabel}`
        : "该文件夹下没有找到图片或视频";
      this.root.style.height = "0px";
    } else {
      this.empty.classList.remove("visible");
    }
    this.layout();
    if (this.previewsEnabled) this.observePreviews();
  }

  private buildCard(item: MediaInfo): CardView {
    const el = document.createElement("figure");
    el.className = "card";

    if (item.kind === "video") {
      const play = document.createElement("button");
      play.type = "button";
      play.className = "video-preview";
      play.setAttribute("aria-label", `打开视频 ${item.name}`);
      const video = document.createElement("video");
      const url = convertFileSrc(item.path);
      video.dataset.src = url;
      video.defaultMuted = true;
      this.applyPreviewVolume(video);
      video.preload = "metadata";
      video.playsInline = true;
      video.loop = true;
      video.style.aspectRatio = this.previewRatios.get(url) ?? "";
      const updateSize = () => {
        if (!video.videoWidth || !video.videoHeight || !this.root.contains(video)) return;
        const ratio = `${video.videoWidth} / ${video.videoHeight}`;
        if (video.style.aspectRatio === ratio) return;
        video.style.aspectRatio = ratio;
        this.previewRatios.set(url, ratio);
        this.scheduleLayout();
      };
      video.addEventListener("loadedmetadata", updateSize);
      video.addEventListener("resize", updateSize);
      video.addEventListener("error", () => {
        if (video.error && video.hasAttribute("src")) el.classList.add("broken");
      });
      video.addEventListener("playing", () => el.classList.remove("broken"));
      play.appendChild(video);
      const surface = document.createElement("div");
      surface.className = "preview-surface";
      surface.append(play, createPreviewControls(video));
      el.appendChild(surface);
    } else {
      const img = document.createElement("img");
      img.decoding = "async";
      img.src = convertFileSrc(item.path);
      img.alt = item.name;
      img.addEventListener("load", () => this.scheduleLayout());
      img.addEventListener("error", () => el.classList.add("broken"));
      el.appendChild(img);
    }

    const cap = document.createElement("figcaption");
    const name = document.createElement("span");
    name.className = "card-name";
    name.textContent = item.name;
    name.title = item.name;
    const meta = document.createElement("span");
    meta.className = "card-meta";
    meta.textContent = formatSize(item.size);
    cap.append(name, meta);
    el.appendChild(cap);

    const label = mediaBadgeLabel(item);
    if (label) {
      const badge = document.createElement("span");
      badge.className = "media-badge";
      badge.textContent = label;
      el.appendChild(badge);
    }

    el.addEventListener("click", () => this.onItemClick?.(item));
    return { el, item };
  }

  private scheduleLayout() {
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(() => this.layout());
  }

  private layout() {
    const parent = this.root.parentElement as HTMLElement | null;
    if (!parent || this.cards.length === 0) return;
    const cs = getComputedStyle(parent);
    const avail =
      parent.clientWidth -
      parseFloat(cs.paddingLeft || "0") -
      parseFloat(cs.paddingRight || "0");
    if (!avail || avail <= 0) return;

    const colW = Math.max(this.minCol, Math.floor(this.baseCol * this.zoom));
    const n = Math.max(
      1,
      Math.min(this.maxCols, Math.floor((avail + this.gap) / (colW + this.gap))),
    );
    const galW = n * colW + (n - 1) * this.gap;

    this.root.style.width = `${galW}px`;
    this.root.style.marginLeft = "auto";
    this.root.style.marginRight = "auto";

    const heights = new Array<number>(n).fill(0);
    let maxH = 0;
    for (const view of this.cards) {
      const el = view.el;
      el.style.width = `${colW}px`;
      let minI = 0;
      for (let i = 1; i < n; i++) {
        if (heights[i] < heights[minI]) minI = i;
      }
      el.style.left = `${minI * (colW + this.gap)}px`;
      el.style.top = `${heights[minI]}px`;
      heights[minI] += el.offsetHeight + this.gap;
      if (heights[minI] > maxH) maxH = heights[minI];
    }
    this.root.style.height = `${Math.max(0, maxH - this.gap)}px`;
  }
}
