const BLOCKED = "button, a, input, select, textarea, [role=slider], [role=switch], [role=button], ha-slider, mwc-slider, hui-thermostat-card, video";
export function swipeDirection(dx, dy, elapsed) {
  return elapsed <= 750 && Math.abs(dx) >= 65 && Math.abs(dx) > Math.abs(dy) * 1.45
    ? (dx > 0 ? -1 : 1) : 0;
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
    this.shadowRoot.innerHTML = `
      <style>
        :host { display:block; height:var(--deck-height,100dvh); min-width:0; color:var(--primary-text-color); }
        .deck { height:100%; display:grid; grid-template-rows:36px minmax(0,1fr); box-sizing:border-box; padding:5px 7px 7px; gap:5px; }
        nav { display:flex; justify-content:center; gap:5px; }
        button { font:inherit; color:inherit; background:var(--card-background-color,#17212b); border:1px solid var(--divider-color,#3a4755);
          cursor:pointer; border-radius:7px; padding:3px 12px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
        nav button { flex:1; max-width:250px; }
        button[aria-pressed=true] { border-color:var(--primary-color); font-weight:650; }
        .panels { display:grid; grid-template-columns:repeat(var(--columns),minmax(0,1fr)); gap:8px; min-height:0; touch-action:pan-y; }
        section { min-width:0; min-height:0; display:grid; grid-template-rows:auto minmax(0,1fr); border-radius:12px;
          border:1px solid var(--divider-color,#3a4755); background:var(--secondary-background-color,#111923); overflow:hidden; }
        header { display:flex; align-items:center; gap:5px; padding:5px 8px; min-height:18px; flex-wrap:wrap; }
        h2 { flex:1; margin:0; font-size:.85rem; line-height:1.25; }
        .tabs { display:flex; flex-wrap:wrap; gap:3px; }
        .tabs button { font-size:.72rem; min-height:25px; padding:2px 6px; }
        .content { display:flex; flex-direction:column; gap:5px; overflow:auto; overscroll-behavior:contain; min-width:0; padding:0 5px 5px; }
        .content > * { display:block; width:100%; flex:none; box-sizing:border-box; min-width:0; }
        .content > hui-grid-card { height:auto !important; }
        .balanced > * { flex:1 0 auto; display:grid; align-content:center; }
        .error { margin:6px; }
        @media (max-width:650px) { .panels { grid-template-columns:minmax(0,1fr); overflow:auto; align-content:start; } section { min-height:200px; } }
      </style>
      <div class="deck"><nav aria-label="Dashboard pages"></nav><div class="panels"></div></div>`;
    this.nav = this.shadowRoot.querySelector("nav");
    this.area = this.shadowRoot.querySelector(".panels");
    this.config.pages.forEach((page, index) => {
      const button = this.button(page.label, () => this.select(index));
      this.nav.append(button);
    });
    this.area.addEventListener("touchstart", (e) => {
      this.touch = null;
      if (e.touches.length !== 1 || e.composedPath().some(node => node?.matches?.(BLOCKED))) return;
      const touch = e.touches[0];
      this.touch = { x:touch.clientX, y:touch.clientY, time:performance.now() };
    }, {passive:true});
    this.area.addEventListener("touchcancel", () => { this.touch = null; }, {passive:true});
    this.area.addEventListener("touchend", (e) => {
      const start = this.touch;
      this.touch = null;
      if (!start || !e.changedTouches.length) return;
      const touch = e.changedTouches[0];
      const direction = swipeDirection(touch.clientX - start.x, touch.clientY - start.y, performance.now() - start.time);
      if (direction) this.select(this.active + direction);
    }, {passive:true});
    this.select(this.indexFromHash(), false);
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
    if (!page || this.active === index && this.area.dataset.page === page.id) return;
    this.active = index;
    this.area.dataset.page = page.id;
    if (writeHash) history.replaceState(history.state, "", `#${page.id}`);
    this.nav.querySelectorAll("button").forEach((button, i) => button.setAttribute("aria-pressed", String(i === index)));
    this.visible = new Set();
    this.area.style.setProperty("--columns", page.panels.length);
    this.area.replaceChildren(...page.panels.map(panel => this.panel(panel)));
  }
  panel(panel) {
    const section = document.createElement("section");
    const header = document.createElement("header");
    const title = document.createElement("h2");
    title.textContent = panel.title;
    header.append(title);
    const body = document.createElement("div");
    body.className = panel.balanced ? "content balanced" : "content";
    section.append(header, body);
    const tabs = panel.tabs ?? [{cards:panel.cards ?? []}];
    const controls = document.createElement("div");
    controls.className = "tabs";
    if (tabs.length > 1) header.append(controls);
    const choose = (index) => {
      controls.querySelectorAll("button").forEach((button, i) => button.setAttribute("aria-pressed", String(i === index)));
      this.load(body, tabs[index].cards);
    };
    if (tabs.length > 1) tabs.forEach((tab, index) => controls.append(this.button(tab.label, () => choose(index))));
    choose(0);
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
      if (body.dataset.load !== String(ticket) || !this.area.contains(body)) return;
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
