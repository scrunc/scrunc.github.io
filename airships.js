(() => {
  const fleet = $(".fleet");
  const toggle = $(".flight-toggle");
  const builds = portfolio.projects.find(p => p.id === "builds");
  const suite = portfolio.projects.find(p => p.id === "picore");

  // Draw the airship once. The hanging frame holds real portfolio media.
  const hull = `<svg aria-hidden="true" viewBox="0 0 120 50" shape-rendering="crispEdges">
    <path fill="#221735" d="M18 27h2v9h3v10h-2v-9h-3zm82 0h2v10h-3v9h-2V36h3z"/>
    <path fill="#21162f" d="M5 4h10v3h5v4h6V8h7V5h10V3h34v2h11v2h8v3h7v3h5v4h4v9h-4v4h-6v3h-8v2H81v3H68v5H45v-5H32v-3H21v-4h-6v4H4v-5h3v-6H2v-6h6v-6H5z"/>
    <path fill="var(--mid)" d="M8 6h6v3h5v4h6v15H14v4H8v-4h2V10H8z"/>
    <path fill="var(--low)" d="M11 23h8v5h-6v2h-3zm13-10h6v-3h9V7h49v2h7v3h7v3h5v3h3v7h-4v3h-5v3h-9v2H80v2H37v-2H27v-3h-5v-4h-4v-8h6z"/>
    <path fill="var(--mid)" d="M21 18h5v-5h6v-3h6V7h8V5h30v2h11v2h8v3h6v3h5v4h3v4H98v3H84v2H39v-2H26v-3h-5z"/>
    <path fill="var(--high)" d="M26 15h5v-4h6V8h9V6h30v2h10v2h7v3h6v3H87v-2H42v2H26z"/>
    <path fill="#fff3ce" d="M41 10h9V8h16v2H53v2H41z"/>
    <path fill="#362044" opacity=".48" d="M35 11h2v6h-2v9h2v5h-3v-5h-2V16h3zm19-5h2v27h-2zm22 1h2v7h2v13h-2v6h-2V27h2V14h-2zm16 4h2v5h2v10h-2v4h-2v-5h2v-8h-2z"/>
    <path fill="#be7144" d="M21 21h86v3H21zm25 15h21v5H46z"/>
    <path fill="#ffdb88" d="M21 20h86v2H21zm84-3h3v2h2v6h-5zM4 20h12v2H4zm43 16h4v3h-4zm7 0h4v3h-4zm7 0h4v3h-4z"/>
    <path fill="#fff3ba" d="M107 19h3v3h-3zM9 7h3v5H9zm0 22h3v3H9z"/>
  </svg><span class="billboard"><span class="footage"></span><span class="ship-label"></span></span>`;

  function deck(parent, items, type) {
    const all = items.flatMap(item => projectMedia(item)[type].map(file => ({item, parent, file})));
    let remaining = [];
    return all.length && (() => {
      if (!remaining.length) remaining = all.slice();
      return remaining.splice(Math.floor(Math.random() * remaining.length), 1)[0];
    });
  }

  const flights = [];
  function addFlight(kind, pools) {
    const decks = pools.filter(Boolean);
    if (!decks.length) return;
    const ship = document.createElement("button");
    ship.className = "ship " + kind;
    ship.innerHTML = hull;
    fleet.append(ship);
    let current, timer, media, cursor = Math.floor(Math.random() * decks.length);
    ship.onclick = () => visit(current.item, current.parent, current.file.src);
    mediaMenu(ship, $(".billboard", ship), () => [
      ["open", kind === "clips" ? "Watch" : "View", () => ship.click()],
      ["next", "Next", advance],
      [paused ? "play" : "pause", paused ? "Resume" : "Pause", () => toggle.click()],
      ["grid", kind === "clips" ? "Plugins" : "Builds", () => visit(current.parent)]
    ], active => { browsing = active; update(); });
    function advance() {
      current = decks[cursor++ % decks.length]();
      const {item, file} = current;
      const title = item.name || item.title;
      ship.setAttribute("aria-label", "Open " + title + " — " + (file.title || file.alt || kind));
      $(".ship-label", ship).textContent = kind === "builds" ? "My builds" : title;
      if (kind === "clips") {
        media = document.createElement("video");
        media.muted = true;
        media.playsInline = true;
        media.poster = file.poster || "";
        media.preload = file.poster ? "none" : "metadata";
        media.onended = () => { if (running) advance(); };
      } else {
        media = new Image();
        media.alt = "";
      }
      media.src = file.src;
      $(".footage", ship).replaceChildren(media);
      if (running) start();
    }
    function start() {
      clearTimeout(timer);
      timer = setTimeout(advance, kind === "clips" ? 12000 : 5800);
      if (media.tagName === "VIDEO") media.play().catch(() => {});
    }
    advance();
    flights.push(active => {
      clearTimeout(timer);
      if (active) start();
      else media.pause?.();
    });
  }
  let running = false, visible = false, browsing = false;
  let paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
  addFlight("builds", [deck(builds, builds?.builds || [], "images")]);
  addFlight("clips", ["pixelutilities", "morphicgames"].map(id =>
    deck(suite, suite?.plugins?.filter(p => p.id === id) || [], "clips")));
  if (!flights.length) return;
  toggle.hidden = false;
  function update() {
    running = visible && !paused && !browsing && !document.hidden && !$("dialog[open]");
    fleet.classList.toggle("moving", running);
    toggle.textContent = paused ? "▶" : "Ⅱ";
    toggle.title = (paused ? "Play" : "Pause") + " airship previews";
    toggle.setAttribute("aria-label", toggle.title);
    flights.forEach(setPlaying => setPlaying(running));
  }
  toggle.onclick = () => { paused = !paused; update(); };
  document.addEventListener("visibilitychange", update);
  const observer = new MutationObserver(update);
  document.querySelectorAll("dialog").forEach(d => observer.observe(d, {attributeFilter:["open"]}));
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); }).observe(fleet);
  update();
})();
