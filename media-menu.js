"use strict";

const mediaMenu = (() => {
  const icons = {
    open: "M2 2h5v2H4v3H2zm7 0h5v5h-2V4H9zM2 9h2v3h3v2H2zm10 0h2v5H9v-2h3z",
    next: "M2 3h2v2h3v2h3v2H7v2H4v2H2zm10 0h2v10h-2z",
    grid: "M2 2h5v5H2zm7 0h5v5H9zM2 9h5v5H2zm7 0h5v5H9z",
    restart: "M2 2h2v2h7v2h2v2h2v4h-2v2H5v-2h7V8h-2V6H4v2H2z",
    play: "M4 2h2v2h3v2h3v4H9v2H6v2H4z",
    pause: "M3 2h4v12H3zM9 2h4v12H9z",
    muted: "M1 6h3V4h2V2h2v12H6v-2H4v-2H1zM10 5h2v2h-2zm4 0h2v2h-2zm-2 2h2v2h-2zm-2 2h2v2h-2zm4 0h2v2h-2z",
    sound: "M1 6h3V4h2V2h2v12H6v-2H4v-2H1zM10 5h2v6h-2zM13 3h2v10h-2z"
  };
  let closeCurrent;

  // Start on the four sides. If something is in the way, try nearby rows
  // and columns, preferring free space over covering controls or another ship.
  function arrange(menu, anchor, point) {
    const bounds = anchor.getBoundingClientRect();
    const ship = anchor.closest(".ship");
    const {width: w, height: h} = menu.firstElementChild.getBoundingClientRect();
    const gap = 10;
    const cx = point?.x ?? bounds.left + bounds.width / 2;
    const cy = point?.y ?? bounds.top + bounds.height / 2;
    const dx = w / 2 + gap + (ship ? bounds.width / 2 : 18);
    const dy = h / 2 + gap + (ship ? bounds.height / 2 : 14);
    let targets = [[0,-dy],[dx,0],[0,dy],[-dx,0]];
    const zone = ship ? document.querySelector("#home") : anchor.closest("dialog") || document;
    const selector = ship
      ? ".ship svg, .billboard, .summary, .hero-actions a, header a, header button, .scene-controls button, #work h2, .filters"
      : ".deck, .start, .project-controls button, .thumbnails, .media-footer, .asset .actions, header";
    const obstacles = [...zone.querySelectorAll(selector)].map(el => el.getBoundingClientRect()).filter(r => r.width && r.height);
    if (ship) {
      const title = document.createRange();
      title.selectNodeContents(zone.querySelector("h1"));
      obstacles.push(title.getBoundingClientRect());
      title.selectNodeContents(zone.querySelector(".intro .eyebrow"));
      obstacles.push(title.getBoundingClientRect());
    }
    const placed = [];
    const overlap = (x,y,r) =>
      Math.max(0, Math.min(x+w+6,r.right)-Math.max(x-6,r.left)) *
      Math.max(0, Math.min(y+h+6,r.bottom)-Math.max(y-6,r.top));
    const right = document.documentElement.clientWidth - w - gap;
    const bottom = innerHeight - h - gap;
    if (ship) {
      const step = h + gap, stride = w + gap;
      const candidates = [];
      for (const side of [-1,1]) {
        for (let shift=-2; shift<=2; shift+=.25) {
          candidates.push(targets.map((_,i) => [
            side * (dx + (i===1 || i===2 ? 24 : 0)), (i-1.5+shift)*step
          ]));
          for (const offset of [0,12,24]) {
            candidates.push(targets.map((_,i) => [
              side * (dx + i%2*stride + offset), (Math.floor(i/2)-.5+shift)*step
            ]));
          }
          candidates.push(targets.map((_,i) => [
            (i-1.5+shift)*stride, side * (dy + (i===1 || i===2 ? 22 : 0))
          ]));
          candidates.push(targets.map((_,i) => [
            (i%2-.5+shift)*stride, side * (dy + Math.floor(i/2)*step)
          ]));
        }
      }
      let best = Infinity;
      for (const layout of candidates) {
        const compact = layout[0][1] === layout[1][1];
        let score = compact && innerWidth > 760 ? 150 : 0;
        for (const [a,b] of layout) {
          const x=cx+a-w/2, y=cy+b-h/2;
          if (x<gap || y<gap || x>right || y>bottom || obstacles.some(r=>overlap(x,y,r))) {
            score=Infinity;
            break;
          }
          score+=Math.hypot(a,b);
        }
        if (score<best) { best=score; targets=layout; }
      }
    }
    for (const [i,button] of [...menu.children].entries()) {
      const [tx,ty] = targets[i];
      let best = Infinity;
      let left, top;
      for (const [ox,oy] of targets) {
        for (let col=-2; col<=2; col++) for (let row=-4; row<=4; row++) {
          const x = Math.max(gap,Math.min(right, cx + ox - w/2 + col*(w+gap)));
          const y = Math.max(gap,Math.min(bottom, cy + oy - h/2 + row*(h+gap)));
          if (placed.some(r=>overlap(x,y,r))) continue;
          const a = x+w/2-cx, b = y+h/2-cy;
          let score = Math.hypot(a-tx,b-ty) + .45*Math.hypot(a,b);
          if (Math.abs(a)<w/2+5 && Math.abs(b)<h/2+5) score += 10000;
          if (ship) score += overlap(x,y,bounds)*10;
          else score += (w*h - Math.min(w*h,overlap(x,y,bounds))) * .25;
          for (const r of obstacles) score += overlap(x,y,r);
          if (score < best) { best=score; left=x; top=y; }
        }
      }
      if (left === undefined) { menu.classList.add("stacked"); return; }
      placed.push({left,top,right:left+w,bottom:top+h});
      button.style.left = left + "px";
      button.style.top = top + "px";
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
        button.animate([
          {opacity:0, transform:"translate("+ (cx-left-w/2)*.3 +"px,"+ (cy-top-h/2)*.3 +"px) scale(.84)"},
          {opacity:1, transform:"none"}
        ], {duration:160, delay:i*22, easing:"steps(5)", fill:"backwards"});
      }
    }
  }

  return function attach(target, anchor, actions, onChange = () => {}) {
    target.setAttribute("aria-haspopup", "menu");
    target.setAttribute("aria-expanded", "false");
    target.title = "Right-click for options";
    function open(event, keyboard = false) {
      event.preventDefault();
      event.stopPropagation();
      const wasOpen = target.getAttribute("aria-expanded") === "true";
      closeCurrent?.();
      if (wasOpen) return;
      const menu = document.createElement("div");
      menu.className = "media-menu";
      menu.setAttribute("role", "menu");
      menu.setAttribute("aria-label", "Media options");
      menu.setAttribute("popover", "manual");
      const root = document.fullscreenElement || target.closest("dialog") || document.body;
      const controller = new AbortController();
      const options = {capture:true, signal:controller.signal};
      const focusBack = target.closest("pixel-player")?.querySelector(".play") || target;
      function close(restore=false) {
        controller.abort();
        menu.remove();
        target.setAttribute("aria-expanded", "false");
        closeCurrent = null;
        onChange(false);
        if (restore) focusBack.focus({preventScroll:true});
      }
      closeCurrent = close;
      for (const [icon,text,run] of actions()) {
        const button = document.createElement("button");
        button.type = "button";
        button.setAttribute("role","menuitem");
        button.tabIndex = -1;
        const svg = document.createElementNS("http://www.w3.org/2000/svg","svg");
        svg.setAttribute("aria-hidden","true");
        svg.setAttribute("viewBox","0 0 16 16");
        const path = document.createElementNS(svg.namespaceURI,"path");
        path.setAttribute("d",icons[icon] || icons.open);
        svg.append(path);
        button.append(svg,text);
        button.onclick = () => { close(keyboard); run(); };
        menu.append(button);
      }
      onChange(true);
      target.setAttribute("aria-expanded","true");
      root.append(menu);
      menu.showPopover?.();
      const point = keyboard || target.matches(".ship") ? null : {x:event.clientX,y:event.clientY};
      arrange(menu,anchor,point);
      if (keyboard) menu.firstElementChild.focus({preventScroll:true});
      document.addEventListener("pointerdown", e => {
        if (!menu.contains(e.target) && !(e.button===2 && target.contains(e.target))) close();
      },options);
      document.addEventListener("keydown", e => {
        if (e.key === "Tab") { close(true); return; }
        e.preventDefault();
        e.stopPropagation();
        if (e.key === "Escape") return close(true);
        const buttons = [...menu.children];
        const index = buttons.indexOf(document.activeElement);
        if (e.key === "Enter" || e.key === " ") return buttons[Math.max(0,index)].click();
        if (e.key.startsWith("Arrow")) {
          const step = ["ArrowUp","ArrowLeft"].includes(e.key) ? -1 : 1;
          buttons[(index+step+buttons.length)%buttons.length].focus({preventScroll:true});
        }
      },options);
      const origin = anchor.getBoundingClientRect();
      for (const eventName of ["resize","scroll","blur","fullscreenchange","close"]) {
        window.addEventListener(eventName, e => {
          if ((e.type==="blur" || e.type==="resize") && e.target!==window) return;
          if (e.type==="scroll") {
            const now = anchor.getBoundingClientRect();
            if (now.top===origin.top && now.left===origin.left) return;
          }
          if (e.target===window || !menu.contains(e.target)) close();
        },options);
      }
    }
    let hold, held = false;
    target.addEventListener("pointerdown", e => {
      clearTimeout(hold);
      held = false;
      if (e.pointerType !== "touch" || !e.isPrimary) return;
      hold = setTimeout(() => { held = true; open(e); }, 550);
    });
    for (const type of ["pointerup","pointercancel","pointerleave"]) {
      target.addEventListener(type, () => clearTimeout(hold));
    }
    target.addEventListener("click", e => {
      if (!held || !e.detail) return;
      held=false;
      e.preventDefault();
      e.stopImmediatePropagation();
    },true);
    target.addEventListener("contextmenu", e => {
      clearTimeout(hold);
      if (held) { e.preventDefault(); return; }
      if (e.pointerType === "touch") held=true;
      open(e, !e.clientX && !e.clientY);
    });
    (target.closest("pixel-player") || target).addEventListener("keydown", e => {
      if (e.key==="ContextMenu" || (e.shiftKey && e.key==="F10")) open(e,true);
    });
  };
})();
