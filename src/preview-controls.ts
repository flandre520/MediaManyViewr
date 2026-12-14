export function createPreviewControls(video: HTMLVideoElement): HTMLElement {
  const controls = document.createElement("div");
  controls.className = "preview-controls";
  controls.setAttribute("role", "group");
  controls.setAttribute("aria-label", "视频预览控制");
  controls.innerHTML = `
    <button type="button" class="preview-toggle" aria-label="播放" title="播放">▶</button>
    <input class="preview-seek" type="range" aria-label="播放进度" title="播放进度" min="0" max="0" value="0" step="0.01" disabled>
    <button type="button" class="preview-mute" aria-label="取消静音" title="取消静音">🔇</button>
    <input class="preview-volume" type="range" aria-label="音量" title="音量" min="0" max="100" value="0">
  `;
  const toggle = controls.querySelector<HTMLButtonElement>(".preview-toggle")!;
  const seek = controls.querySelector<HTMLInputElement>(".preview-seek")!;
  const mute = controls.querySelector<HTMLButtonElement>(".preview-mute")!;
  const volume = controls.querySelector<HTMLInputElement>(".preview-volume")!;
  controls.addEventListener("click", (event) => event.stopPropagation());

  function syncPlayback() {
    const label = video.paused ? "播放" : "暂停";
    toggle.textContent = video.paused ? "▶" : "Ⅱ";
    toggle.setAttribute("aria-label", label);
    toggle.title = label;
  }
  toggle.addEventListener("click", () => {
    if (video.paused) void video.play().catch(syncPlayback);
    else video.pause();
  });
  video.addEventListener("play", syncPlayback);
  video.addEventListener("pause", syncPlayback);

  function syncDuration() {
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    seek.max = String(duration);
    seek.disabled = duration <= 0;
    seek.value = String(video.currentTime);
  }
  video.addEventListener("durationchange", syncDuration);
  video.addEventListener("emptied", syncDuration);
  video.addEventListener("timeupdate", () => {
    if (!seek.matches(":active")) seek.value = String(video.currentTime);
  });
  seek.addEventListener("input", () => {
    if (!seek.disabled) video.currentTime = seek.valueAsNumber;
  });

  function syncVolume() {
    const silent = video.muted || video.volume === 0;
    const label = silent ? "取消静音" : "静音";
    mute.textContent = silent ? "🔇" : "🔊";
    mute.setAttribute("aria-label", label);
    mute.title = label;
    volume.value = String(silent ? 0 : Math.round(video.volume * 100));
    volume.setAttribute("aria-valuetext", `${volume.value}%`);
  }
  mute.addEventListener("click", () => {
    video.muted = !video.muted;
  });
  volume.addEventListener("input", () => {
    const level = volume.valueAsNumber / 100;
    if (level > 0) video.volume = level;
    video.muted = level === 0;
  });
  video.addEventListener("volumechange", syncVolume);
  syncVolume();
  return controls;
}
