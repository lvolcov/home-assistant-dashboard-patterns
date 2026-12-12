class HeatingPresetsCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
  }

  setConfig(config) {
    this.rooms = config.rooms;
    this.entityPrefix = config.entity_prefix ?? "input_number.demo_heat_";
    this.renderTable();
    this.refreshInputs();
  }

  set hass(hass) {
    this._hass = hass;
    this.refreshInputs();
  }

  renderTable() {
    const root = this.shadowRoot;
    root.innerHTML = `
      <style>
        ha-card { padding: 8px; }
        table { width: 100%; border-collapse: collapse; table-layout: fixed; }
        th, td { padding: 6px 3px; text-align: center; border-bottom: 1px solid var(--divider-color); }
        thead th { font-size: .85rem; }
        thead th:first-child { width: 30%; text-align: left; }
        tbody th { text-align: left; font-size: .85rem; font-weight: 500; overflow-wrap: anywhere; }
        .value, input { box-sizing: border-box; width: 100%; max-width: 84px; min-height: 38px;
          padding: 2px 3px; font: inherit; font-size: 1rem; text-align: center;
          color: var(--primary-text-color); background: var(--primary-background-color);
          border: 1px solid var(--divider-color); border-radius: 6px; appearance: textfield; }
        input::-webkit-inner-spin-button { appearance: none; }
        button:focus-visible, input:focus-visible { outline: 2px solid var(--primary-color); outline-offset: -2px; }
        .value { cursor: pointer; }
        .value[aria-expanded="true"] { border-color: var(--primary-color); color: var(--primary-text-color); }
        .editor { position: fixed; inset: auto; margin: 0; padding: 10px; box-sizing: border-box;
          width: min(230px, calc(100vw - 16px)); color: var(--primary-text-color);
          background: var(--card-background-color); border: 1px solid var(--divider-color);
          border-radius: 10px; box-shadow: 0 4px 20px #0004; }
        .editor strong { display: block; padding-bottom: 8px; font-size: .9rem; }
        .stepper, .actions { display: flex; align-items: center; justify-content: center; gap: 6px; }
        .actions { justify-content: flex-end; padding-top: 8px; }
        .editor button { min-width: 42px; min-height: 42px; border-radius: 6px;
          font: inherit; color: var(--primary-text-color); background: var(--primary-background-color);
          border: 1px solid var(--divider-color); cursor: pointer; }
        .editor button[data-save] { background: var(--primary-color); color: var(--text-primary-color); padding: 0 12px; }
        .editor input { min-height: 42px; }
        .shared { background: var(--secondary-background-color); }
        .shared small { display: block; margin-top: 6px; font-size: .7rem; color: var(--secondary-text-color); }
        .feedback { margin: 8px 0 0; font-size: .85rem; }
        .feedback:empty { margin: 0; }
      </style>
      <ha-card>
        <table aria-label="Heating preset temperatures in degrees Celsius">
          <thead><tr><th scope="col">Radiator</th><th scope="col">Normal</th>
          <th scope="col">Sleep</th><th scope="col">Away</th><th scope="col">Fixed</th></tr></thead>
          <tbody></tbody>
        </table>
        <p class="feedback" role="status"></p>
      </ha-card>
      <form class="editor" popover="auto" role="dialog" aria-labelledby="editor-title">
        <strong id="editor-title"></strong>
        <div class="stepper">
          <button type="button" data-step="-1" aria-label="Decrease temperature">−</button>
          <input type="number" inputmode="decimal" required aria-label="Preset temperature in °C">
          <span aria-hidden="true">°C</span>
          <button type="button" data-step="1" aria-label="Increase temperature">+</button>
        </div>
        <div class="actions">
          <button type="button" data-cancel>Cancel</button>
          <button type="submit" data-save>Save</button>
        </div>
        <p class="feedback" role="status"></p>
      </form>`;

    this.editor = root.querySelector(".editor");
    this.field = this.editor.querySelector("input");
    this.editor.addEventListener("submit", (event) => {
      event.preventDefault();
      this.save();
    });
    this.editor.querySelector("[data-cancel]").addEventListener("click", () => this.editor.hidePopover());
    for (const button of this.editor.querySelectorAll("[data-step]")) {
      button.addEventListener("click", () => this.step(Number(button.dataset.step)));
    }
    this.editor.addEventListener("toggle", ({ newState }) => {
      if (newState === "closed") this.selected?.setAttribute("aria-expanded", "false");
    });

    const body = root.querySelector("tbody");
    this.rooms.forEach(({ name, room }, index) => {
      const row = body.insertRow();
      const label = document.createElement("th");
      label.scope = "row";
      label.textContent = name;
      row.append(label);
      this.addValue(row.insertCell(), `normal_${room}`, `${name} Normal temperature`);
      this.addValue(row.insertCell(), `sleep_${room}`, `${name} Sleep temperature`);
      if (index === 0) {
        const shared = row.insertCell();
        shared.rowSpan = this.rooms.length;
        shared.className = "shared";
        this.addValue(shared, "away", "Whole house Away temperature");
        const note = document.createElement("small");
        note.textContent = "Whole house";
        shared.append(note);
      }
      this.addValue(row.insertCell(), `fixed_${room}`, `${name} Fixed temperature`);
    });
  }

  addValue(cell, helper, label) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "value";
    button.dataset.entity = this.entityPrefix + helper;
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-expanded", "false");
    button.dataset.label = label;
    button.addEventListener("click", () => this.open(button));
    cell.append(button);
  }

  refreshInputs() {
    if (!this._hass) return;
    for (const button of this.shadowRoot.querySelectorAll(".value")) {
      const entity = this._hass.states[button.dataset.entity];
      const available = entity && Number.isFinite(Number(entity.state));
      button.disabled = !available;
      button.textContent = available ? entity.state : "–";
      button.setAttribute("aria-label", `${button.dataset.label}: ${button.textContent} °C`);
    }
  }

  open(button) {
    const entity = this._hass.states[button.dataset.entity];
    this.selected?.setAttribute("aria-expanded", "false");
    this.selected = button;
    button.setAttribute("aria-expanded", "true");
    const { min, max, step } = entity.attributes;
    Object.assign(this.field, { min, max, step, value: entity.state });
    this.editor.querySelector("strong").textContent = button.dataset.label;
    this.editor.querySelector(".feedback").textContent = "";
    this.editor.showPopover();
    const anchor = button.getBoundingClientRect();
    const popup = this.editor.getBoundingClientRect();
    const left = Math.min(window.innerWidth - popup.width - 8,
      Math.max(8, anchor.left + (anchor.width - popup.width) / 2));
    const top = anchor.bottom + popup.height + 8 < window.innerHeight
      ? anchor.bottom + 4 : Math.max(8, anchor.top - popup.height - 4);
    Object.assign(this.editor.style, { left: `${left}px`, top: `${top}px` });
    this.editor.querySelector("[data-step='-1']").focus();
  }

  step(direction) {
    if (direction < 0) this.field.stepDown();
    else this.field.stepUp();
  }

  async save() {
    const feedback = this.editor.querySelector(".feedback");
    const save = this.editor.querySelector("[data-save]");
    const entity = this.selected.dataset.entity;
    save.disabled = true;
    try {
      await this._hass.callService("input_number", "set_value", { entity_id: entity, value: this.field.valueAsNumber });
      this.editor.hidePopover();
      this.shadowRoot.querySelector("ha-card .feedback").textContent = "Preset saved.";
    } catch {
      feedback.textContent = "Could not save this preset.";
    } finally {
      save.disabled = false;
    }
  }
}

customElements.define("heating-presets-card", HeatingPresetsCard);
