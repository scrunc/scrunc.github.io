"use strict";

const $ = (selector, root = document) => root.querySelector(selector);
const all = (selector, root = document) => [...root.querySelectorAll(selector)];
const template = id => $(id).content.firstElementChild.cloneNode(true);
const categories = {
  builds: { label: "Builds", singular: "Build", icon: "image", empty: "No screenshots yet" },
  projects: { label: "Projects", singular: "Project", icon: "code", empty: "No projects yet" },
};
function icon(name) {
  const img = new Image();
  img.alt = "";
  img.src = "icons/" + name + ".svg";
  return img;
}
function linkTo(link, url) {
  link.hidden = !/^https:\/\//i.test(url || "");
  if (!link.hidden) link.href = url;
  else link.removeAttribute("href");
}

// Fixed positions avoid flickering when the page reloads.
const stars = $(".stars");
for (let n = 1; n <= 97; n++) {
  const star = document.createElement("i");
  const x = (n * 39.274) % 100;
  const y = (n * 37.83) % 40;
  if ((x > 62 && x < 97 && y > 11) || (x < 38 && y > 22) || (x > 79 && y < 14)) continue;
  if (y < 15 && n % 11 === 0) continue;
  star.style.left = x + "%";
  star.style.top = y + "%";
  star.style.opacity = (n % 5 + 1) * .15;
  if (n % 11 === 0) star.className = "spark";
  stars.append(star);
}
function lightScene(light) {
  document.body.dataset.scene = light;
  for (const button of all("[data-light]")) {
    button.setAttribute("aria-pressed", button.dataset.light === light);
  }
}
try { if (localStorage.getItem("light") === "night") lightScene("night"); } catch {}
for (const button of all("[data-light]")) {
  button.onclick = () => {
    lightScene(button.dataset.light);
    try { localStorage.setItem("light", button.dataset.light); } catch {}
  };
}

const menu = $(".menu");
const nav = $("nav");
function toggleMenu(open) {
  menu.setAttribute("aria-expanded", open);
  menu.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  $("img", menu).src = open ? "icons/close.svg" : "icons/menu.svg";
  nav.classList.toggle("open", open);
}
menu.onclick = () => toggleMenu(!nav.classList.contains("open"));
document.addEventListener("click", event => {
  if (!menu.contains(event.target) && nav.classList.contains("open")) toggleMenu(false);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && nav.classList.contains("open")) {
    toggleMenu(false);
    menu.focus();
  }
});

for (const dialog of all("dialog")) {
  $(".close", dialog).onclick = () => dialog.close();
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
}

const contact = $("#contact");
const handle = $(".copy strong", contact);
const feedback = $(".feedback", contact);
handle.textContent = portfolio.discord.username;
linkTo($("a", contact), portfolio.discord.profile);
linkTo($(".invite"), portfolio.discord.profile);
for (const photo of all(".portrait")) photo.src = portfolio.discord.avatar || "brand.svg";
for (const button of all("[data-contact]")) {
  button.onclick = () => {
    feedback.textContent = "";
    contact.showModal();
  };
}
$(".copy", contact).onclick = async () => {
  try {
    await navigator.clipboard.writeText(handle.textContent);
    feedback.textContent = "Username copied";
  } catch {
    window.getSelection().selectAllChildren(handle);
    feedback.textContent = "Select and copy the username above";
  }
};

const isVideo = item => item?.type === "video" || /\.(mp4|webm|mov|m4v)(?:[?#]|$)/i.test(item?.src);
const gallery = $(".gallery");
function projectMedia(project) {
  const media = project.media || [];
  const images = media.filter(item => !isVideo(item));
  const clips = [...media.filter(isVideo), ...(project.clips || [])];
  if (!images.length && !clips.length && project.cover) images.push({ src: project.cover });
  return { images, clips };
}

function projectCard(project, parent) {
  const card = template("#card");
  const category = parent?.category || project.category;
  const { singular, icon: name } = categories[category];
  const { images, clips } = projectMedia(project);
  const first = images[0] || clips[0];
  const count = project.plugins?.length;
  const builds = project.builds?.length;
  card.classList.toggle("featured", !!project.featured);
  card.dataset.category = category;
  card.setAttribute("aria-haspopup", "dialog");
  $(".eyebrow", card).textContent = [
    project.platform || singular,
    count && count + (count === 1 ? " plugin" : " plugins"),
    builds && builds + (builds === 1 ? " build" : " builds"),
    clips.length && clips.length + (clips.length === 1 ? " clip" : " clips"),
  ].filter(Boolean).join(" · ");
  $("strong", card).textContent = project.title || project.name;
  $(".teaser", card).textContent = project.summary || "";
  if (project.builds) $(".explore span", card).textContent = "Browse builds";
  if (!project.featured) $(".explore", card).remove();
  const cover = $(".cover", card);
  cover.setAttribute("aria-hidden", "true");
  const source = project.banner || project.cover || first?.poster || first?.src;
  const fallback = () => {
    const empty = document.createElement("span");
    empty.className = "fallback";
    if (project.wordmark) {
      const text = document.createElement("span");
      text.className = "wordmark";
      text.textContent = project.wordmark;
      empty.append(text);
    } else empty.append(icon(name));
    cover.replaceChildren(empty);
  };
  if (source) {
    let preview;
    if (!project.banner && !project.cover && !first?.poster && !images.length) {
      preview = document.createElement("video");
      preview.muted = true;
      preview.playsInline = true;
      preview.preload = "metadata";
    } else {
      preview = new Image();
      preview.alt = "";
      preview.loading = "lazy";
    }
    preview.onerror = fallback;
    preview.src = source;
    cover.append(preview);
    if (clips.length && !images.length && !count && !builds) {
      const play = document.createElement("span");
      play.className = "play";
      play.append(icon("play"));
      cover.append(play);
    }
  } else fallback();
  card.onclick = () => visit(project, parent);
  return card;
}

function renderGallery(filter) {
  const projects = portfolio.projects.filter(p => categories[p.category] && (filter === "all" || p.category === filter));
  const cards = projects.flatMap(project => filter === "builds" && project.builds?.length
    ? project.builds.map(build => projectCard(build, project))
    : [projectCard(project)]);
  gallery.replaceChildren(...cards);
  if (!projects.length) {
    for (const [key, category] of Object.entries(categories)) {
      if (filter !== "all" && filter !== key) continue;
      const slot = template("#empty-work");
      slot.dataset.category = key;
      $("img", slot).src = "icons/" + category.icon + ".svg";
      $("h3", slot).textContent = category.label;
      $("p", slot).textContent = category.empty;
      gallery.append(slot);
    }
  }
  $("#results").textContent = cards.length + (cards.length === 1 ? " item" : " items");
}
for (const button of all("[data-filter]")) {
  button.onclick = () => {
    for (const option of all("[data-filter]")) option.setAttribute("aria-pressed", option === button);
    renderGallery(button.dataset.filter);
  };
}
renderGallery("all");

const dialog = $("#project");
const viewer = $(".viewer", dialog);
const pager = $(".pager", dialog);
const mediaFooter = $(".media-footer", dialog);
const sections = $(".project-sections", dialog);
const entryList = $(".entry-list", dialog);
const back = $(".back", dialog);
const banner = $(".banner", dialog);
let previousScroll = 0;

function visit(project, parent, source) {
  if (project.id) {
    const path = parent ? parent.id + "/" + project.id : project.id;
    history.replaceState(null, "", "#" + path);
  }
  openProject(project, parent, source);
}
function openProject(project, parent, source) {
  const { images, clips } = projectMedia(project);
  const entries = project.plugins || project.builds;
  const category = parent?.category || project.category;
  const title = project.title || project.name;
  dialog.dataset.category = category;
  back.hidden = !parent;
  if (parent) {
    $("span", back).textContent = parent.title;
    back.onclick = () => {
      visit(parent);
      dialog.scrollTop = previousScroll;
      const child = entryList.children[(parent.plugins || parent.builds).indexOf(project)];
      $("button", child).focus({ preventScroll: true });
      $("button", child).scrollIntoView({ block: "nearest", behavior: "instant" });
    };
  }
  banner.hidden = !project.banner || project.banner === images[0]?.src;
  banner.onerror = () => { banner.hidden = true; };
  if (project.banner) banner.src = project.banner;
  else banner.removeAttribute("src");
  $(".eyebrow", dialog).textContent = project.platform || (parent?.plugins ? "Plugin" : categories[category].singular);
  $("#project-title").textContent = title;
  $(".description", dialog).textContent = project.description || "";
  linkTo($(".details a", dialog), project.url);
  $(".details a", dialog).firstChild.textContent = project.urlLabel ? project.urlLabel + " " :
    project.url?.startsWith("https://www.planetminecraft.com/") ? "View on Planet Minecraft " :
    project.url?.startsWith("https://github.com/") ? "View on GitHub " :
    project.url?.startsWith("https://discord.gg/") ? "Contact on Discord " : "Visit project ";
  linkTo($(".release", dialog), project.release);

  entryList.replaceChildren();
  for (const entry of entries || []) {
    const row = document.createElement("li");
    const button = document.createElement("button");
    const thumb = entry.banner || entry.cover || entry.media?.[0]?.src || entry.clips?.[0]?.poster;
    if (thumb) {
      const image = new Image();
      image.alt = "";
      image.loading = "lazy";
      image.onerror = () => image.remove();
      image.src = thumb;
      button.append(image);
    }
    const name = document.createElement("strong");
    const about = document.createElement("span");
    name.textContent = entry.name || entry.title;
    name.append(icon("arrow-right"));
    about.textContent = entry.summary || entry.description || "";
    button.append(name, about);
    button.onclick = () => {
      previousScroll = dialog.scrollTop;
      visit(entry, project);
    };
    row.append(button);
    entryList.append(row);
  }

  let media = [];
  const strip = $(".thumbnails", dialog);
  let index = 0;
  function show(offset) {
    if (!media.length) return;
    index = (index + offset + media.length) % media.length;
    const item = media[index];
    const video = media === clips;
    const element = document.createElement(video ? "video" : "img");
    if (video) {
      element.controls = true;
      element.playsInline = true;
      element.preload = "metadata";
      element.setAttribute("aria-label", item.title || item.alt || title);
      if (item.poster || project.cover) element.poster = item.poster || project.cover;
      if (item.captions) {
        const track = document.createElement("track");
        track.kind = "captions";
        track.srclang = item.language || "en";
        track.src = item.captions;
        track.default = true;
        element.append(track);
      }
    } else element.alt = item.alt || item.title || title;
    element.onerror = () => {
      if (!viewer.contains(element)) return;
      const message = document.createElement("p");
      message.textContent = "This file could not be loaded.";
      viewer.replaceChildren(message);
    };
    viewer.replaceChildren(video && window.pixelPlayer ? pixelPlayer(element) : element);
    element.src = item.src;
    $(".media-name", mediaFooter).textContent = item.title || "";
    mediaFooter.hidden = !item.title && media.length < 2;
    $("span", pager).textContent = (index + 1) + " / " + media.length;
    Array.from(strip.children).forEach((button, i) => button.setAttribute("aria-pressed", i === index));
    const active = strip.children[index];
    if (active) strip.scrollLeft = active.offsetLeft - (strip.clientWidth - active.offsetWidth) / 2;
  }
  function selectSection(items, initial) {
    for (const button of sections.children) {
      button.setAttribute("aria-pressed", button.dataset.section === items.label);
    }
    viewer.replaceChildren();
    entryList.hidden = items.entries !== entries || !entries?.length;
    media = items.entries === entries ? [] : items.entries;
    strip.replaceChildren();
    strip.hidden = media.length < 2;
    strip.classList.toggle("clip-strip", media === clips);
    strip.setAttribute("aria-label", media === clips ? "Choose a clip" : "Choose a screenshot");
    if (!strip.hidden) media.forEach((photo, i) => {
      const button = document.createElement("button");
      const thumbnail = new Image();
      thumbnail.src = media === clips ? photo.poster || "icons/video.svg" : photo.src;
      thumbnail.alt = media === clips ? "" : photo.alt || "Photo " + (i + 1);
      button.append(thumbnail);
      if (media === clips) button.append(photo.title || "Clip " + (i + 1));
      button.onclick = () => show(i - index);
      strip.append(button);
    });
    index = 0;
    pager.hidden = media.length < 2;
    mediaFooter.hidden = true;
    if (media.length) show(Math.max(0, media.findIndex(item => item.src === initial)));
    viewer.hidden = !media.length;
  }
  const groups = [];
  if (entries) groups.push({ label: project.builds ? "Builds" : "Plugins", entries });
  if (images.length) groups.push({ label: "Screenshots", entries: images });
  if (clips.length) groups.push({ label: "Clips", entries: clips });
  sections.replaceChildren();
  for (const group of groups) {
    const button = document.createElement("button");
    button.dataset.section = group.label;
    button.textContent = group.label + " (" + group.entries.length + ")";
    button.onclick = () => {
      if (button.getAttribute("aria-pressed") !== "true") selectSection(group);
    };
    sections.append(button);
  }
  sections.hidden = groups.length < 2;
  selectSection(groups.find(group => source && group.entries.some(item => item.src === source)) || groups[0] || {entries: []}, source);
  $("button:first-child", pager).onclick = () => show(-1);
  $("button:last-child", pager).onclick = () => show(1);
  dialog.onkeydown = event => {
    if (pager.hidden || event.target.closest("video, pixel-player")) return;
    if (event.key === "ArrowLeft") show(-1);
    if (event.key === "ArrowRight") show(1);
  };
  dialog.dataset.path = location.hash;
  if (!dialog.open) dialog.showModal();
  if (parent) back.focus({ preventScroll: true });
  dialog.scrollTop = 0;
}
dialog.onclose = () => {
  if (dialog.open) return;
  viewer.replaceChildren();
  previousScroll = 0;
  if (location.hash === dialog.dataset.path && linkedProject()) history.replaceState(null, "", "#work");
};
function linkedProject() {
  const [id, childId] = location.hash.slice(1).split("/");
  const root = portfolio.projects.find(project => project.id && project.id === id);
  if (!root) return;
  const child = childId && (root.plugins || root.builds)?.find(entry => entry.id === childId);
  return child ? [child, root] : [root];
}
function followProjectLink() {
  const project = linkedProject();
  if (project) {
    $("#work").scrollIntoView({ behavior: "instant" });
    openProject(...project);
  } else if (dialog.open) dialog.close();
}
window.addEventListener("hashchange", followProjectLink);
followProjectLink();

const partners = $(".partners");
if (!portfolio.collaborators.length) {
  const empty = document.createElement("p");
  empty.className = "empty-partners";
  empty.append(icon("users"), "Collaborators coming soon");
  partners.append(empty);
}
for (const person of portfolio.collaborators) {
  const group = person.group?.trim() || "Collaborators";
  const heading = document.createElement("h3");
  heading.className = "eyebrow";
  heading.textContent = group;
  const linked = /^https:\/\//i.test(person.url || "");
  const partner = document.createElement(linked ? "a" : "div");
  if (linked) linkTo(partner, person.url);
  partner.className = "partner";
  partner.dataset.kind = group === "Previously owned" ? "owner" : linked ? "person" : "server";
  partner.append(heading);
  const initial = document.createElement("span");
  initial.textContent = person.name[0];
  if (person.logo) {
    const logo = new Image();
    logo.alt = "";
    logo.loading = "lazy";
    logo.onerror = () => logo.replaceWith(initial);
    logo.src = person.logo;
    partner.append(logo);
  } else partner.append(initial);
  const name = document.createElement("strong");
  name.textContent = person.name;
  if (person.role) {
    const role = document.createElement("small");
    role.textContent = person.role;
    name.append(role);
  }
  partner.append(name);
  partners.append(partner);
}

function carousel() {
  const frame = $(".carousel");
  const controls = $(".rotation");
  const cards = all(".partner", frame);
  if (cards.length < 2) return;
  const [prev, next, toggle] = all("button", controls);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let paused = motion.matches, visible = false, hovering = false, timer;
  const dots = cards.map((card, i) => {
    const button = document.createElement("button");
    button.setAttribute("aria-label", "Show " + portfolio.collaborators[i].name);
    button.onclick = () => move(i - cards.indexOf(partners.firstElementChild));
    $(".positions", controls).append(button);
    return button;
  });
  function schedule() {
    clearTimeout(timer);
    toggle.textContent = paused ? "▶" : "Ⅱ";
    toggle.title = (paused ? "Play" : "Pause") + " carousel";
    toggle.setAttribute("aria-label", toggle.title);
    if (visible && !document.hidden && !paused && !hovering && !controls.hidden &&
        !partners.matches(":focus-within") && !$("dialog[open]")) {
      timer = setTimeout(() => move(1), 4500);
    }
  }
  function move(delta) {
    const count = Number(getComputedStyle(partners).getPropertyValue("--count"));
    controls.hidden = cards.length <= count;
    if (controls.hidden) delta = -cards.indexOf(partners.firstElementChild);
    for (let i = 0; i < Math.abs(delta); i++) {
      if (delta > 0) partners.append(partners.firstElementChild);
      else partners.prepend(partners.lastElementChild);
    }
    Array.from(partners.children).forEach((card, i) => { card.hidden = i >= count; });
    dots.forEach((dot, i) => dot.setAttribute("aria-current", cards[i] === partners.firstElementChild));
    if (delta && !motion.matches) partners.animate([
      {transform: "translateX(" + Math.sign(delta) * 24 + "px)", opacity: .5},
      {transform: "translateX(0)", opacity: 1}
    ], {duration: 320, easing: "ease-out"});
    schedule();
  }
  prev.onclick = () => move(-1);
  next.onclick = () => move(1);
  toggle.onclick = () => { paused = !paused; schedule(); };
  partners.onmouseenter = () => { hovering = true; schedule(); };
  partners.onmouseleave = () => { hovering = false; schedule(); };
  frame.onfocusin = schedule;
  frame.onfocusout = () => queueMicrotask(schedule);
  let start;
  partners.ontouchstart = e => { start = e.touches[0]; };
  partners.ontouchend = e => {
    const end = e.changedTouches[0], dx = start.clientX - end.clientX;
    if (Math.abs(dx) > Math.max(42, Math.abs(start.clientY - end.clientY))) move(Math.sign(dx));
  };
  document.addEventListener("visibilitychange", schedule);
  new ResizeObserver(() => move(0)).observe(partners);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); }).observe(frame);
  const observer = new MutationObserver(schedule);
  all("dialog").forEach(d => observer.observe(d, {attributeFilter:["open"]}));
  move(0);
}
carousel();
