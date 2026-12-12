# Home Assistant dashboard patterns

Dashboard examples and three small Lovelace cards for swipeable layouts, rolling price tables and heating presets. The example entities are synthetic and every fixture is safe to inspect. Use the examples as starting points for a dashboard you control.

## Card gallery

| Lighting and climate | LED presets | Bathroom |
| --- | --- | --- |
| [![Dimmable colour light with climate readings](gallery/images/light-colour-and-climate.png)](gallery/light-colour-and-climate.yaml) | [![Compact LED strip with a preset selector](gallery/images/wled-strip-preset.png)](gallery/wled-strip-preset.yaml) | [![Bathroom humidity, temperature, light and fan controls](gallery/images/bathroom-humidity-and-controls.png)](gallery/bathroom-humidity-and-controls.yaml) |

[Browse all six screenshots and copyable YAML examples](gallery/README.md).

## Complete dashboard examples

| Pattern | What it demonstrates |
| --- | --- |
| [Tablet deck](examples/tablet.yaml) | Three pages with touch gestures, page buttons, equal-width panels and optional tabs inside panels |
| [Mobile](examples/mobile.yaml) | A single section column, compact controls and paired tiles |
| [Desktop](examples/desktop.yaml) | Multiple columns, readable charts and a separate utilities section |
| [Assets](examples/assets.yaml) | A reference dashboard for card patterns before adapting them to different screens |
| [Detail cards](examples/detail-cards.yaml) | A rolling energy forecast and an editable preset matrix |

## Install

1. Copy `www/dashboard-deck-card.js` into your Home Assistant `config/www/` directory. If you created that directory for the first time, restart Home Assistant so it can serve `/local/`.
2. In **Settings → Dashboards → Resources**, add `/local/dashboard-deck-card.js?v=1` as a **JavaScript Module**. Enable Advanced Mode on your profile if Resources is hidden.
3. Create a blank dashboard. In **Edit dashboard → Raw configuration editor**, paste an example. If you manage dashboards as YAML files, use each example as the dashboard's Lovelace configuration and register the file with Home Assistant.
4. Replace the synthetic entities with entities from your own installation. The optional [demo package](examples/demo-package.yaml) creates local helpers for trying the layouts. Use the configured entity IDs if Home Assistant assigned different ones. It contains no hardware commands.
5. For a wall display measured at its actual browser viewport, set the dashboard as that display's start page. Full-screen or kiosk mode can be configured separately. Embedded detail panels have their own scrolling when the content exceeds the screen.

An example package can be loaded with `homeassistant.packages.dashboard_demo: !include dashboard-demo.yaml` under the existing `homeassistant: packages:` mapping. Copy the example file to the path used by that include. Run the Home Assistant configuration check, then restart when adding a YAML package.

## Deck configuration

Use the card inside a **panel** view. Set `initial` to a page ID. Each page has an `id`, a label and one or more panels. Each panel uses either `cards` or `tabs` with a label and card list per tab. Normal Lovelace card configuration works inside those lists. Use `balanced: true` to space panel children vertically, or `fill: true` to stretch a single card that supports expanding. Panel detail content scrolls locally if needed.

Swipe right to reveal the page to the left. Swipe left to reveal the page to the right. Pages follow the finger and snap into place on release. Vertical motion, sliders and buttons retain their own gestures. During a swipe the browser renders the adjacent page. It releases inactive cards afterwards to stop hidden charts and camera streams. Page buttons provide the same navigation with pointer or keyboard. A hash such as `#system` is a direct link to that page.

See [layout and test guidance](DESIGN.md) for viewport measurement, visual checks and safe deployment.

## Optional detail cards

Copy the relevant module from `www/` and register it as a JavaScript Module using the same steps as the deck.

- **Agile prices** accepts three entities with a `rates` attribute. Each row needs ISO 8601 `start` and `end` timestamps and a numerical `value_inc_vat` in pounds per kWh. Bind the sample price entities to your own feed. The sample package leaves that feed empty so it cannot present made-up prices as real. The card converts to pence, groups by local date and draws a step line across the published window. Set `compact: true` for tighter rows. Use `stretch_chart: true` in a filling panel so the plot expands into the available space.
- **Heating presets** expects numeric helpers named `<entity_prefix>normal_<room>`, `<entity_prefix>sleep_<room>`, `<entity_prefix>fixed_<room>` and one shared `<entity_prefix>away`. The demo package includes helpers for two synthetic rooms. Saving a preset writes only to the chosen helper. Your own heating automation can read those helpers when applying a mode.

## Troubleshooting

- A custom element error usually means the module could not be loaded. Confirm the resource URL returns JavaScript, then refresh the browser. Increment the query string after an update to avoid cache confusion.
- An entity error means an example ID needs to be mapped to an entity on your installation.
- If the entire screen scrolls, check the view is a panel and measure the viewport available to the deck. Set the CSS variable `--deck-height` in your theme when a visible header needs a height allowance.
- When updating, back up your active dashboard YAML or JSON and the previous resource. You can roll back by restoring those two items.

## Development and provenance

Run `node --test --experimental-default-type=module tests/*.test.mjs`. Then load the example in Home Assistant and test with your actual browser and display. The automated tests cover drag and release thresholds and the rolling price window.

This project was heavily written with AI assistance. It is provided as is, without warranty. The maintainers disclaim responsibility for problems, loss or damage arising from use to the extent permitted by law. Review the code and test it in your own environment before connecting real devices.
