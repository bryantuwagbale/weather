# Weather

The weather, and what to wear in it. Behind the glass is a live sky that follows the hour: clouds, rain that splashes on the cards and runs down the glass, lightning, snow, sun, stars and the moon. A tap on an hour or an outfit takes the whole screen there.

**Open it:** https://bryantuwagbale.github.io/weather/

On an iPhone: Share, then **Add to Home Screen**.

## What's in it

- **Today**: alerts, how warm it is, what comes next, the outfits for the next 24 hours, rain for the next 3 hours, 36 hours and 10 days of temperature, rain and wind. Then *Good to know*: answers in plain words ("Sunscreen: not needed today"), with the number behind each one tap away.
- **Radar**: the last hour, the next 6 hours, and the areas under a warning.
- **Year**: every day of this year and the last on a ring. Run a finger around it. Then the extremes, and how many days called for shorts or a coat.
- **Places**: saved cities, units, and work clothes by weekday.

It opens with no connection and shows the last forecast. Alerts show only while the app is open, so leave the phone's emergency alerts on.

## Where the weather comes from

No keys, no accounts, no tracking. Places and settings stay in the browser.

| What | Source |
| --- | --- |
| Forecast, air quality, city search | [Open-Meteo](https://open-meteo.com/), CC BY 4.0 |
| Alerts, and the forecast when Open-Meteo does not answer (US) | [National Weather Service](https://www.weather.gov/documentation/services-web-api) |
| Past years | [NOAA's Regional Climate Centers](https://www.rcc-acis.org/) (measured, US), Open-Meteo's archive of ERA5 by Copernicus elsewhere |
| Radar and the HRRR model | [Iowa Environmental Mesonet](https://mesonet.agron.iastate.edu/ogc/), [RainViewer](https://www.rainviewer.com/api.html) outside the lower 48 states |
| Map | [OpenFreeMap](https://openfreemap.org/), © OpenMapTiles, data from OpenStreetMap |
| Name of your city | [BigDataCloud](https://www.bigdatacloud.com/) |

## Working on it

No build step. Serve the folder and open http://localhost:8000:

    python3 -m http.server 8000

Before each push, so that phones pick up the change:

    node tools/stamp.mjs

`js/api.js` gets the weather and turns it into one shape. `js/view.js` finds what matters in it. `js/clothes.js` holds the rules for what to wear. `js/scene.js` draws the sky (WebGL 2), and `js/air.js` tells it what the sky of an hour looks like. `js/today.js`, `radar.js`, `year.js` and `places.js` are the 4 screens. `js/forecast.js` draws the hours and the 10 days, `js/know.js` turns readings into plain words, and `js/past.js` gets the years.

`js/wear.js` draws the clothes as simple shapes. Their colors are in `COLORS`. The pictures in `sky/` are worked out ahead of time: `tools/sky/cloud.c` marches light through clouds.

`js/robes.js` is for [robes](https://github.com/bryantuwagbale/robes), a wardrobe app that shows this one inside itself. There the outfits are real ones: `robesFits` and `robesDefs` in robes pick and draw them. robes also calls `load` in `js/api.js` and reads the saved place and forecast (`weather.1`, `weather.1.fc.*`), so keep those names and the shape of an hour.

## Credits

- [MapLibre GL JS](https://maplibre.org/) 5.24.0, BSD 3-Clause, in `vendor/`
- [Phosphor Icons](https://phosphoricons.com/) 2.1, MIT, in `js/icons.js`, license in `vendor/`
