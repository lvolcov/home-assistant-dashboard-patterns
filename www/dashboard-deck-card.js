const BLOCKED = "button, a, input, select, textarea, [role=slider], [role=switch], [role=button], ha-slider, mwc-slider, hui-thermostat-card, video";
export function swipeDirection(dx, dy, elapsed) {
  return elapsed <= 750 && Math.abs(dx) >= 65 && Math.abs(dx) > Math.abs(dy) * 1.45
    ? (dx > 0 ? -1 : 1) : 0;
}

export function dragOffset(dx, index, length, width) {
  if ((dx > 0 && index === 0) || (dx < 0 && index === length - 1)) return dx / 5;
  return Math.min(width, Math.max(-width, dx));
}

export function releaseDirection(dx, dy, elapsed, width) {
  if (Math.abs(dx) <= Math.abs(dy) * 1.45) return 0;
  return Math.abs(dx) >= Math.min(width * 0.16, 200)
    ? -Math.sign(dx) : swipeDirection(dx, dy, elapsed);
}

class DashboardDeckCard extends (globalThis.HTMLElement ?? class {}) {
  constructor() {
    super();
    this.attachShadow({mode:"open"});
    this.syncHash = () => this.select(this.indexFromHash(), false);
  }
  setConfig(config) {
    if (!Array.isArray(config.pages) || !config.pages.length || config.pages.some(page => !page.panels?.length)) {
      throw new Error("Configure pages with at least one panel each.");
    }
    this.config = config;
    this.initial = Math.max(0, config.pages.findIndex(page => page.id === config.initial));
    this.pending = 0;
    this.active = -1;
    this.touch = null;
    clearTimeout(this.cleanup);
    this.visible = new Set();
    this.tabChoices = new WeakMap();
    this.shadowRoot.innerHTML = `
      <style>
        :host { display:block; height:var(--deck-height,100dvh); min-width:0; color:var(--primary-text-color); }
        .deck { height:100%; display:grid; grid-template-rows:36px minmax(0,1fr); box-sizing:border-box; padding:5px 7px 7px; gap:5px; }
        nav { display:flex; justify-content:center; gap:5px; min-width:0; }
        button { font:inherit; color:inherit; background:var(--card-background-color,#17212b); border:1px solid var(--divider-color,#3a4755);
          cursor:pointer; border-radius:7px; padding:3px 12px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
        nav button { flex:1; min-width:0; max-width:250px; }
        button[aria-pressed=true] { border-color:var(--primary-color); font-weight:650; }
        .viewport { min-height:0; min-width:0; overflow:hidden; touch-action:pan-y; overscroll-behavior-x:contain; }
        .track { display:flex; height:100%; transition:transform 300ms cubic-bezier(.22,.8,.25,1); }
        .track.dragging { transition:none; }
        .panels { display:grid; grid-template-columns:var(--columns); gap:8px; min-height:0; min-width:0;
          flex:0 0 100%; box-sizing:border-box; }
        section { min-width:0; min-height:0; display:grid; grid-template-rows:auto minmax(0,1fr); border-radius:12px;
          border:1px solid var(--divider-color,#3a4755); background:var(--secondary-background-color,#111923); overflow:hidden; }
        header { display:flex; align-items:center; gap:5px; padding:5px 8px; min-height:18px; flex-wrap:wrap; }
        h2 { flex:1; margin:0; font-size:.85rem; line-height:1.25; }
        .tabs { display:flex; flex-wrap:wrap; gap:3px; }
        .tabs button { font-size:.72rem; min-height:25px; padding:2px 6px; }
        .content { display:flex; flex-direction:column; gap:5px; overflow:auto; overscroll-behavior:contain; min-width:0; padding:0 5px 5px; }
        .content > * { display:block; width:100%; flex:none; box-sizing:border-box; min-width:0; }
        .content > :is(hui-grid-card, hui-horizontal-stack-card) { height:auto !important; }
        .balanced > * { flex:1 0 auto; display:grid; align-content:center; }
        .fill > :only-child { display:grid; flex:1 0 auto; }
        .error { margin:6px; }
        @media (prefers-reduced-motion:reduce) { .track { transition:none; } }
        @media (max-width:650px) { .panels { grid-template-columns:minmax(0,1fr); overflow:auto; align-content:start; } section { min-height:200px; } }
      </style>
      <div class="deck"><nav aria-label="Dashboard pages"></nav><div class="viewport"><div class="track"></div></div></div>`;
    this.nav = this.shadowRoot.querySelector("nav");
    this.viewport = this.shadowRoot.querySelector(".viewport");
    this.track = this.shadowRoot.querySelector(".track");
    this.track.classList.add("dragging");
    this.slides = [];
    this.config.pages.forEach((page, index) => {
      const button = this.button(page.label, () => this.select(index));
      this.nav.append(button);
      const slide = document.createElement("div");
      slide.className = "panels";
      slide.dataset.page = page.id;
      slide.style.setProperty("--columns", page.columns ?? `repeat(${page.panels.length},minmax(0,1fr))`);
      this.slides.push(slide);
      this.track.append(slide);
    });
    this.viewport.addEventListener("touchstart", (e) => {
      this.touch = null;
      if (e.touches.length !== 1 || e.composedPath().some(node => node?.matches?.(BLOCKED))) return;
      const touch = e.touches[0];
      this.touch = { x:touch.clientX, y:touch.clientY, time:performance.now() };
    }, {passive:true});
    this.viewport.addEventListener("touchmove", (e) => {
      const start = this.touch;
      if (!start || e.touches.length !== 1) return;
      const touch = e.touches[0];
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (!start.dragging) {
        if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) this.touch = null;
        if (!this.touch || Math.abs(dx) < 10 || Math.abs(dx) <= Math.abs(dy) * 1.45) return;
        start.dragging = true;
        clearTimeout(this.cleanup);
        this.track.classList.add("dragging");
      }
      this.mount(this.active - Math.sign(dx));
      this.position(dragOffset(dx, this.active, this.slides.length, this.viewport.clientWidth));
    }, {passive:true});
    this.viewport.addEventListener("touchcancel", () => this.finishTouch(), {passive:true});
    this.viewport.addEventListener("touchend", (e) => this.finishTouch(e.changedTouches[0]), {passive:true});
    this.select(this.indexFromHash(), false);
    requestAnimationFrame(() => {
      if (!this.touch?.dragging) this.track.classList.remove("dragging");
    });
  }
  finishTouch(touch) {
    const start = this.touch;
    this.touch = null;
    if (!start?.dragging) return;
    this.track.classList.remove("dragging");
    const direction = touch ? releaseDirection(touch.clientX - start.x, touch.clientY - start.y,
      performance.now() - start.time, this.viewport.clientWidth) : 0;
    this.select(this.slides[this.active + direction] ? this.active + direction : this.active);
  }
  connectedCallback() { window.addEventListener("hashchange", this.syncHash); }
  disconnectedCallback() { window.removeEventListener("hashchange", this.syncHash); }
  set hass(hass) {
    this._hass = hass;
    for (const card of this.visible ?? []) card.hass = hass;
  }
  indexFromHash() {
    const index = this.config.pages.findIndex(page => location.hash === `#${page.id}`);
    return index < 0 ? this.initial : index;
  }
  button(label, action) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", action);
    return button;
  }
  select(index, writeHash = true) {
    const page = this.config?.pages[index];
    if (!page) return;
    const previous = this.active;
    this.active = index;
    this.viewport.dataset.page = page.id;
    if (writeHash) history.replaceState(history.state, "", `#${page.id}`);
    this.nav.querySelectorAll("button").forEach((button, i) => button.setAttribute("aria-pressed", String(i === index)));
    this.slides.forEach((slide, i) => {
      if (previous >= 0 && i > Math.min(index, previous) && i <= Math.max(index, previous)) this.mount(i);
      slide.inert = i !== index;
      slide.setAttribute("aria-hidden", String(i !== index));
    });
    this.mount(index);
    this.position();
    clearTimeout(this.cleanup);
    this.cleanup = setTimeout(() => {
      this.slides.forEach((slide, i) => {
        if (i === this.active) return;
        for (const body of slide.querySelectorAll(".content")) {
          for (const entry of body.children) this.visible.delete(entry);
        }
        slide.replaceChildren();
      });
    }, 320);
  }
  position(dx = 0) {
    this.track.style.transform = `translate3d(calc(${-100 * this.active}% + ${dx}px),0,0)`;
  }
  mount(index) {
    const slide = this.slides[index];
    if (slide && !slide.childElementCount) slide.append(...this.config.pages[index].panels.map(panel => this.panel(panel)));
  }
  panel(panel) {
    const section = document.createElement("section");
    const header = document.createElement("header");
    const title = document.createElement("h2");
    title.textContent = panel.title;
    header.append(title);
    const body = document.createElement("div");
    body.className = "content";
    body.classList.toggle("balanced", Boolean(panel.balanced));
    body.classList.toggle("fill", Boolean(panel.fill));
    section.append(header, body);
    const tabs = panel.tabs ?? [{cards:panel.cards ?? []}];
    const controls = document.createElement("div");
    controls.className = "tabs";
    if (tabs.length > 1) header.append(controls);
    const choose = (index) => {
      this.tabChoices.set(panel, index);
      controls.querySelectorAll("button").forEach((button, i) => button.setAttribute("aria-pressed", String(i === index)));
      this.load(body, tabs[index].cards);
    };
    if (tabs.length > 1) tabs.forEach((tab, index) => controls.append(this.button(tab.label, () => choose(index))));
    choose(this.tabChoices.get(panel) ?? 0);
    return section;
  }
  async load(body, cards) {
    for (const card of body.children) this.visible.delete(card);
    const ticket = ++this.pending;
    body.dataset.load = ticket;
    body.replaceChildren();
    try {
      this.helpers ??= window.loadCardHelpers();
      const helpers = await this.helpers;
      if (body.dataset.load !== String(ticket) || !this.viewport.contains(body)) return;
      const elements = cards.map(config => helpers.createCardElement(config));
      elements.forEach(element => {
        if (this._hass) element.hass = this._hass;
        this.visible.add(element);
      });
      body.append(...elements);
    } catch {
      if (body.dataset.load !== String(ticket)) return;
      const error = document.createElement("p");
      error.className = "error";
      error.textContent = "Could not load this panel.";
      body.replaceChildren(error);
    }
  }
}
if (globalThis.customElements && !customElements.get("dashboard-deck-card")) {
  customElements.define("dashboard-deck-card", DashboardDeckCard);
}
