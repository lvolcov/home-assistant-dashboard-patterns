# Card gallery

Each image is a render of its linked YAML in Home Assistant with example device states. To use a pattern, add a Manual card to your dashboard, paste the YAML and replace the `demo_…` entity IDs. The sample screenshots contain invented readings and prices.

| Example | Preview | Copy |
| --- | --- | --- |
| Dimmable light with white temperature | <img src="images/light-dim-and-temperature.png" width="360" alt="Dining light at 66 percent with a brightness slider and white-temperature button"> | [YAML](light-dim-and-temperature.yaml) |
| Colour light with room readings | <img src="images/light-colour-and-climate.png" width="360" alt="Colour light with brightness, palette, white-temperature button, and compact temperature and humidity readings"> | [YAML](light-colour-and-climate.yaml) |
| Compact WLED strip | <img src="images/wled-strip-preset.png" width="360" alt="LED strip with an icon, compact preset selector, link, brightness and colour controls"> | [YAML](wled-strip-preset.yaml) |
| Bathroom light, fan and sensors | <img src="images/bathroom-humidity-and-controls.png" width="360" alt="Bathroom controls with live humidity and temperature next to the title and two toggle icons below"> | [YAML](bathroom-humidity-and-controls.yaml) |
| Heat preset matrix | <img src="images/heating-preset-matrix.png" width="360" alt="Editable radiator temperatures for Normal, Sleep, Away and Fixed modes"> | [YAML](heating-preset-matrix.yaml) |
| Half-hour prices | <img src="images/energy-price-table-and-chart.png" width="360" alt="Colour-coded electricity price table and step line chart"> | [YAML](energy-price-table-and-chart.yaml) |

## Requirements

- Install **Mushroom** for the first four examples. Install **stack-in-card**, **layout-card** and **card-mod** for the composite cards. The WLED example also uses **Button Card** for the tappable title and icon.
- Use a light that exposes the relevant brightness, white temperature or RGB controls. For the LED example, replace the preset `select` entity and the example controller link with those for your WLED device.
- Bind the bathroom and studio examples to the matching temperature and humidity sensors. The bathroom also needs a separate extractor switch.
- The preset and price cards use the modules shipped in [www](../www). See [installation and entity contracts](../README.md#optional-detail-cards).
