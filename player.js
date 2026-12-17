"use strict";

// Only interactive videos get a control deck. Muted card and airship previews stay passive.
class PixelPlayer extends HTMLElement {
  disconnectedCallback() {
    this.querySelector("video")?.pause();
    this.download?.abort();
    if (this.objectURL) URL.revokeObjectURL(this.objectURL);
  }
}
customElements.define("pixel-player", PixelPlayer);

function pixelPlayer(video) {
  const player = document.createElement("pixel-player");
  player.setAttribute("role", "group");
  player.setAttribute("aria-label", video.getAttribute("aria-label") || "Video");
  const screen = document.createElement("div");
  screen.className = "screen";
  screen.append(video);
  const deck = document.createElement("div");
  deck.className = "deck";
  player.append(screen, deck);

  const paths = {
    play: "M4 1h2v2h3v2h3v2h2v2h-2v2H9v2H6v2H4z",
    pause: "M3 2h4v12H3zM9 2h4v12H9z",
    sound: "M1 6h3V4h2V2h2v12H6v-2H4v-2H1zM10 5h2v6h-2zM12 2h2v2h-2zm2 2h2v8h-2zm-2 8h2v2h-2z",
    muted: "M1 6h3V4h2V2h2v12H6v-2H4v-2H1zM10 5h2v2h-2zm4 0h2v2h-2zm-2 2h2v2h-2zm-2 2h2v2h-2zm4 0h2v2h-2z",
    expand: "M1 1h5v2H3v3H1zm9 0h5v5h-2V3h-3zM1 10h2v3h3v2H1zm12 0h2v5h-5v-2h3z",
    shrink: "M4 1h2v5H1V4h3zm6 0h2v3h3v2h-5zM1 10h5v5H4v-3H1zm9 0h5v2h-3v3h-2z"
  };
  function label(control, text, icon) {
    control.title = text;
    control.setAttribute("aria-label", text);
    if (!icon) return;
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("viewBox", "0 0 16 16");
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", paths[icon]);
    svg.append(path);
    control.replaceChildren(svg);
  }
  function button(name, action, parent = deck) {
    const el = document.createElement("button");
    el.type = "button";
    el.className = name;
    el.onclick = action;
    parent.append(el);
    return el;
  }
  function slider(name, title, onInput) {
    const el = document.createElement("input");
    el.type = "range";
    el.className = name;
    el.max = "1";
    el.step = "0.01";
    el.value = "0";
    el.setAttribute("aria-label", title);
    el.oninput = () => onInput(el.valueAsNumber);
    deck.append(el);
    return el;
  }
  function fill(el, value) {
    el.value = value;
    el.style.setProperty("--at", (100 * el.valueAsNumber / el.max) + "%");
  }
  function clock(seconds) {
    return Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");
  }

  async function toggle() {
    if (!video.paused) return video.pause();
    try { await video.play(); }
    catch (error) {
      if (error.name !== "AbortError") {
        video.controls = true;
        deck.hidden = start.hidden = true;
        video.onclick = null;
      }
    }
  }
  const start = button("start", toggle, screen);
  start.tabIndex = -1;
  label(start, "Play video", "play");
  video.onclick = toggle;
  const play = button("play", toggle);
  const seek = slider("seek", "Seek", seekTo);
  // Some static preview servers ignore Range requests. Only buffer a local
  // upload on demand, and share the download across successive slider events.
  let pendingTime;
  async function seekTo(seconds) {
    const url = new URL(video.src);
    const local = url.origin === location.origin && /^\/media\/uploads\//.test(url.pathname);
    const canSeek = video.seekable.length && video.seekable.end(0) >= seconds;
    if (!player.download && (canSeek || !local || player.objectURL)) {
      video.currentTime = seconds;
      progress();
      return;
    }
    pendingTime = seconds;
    progress();
    if (player.download) return;
    player.download = new AbortController();
    try {
      const response = await fetch(url, {signal: player.download.signal, redirect: "error"});
      if (!response.ok) throw new Error("Video unavailable");
      const blob = await response.blob();
      if (!player.isConnected) return;
      player.objectURL = URL.createObjectURL(blob);
      const resume = !video.paused;
      const speed = video.playbackRate;
      video.src = player.objectURL;
      video.currentTime = pendingTime;
      video.playbackRate = speed;
      if (resume) await toggle();
    } catch (error) {
      if (error.name !== "AbortError") video.currentTime = pendingTime;
    } finally {
      pendingTime = undefined;
      player.download = null;
    }
  }
  const time = document.createElement("span");
  time.className = "time";
  deck.append(time);
  const mute = button("mute", () => {
    if (video.volume === 0) { video.volume = 1; video.muted = false; }
    else video.muted = !video.muted;
  });
  const volume = slider("volume", "Volume", v => { video.volume = v; video.muted = false; });
  const rates = [1, 1.25, 1.5, 2, 0.5, 0.75];
  const speed = button("speed", () => {
    video.playbackRate = rates[(rates.indexOf(video.playbackRate) + 1) % rates.length];
  });
  const captions = video.querySelector("track");
  if (captions) {
    const cc = button("captions", () => {
      captions.track.mode = captions.track.mode === "showing" ? "hidden" : "showing";
    });
    label(cc, "Captions");
    cc.textContent = "CC";
    const sync = () => cc.setAttribute("aria-pressed", captions.track.mode === "showing");
    video.textTracks.addEventListener("change", sync);
    sync();
  }
  const full = button("fullscreen", async () => {
    if (!document.fullscreenEnabled) return video.webkitEnterFullscreen?.();
    try {
      if (document.fullscreenElement === player) await document.exitFullscreen();
      else await player.requestFullscreen();
    } catch { video.webkitEnterFullscreen?.(); }
  });
  full.hidden = !document.fullscreenEnabled && !video.webkitEnterFullscreen;
  player.onfullscreenchange = () => {
    const active = document.fullscreenElement === player;
    label(full, active ? "Exit fullscreen" : "Fullscreen", active ? "shrink" : "expand");
  };
  function playback() {
    start.hidden = !video.paused || video.controls;
    label(play, video.paused ? "Play" : "Pause", video.paused ? "play" : "pause");
  }
  function progress() {
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    seek.disabled = !duration;
    seek.max = duration || 1;
    fill(seek, pendingTime ?? video.currentTime);
    time.textContent = clock(pendingTime ?? video.currentTime) + " / " + (duration ? clock(duration) : "--:--");
    seek.setAttribute("aria-valuetext", time.textContent);
  }
  function audio() {
    const silent = video.muted || !video.volume;
    label(mute, silent ? "Unmute" : "Mute", silent ? "muted" : "sound");
    fill(volume, video.muted ? 0 : video.volume);
  }
  function rate() {
    speed.textContent = video.playbackRate + "×";
    label(speed, "Playback speed " + speed.textContent);
  }
  video.onplay = video.onpause = video.onended = playback;
  video.ontimeupdate = video.ondurationchange = video.onloadedmetadata = progress;
  video.onvolumechange = audio;
  video.onratechange = rate;
  player.onkeydown = event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      if (event.target === volume || seek.disabled) return;
      seekTo(Math.max(0, Math.min(video.duration, (pendingTime ?? video.currentTime) + (event.key === "ArrowLeft" ? -1 : 1))));
    } else if (event.key === "k") toggle();
    else if (event.key === "m") mute.click();
    else if (event.key === "f") full.click();
    else return;
    event.preventDefault();
  };
  video.controls = false;
  mediaMenu(screen, video, () => {
    const actions = [
      [video.paused ? "play" : "pause", video.paused ? "Play" : "Pause", toggle],
      ["restart", "Replay", () => { video.currentTime = 0; if (video.paused) toggle(); }],
      [video.muted || !video.volume ? "sound" : "muted", mute.title, () => mute.click()]
    ];
    if (!full.hidden) actions.push(["expand", document.fullscreenElement === player ? "Exit" : "Full", () => full.click()]);
    return actions;
  });
  playback();
  progress();
  audio();
  rate();
  player.onfullscreenchange();
  return player;
}
