import { invoke } from "@tauri-apps/api/core";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { open } from "@tauri-apps/plugin-dialog";
import { Gallery } from "./gallery";
import { Lightbox } from "./lightbox";
import { ZoomControl } from "./zoom";
import type { MediaInfo, SortMode } from "./types";
import "./styles.css";

const galleryEl = document.getElementById("gallery")!;
const emptyEl = document.getElementById("empty-state")!;
const statusEl = document.getElementById("status")!;
const pathEl = document.getElementById("folder-path")!;
const pickBtn = document.getElementById("pick-btn")!;
const searchInput = document.getElementById("search-input")! as HTMLInputElement;
const sortSelect = document.getElementById("sort-select")! as HTMLSelectElement;
const typeSelect = document.querySelector<HTMLSelectElement>("#type-select")!;

const appWindow = getCurrentWindow();
document.getElementById("window-min")!.addEventListener("click", () => appWindow.minimize());
document.getElementById("window-max")!.addEventListener("click", () => appWindow.toggleMaximize());
document.getElementById("window-close")!.addEventListener("click", () => appWindow.close());

const gallery = new Gallery(galleryEl, emptyEl);
const lightbox = new Lightbox();
lightbox.onOpenChange = (open) => gallery.setPreviewsEnabled(!open);
lightbox.bindKeyboard();

const previewMenu = document.querySelector<HTMLElement>(".preview-menu")!;
const menuToggle = document.querySelector<HTMLButtonElement>("#preview-menu-toggle")!;
const menuPanel = document.getElementById("preview-menu-panel")!;
function setMenuOpen(open: boolean) {
  menuPanel.hidden = !open;
  menuToggle.setAttribute("aria-expanded", String(open));
}
menuToggle.addEventListener("click", () => setMenuOpen(menuPanel.hidden));
document.addEventListener("pointerdown", (e) => {
  if (e.target instanceof Node && !previewMenu.contains(e.target)) setMenuOpen(false);
});
previewMenu.addEventListener("focusout", (e) => {
  if (!previewMenu.contains(e.relatedTarget as Node | null)) setMenuOpen(false);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !menuPanel.hidden) {
    setMenuOpen(false);
    menuToggle.focus();
  }
});

const groupVolume = document.querySelector<HTMLInputElement>("#group-volume")!;
const volumeValue = document.querySelector<HTMLOutputElement>("#group-volume-value")!;
function setGroupVolume(percent: number) {
  const level = Math.max(0, Math.min(100, percent));
  gallery.setPreviewVolume(level / 100);
  groupVolume.value = String(level);
  volumeValue.value = `${level}%`;
}
groupVolume.addEventListener("input", () => setGroupVolume(groupVolume.valueAsNumber));
document.getElementById("group-mute")!.addEventListener("click", () => setGroupVolume(0));
const playbackButton = document.getElementById("group-playback")!;
function setGroupPlayback(playing: boolean) {
  gallery.setPreviewPlayback(playing);
  playbackButton.textContent = playing ? "全部暂停" : "全部播放";
}
playbackButton.addEventListener("click", () => setGroupPlayback(!gallery.previewPlaybackEnabled));

window.addEventListener("keydown", (e) => {
  if (!e.altKey || e.ctrlKey || e.shiftKey || e.metaKey || e.isComposing || e.defaultPrevented) return;
  switch (e.key.toLowerCase()) {
    case "w": setGroupVolume(groupVolume.valueAsNumber + 5); break;
    case "e": setGroupVolume(groupVolume.valueAsNumber - 5); break;
    case "a": setGroupPlayback(false); break;
    case "s": setGroupPlayback(true); break;
    default: return;
  }
  e.preventDefault();
});

const zoomControl = new ZoomControl(
  document.getElementById("zoom-label")!,
);
zoomControl.onChange = (z) => gallery.setZoom(z);
zoomControl.bindWheel();
zoomControl.bindKeyboard();
document.getElementById("zoom-in")!.addEventListener("click", () => zoomControl.change(0.25));
document.getElementById("zoom-out")!.addEventListener("click", () => zoomControl.change(-0.25));
document.getElementById("zoom-label")!.addEventListener("click", () => zoomControl.reset());

gallery.onItemClick = (item) => {
  lightbox.open(gallery.getItems(), gallery.getItems().indexOf(item));
};

async function loadFolder(path: string) {
  statusEl.textContent = "正在扫描图片和视频…";
  statusEl.classList.remove("hidden");
  try {
    const items = await invoke<MediaInfo[]>("scan_folder", { path });
    lightbox.close();
    gallery.setItems(items);
    pathEl.textContent = path;
    pathEl.title = path;
    statusEl.classList.add("hidden");
  } catch (e) {
    statusEl.textContent = `加载失败：${e}`;
    statusEl.classList.remove("hidden");
  }
}

pickBtn.addEventListener("click", async () => {
  const dir = await open({
    directory: true,
    multiple: false,
    title: "选择图片和视频所在的文件夹",
  });
  if (typeof dir === "string") {
    await loadFolder(dir);
  }
});

searchInput.addEventListener("input", () => {
  gallery.setFilter(searchInput.value.trim());
});

sortSelect.addEventListener("change", () => {
  gallery.setSort(sortSelect.value as SortMode);
});

typeSelect.addEventListener("change", () => {
  const kind = typeSelect.value;
  gallery.setKind(kind === "image" || kind === "video" ? kind : "all");
});

let dragDepth = 0;
window.addEventListener("dragenter", (e) => {
  e.preventDefault();
  dragDepth++;
  document.body.classList.add("dragging");
});
window.addEventListener("dragleave", (e) => {
  e.preventDefault();
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0) document.body.classList.remove("dragging");
});
window.addEventListener("dragover", (e) => e.preventDefault());
window.addEventListener("drop", (e) => e.preventDefault());

getCurrentWebview().onDragDropEvent((event) => {
  if (event.payload.type === "over") {
    dragDepth = 1;
    document.body.classList.add("dragging");
  } else if (event.payload.type === "drop") {
    dragDepth = 0;
    document.body.classList.remove("dragging");
    const path = event.payload.paths[0];
    if (path) loadFolder(path);
  } else if (event.payload.type === "leave") {
    dragDepth = 0;
    document.body.classList.remove("dragging");
  }
});
