const clockFormat = (zone) => new Intl.DateTimeFormat("en-GB", {
  timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});
const dayFormat = (zone) => new Intl.DateTimeFormat("sv-SE", {
  timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit",
});

function normaliseSlots(rates) {
  const slots = new Map();
  for (const rate of rates) {
    const start = Date.parse(rate.start);
    const end = Date.parse(rate.end);
    const value = rate.value_inc_vat;
    if (Number.isFinite(start) && end > start && Number.isFinite(value)) {
      slots.set(start, { start, end, price: value * 100 });
    }
  }
  return [...slots.values()].sort((a, b) => a.start - b.start);
}

export function upcomingPriceSlots(rates, now) {
  return normaliseSlots(rates.flatMap((day) => day ?? [])).filter(({ end }) => end > now - 3_600_000);
}

class AgilePricesCard extends (globalThis.HTMLElement ?? class {}) {
  setConfig(config) {
    this.config = config;
    this.classList.toggle("compact", Boolean(config.compact));
    this.classList.toggle("stretch-chart", Boolean(config.stretch_chart));
    if (this.shadowRoot) return;
    this.previous = config.previous ?? config.today.replace("_current_day_rates", "_previous_day_rates");
    this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = `
      <style>
        :host { display:grid; gap:8px; min-width:0; }
        ha-card { min-width:0; padding:14px; }
        header, .summary { display:flex; gap:8px; flex-wrap:wrap; align-items:center; }
        header { justify-content:space-between; }
        h2, h3, p { margin:0; }
        h2 { font-size:1.05rem; }
        h3 { font-size:.95rem; }
        .summary { margin:10px 0 4px; gap:6px 14px; font-size:.82rem; color:var(--secondary-text-color); }
        .summary strong { color:var(--primary-text-color); }
        .chart { display:grid; grid-template-columns:2rem minmax(0,1fr); gap:4px 5px; margin-top:12px; }
        .scale { display:flex; flex-direction:column; justify-content:space-between;
          align-items:end; color:var(--secondary-text-color); font-size:.7rem; }
        .plot { position:relative; height:140px; border-block:1px solid var(--divider-color);
          background:linear-gradient(to bottom,transparent calc(50% - .5px),var(--divider-color) 50%,transparent calc(50% + .5px)); }
        .plot svg { display:block; width:100%; height:100%; }
        .price-line { fill:none; stroke:var(--primary-color); stroke-width:2.2; vector-effect:non-scaling-stroke; }
        .current-marker { stroke:var(--warning-color, #b36c00); stroke-width:1.5; vector-effect:non-scaling-stroke; }
        .hours { grid-column:2; display:flex; justify-content:space-between;
          font-size:.7rem; color:var(--secondary-text-color); }
        table { border-collapse:separate; border-spacing:2px; width:100%; table-layout:fixed;
          font-size:clamp(.64rem, 2.9vw, .83rem); font-variant-numeric:tabular-nums; margin-top:6px; }
        th, td { text-align:center; padding:3px 1px; white-space:nowrap; }
        .date th { padding: 7px 2px 2px; text-align:left; font-size:.76rem; }
        .rate { border-radius:4px; font-weight:600; color:var(--rate-ink); }
        .rate[data-band=low] { background:#ccefd6; --rate-ink:#174b30; }
        .rate[data-band=moderate] { background:#e1efce; --rate-ink:#354a23; }
        .rate[data-band=high] { background:#ffe4b3; --rate-ink:#664109; }
        .rate[data-band=peak] { background:#f7cccc; --rate-ink:#731e25; }
        td[aria-current=true] { outline:2px solid var(--primary-color); outline-offset:-2px; border-radius:4px; }
        .chart-card h3 { margin-bottom:6px; }
        :host(.compact) ha-card { padding:8px; }
        :host(.compact) th, :host(.compact) td { padding-block:1px; line-height:16px; }
        :host(.compact) .plot { height:112px; }
        :host(.stretch-chart) { display:grid; grid-template-rows:auto minmax(0,1fr); }
        :host(.stretch-chart) .chart-card:not([hidden]) { display:flex; flex-direction:column; }
        :host(.stretch-chart) .chart { flex:1; grid-template-rows:minmax(112px,1fr) auto; }
        :host(.stretch-chart) .plot { height:auto; min-height:112px; }
        [hidden] { display:none; }
      </style>
      <ha-card>
        <header>
          <h2>Published electricity prices</h2>
        </header>
        <p class="summary"></p>
        <div class="table-card">
          <table aria-label="Half-hour electricity prices in pence per kilowatt-hour">
            <thead><tr><th scope="col">Time</th><th scope="col">p/kWh</th><th scope="col">Time</th><th scope="col">p/kWh</th><th scope="col">Time</th><th scope="col">p/kWh</th></tr></thead>
            <tbody></tbody>
          </table>
        </div>
      </ha-card>
      <ha-card class="chart-card">
        <h3>Price over time</h3>
        <div class="chart" role="img">
          <div class="scale"></div><div class="plot"></div><div class="hours"></div>
        </div>
      </ha-card>`;

  }

  connectedCallback() {
    this.timer = setInterval(() => this.render(), 15_000);
  }

  disconnectedCallback() {
    clearInterval(this.timer);
  }

  set hass(hass) {
    const before = this.hassData;
    this.hassData = hass;
    if (!before || [this.previous, this.config.today, this.config.tomorrow].some((id) => before.states[id] !== hass.states[id])) {
      this.render();
    }
  }

  render() {
    if (!this.hassData) return;
    const root = this.shadowRoot;
    const states = this.hassData.states;
    const zone = this.hassData.config.time_zone || "UTC";
    const now = Date.now();
    const slots = upcomingPriceSlots([this.previous, this.config.today, this.config.tomorrow]
      .map((id) => states[id]?.attributes.rates), now);
    const current = slots.find(({ start, end }) => start <= now && now < end);
    const key = `${current?.start}:${JSON.stringify(slots)}`;
    if (key === this.renderKey) return;
    this.renderKey = key;
    const summary = root.querySelector(".summary");
    const chart = root.querySelector(".chart");
    summary.replaceChildren();
    root.querySelector(".chart-card").hidden = !slots.length;
    root.querySelector(".table-card").hidden = !slots.length;
    if (!slots.length) {
      summary.textContent = "Published electricity prices prices are unavailable.";
      return;
    }

    const clock = clockFormat(zone);
    const eligible = slots.filter(({ end }) => end > now);
    const cheapest = eligible.reduce((best, slot) => !best || slot.price < best.price ? slot : best, null);
    if (current) this.addSummary(summary, "Now", `${current.price.toFixed(2)} p/kWh`);
    if (cheapest) this.addSummary(summary, "Lowest remaining", `${cheapest.price.toFixed(2)} p/kWh at ${clock.format(cheapest.start)}`);

    const prices = slots.map(({ price }) => price);
    const min = Math.floor(Math.min(...prices) / 5) * 5;
    const max = Math.max(min + 5, Math.ceil(Math.max(...prices) / 5) * 5);
    const start = slots[0].start;
    const span = slots.at(-1).end - start;
    chart.setAttribute("aria-label", `Half-hour price line chart from ${min} to ${max} pence per kilowatt-hour`);
    const axis = [max, (max + min) / 2, min].map((value) => {
      const label = document.createElement("span");
      label.textContent = `${value}p`;
      return label;
    });
    root.querySelector(".scale").replaceChildren(...axis);

    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 1000 140");
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("aria-hidden", "true");
    const x = (time) => (time - start) / span * 1000;
    const y = (price) => 137 - (price - min) / (max - min) * 134;
    let previousEnd;
    const points = slots.map((slot) => {
      const command = previousEnd === slot.start ? "L" : "M";
      previousEnd = slot.end;
      return `${command}${x(slot.start)},${y(slot.price)} H${x(slot.end)}`;
    });
    const line = document.createElementNS(svg.namespaceURI, "path");
    line.setAttribute("class", "price-line");
    line.setAttribute("d", points.join(" "));
    svg.append(line);
    if (current) {
      const marker = document.createElementNS(svg.namespaceURI, "line");
      marker.setAttribute("class", "current-marker");
      marker.setAttribute("x1", x(now));
      marker.setAttribute("x2", x(now));
      marker.setAttribute("y1", y(current.price));
      marker.setAttribute("y2", "140");
      svg.append(marker);
    }
    root.querySelector(".plot").replaceChildren(svg);

    const table = root.querySelector("tbody");
    table.replaceChildren();
    const date = dayFormat(zone);
    const dateLabel = new Intl.DateTimeFormat("en-GB", {timeZone: zone, weekday: "short", day: "numeric", month: "short"});
    const days = new Map();
    for (const slot of slots) {
      const key = date.format(slot.start);
      if (!days.has(key)) days.set(key, []);
      days.get(key).push(slot);
    }
    for (const day of days.values()) {
      if (days.size > 1) {
        const divider = table.insertRow();
        divider.className = "date";
        const header = document.createElement("th");
        header.colSpan = 6;
        header.textContent = dateLabel.format(day[0].start);
        divider.append(header);
      }
      const rows = Math.ceil(day.length / 3);
      for (let index = 0; index < rows; index++) {
        const row = table.insertRow();
        for (let group = 0; group < 3; group++) {
          const slot = day[index + group * rows];
          const time = row.insertCell();
          const rate = row.insertCell();
          if (!slot) continue;
          const interval = `${clock.format(slot.start)}–${clock.format(slot.end)}`;
          time.textContent = clock.format(slot.start);
          rate.textContent = slot.price.toFixed(2);
          rate.title = `${interval} · ${slot.price.toFixed(2)} p/kWh`;
          rate.className = "rate";
          rate.dataset.band = slot.price > 30 ? "peak" : slot.price > 20 ? "high"
            : slot.price > 15 ? "moderate" : "low";
          if (slot === current) rate.setAttribute("aria-current", "true");
        }
      }
    }
    root.querySelector(".hours").replaceChildren(...[0, 0.25, 0.5, 0.75, 1].map((part) => {
      const label = document.createElement("span");
      const timestamp = start + span * part;
      label.textContent = days.size > 1 && part > 0
        ? `${dateLabel.format(timestamp).split(" ")[0]} ${clock.format(timestamp)}`
        : clock.format(timestamp);
      return label;
    }));
  }

  addSummary(summary, label, value) {
    const item = document.createElement("span");
    const metric = document.createElement("strong");
    metric.textContent = value;
    item.append(`${label} `, metric);
    summary.append(item);
  }


}

if (globalThis.customElements && !customElements.get("agile-prices-card")) {
  customElements.define("agile-prices-card", AgilePricesCard);
}
