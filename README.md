# Sentry

A browser-local environmental risk dashboard based on the Juice Lab mockups. Open [index.html](index.html) directly. Fonts, maps, textures, scripts and illustrations ship with the app. There is no build or account setup.

![Overview](docs/overview.png)

| [World map](docs/map.png) | [Asset density](docs/density.png) |
| --- | --- |
| ![Sites](docs/map.png) | ![Density](docs/density.png) |
| [Asset register](docs/assets.png) | [Alert inbox](docs/alerts.png) |
| ![Register](docs/assets.png) | ![Alerts](docs/alerts.png) |
| [Intelligence](docs/intelligence.png) | [Reports](docs/reports.png) |
| ![Intelligence](docs/intelligence.png) | ![Report](docs/reports.png) |
| [Portfolio data](docs/data.png) | [Settings](docs/settings.png) |
| ![Data](docs/data.png) | ![Settings](docs/settings.png) |

[Implementation plan](PLAN.md) · [Delivery log](PROGRESS.md)

## Start a portfolio

1. Explore the labeled demo with 40 assets across 10 locations. Scores and histories are simulated. Sentry has no live environmental feed.
2. Open **Portfolio data** from the database icon or through the avatar and **Settings**. Choose **Start empty** for manual entry or import a CSV. Adding records directly to the demo keeps the demo label.
3. Set the alert threshold in **Settings**. The preview counts assets at or above the threshold. Review or reopen alerts in the inbox. A change in score or risk type clears the review.
4. Use **Backup** to save all records, history, review states and threshold as JSON. Restoring or importing replaces the whole portfolio after confirmation. CSV export includes the current filtered records and their latest scores only.

Browser storage is local to your browser profile and origin. File storage can vary by browser and file path. For a consistent origin, run `python3 -m http.server 8080 --bind 127.0.0.1` in this folder and open [localhost](http://127.0.0.1:8080). Back up before changing location, switching browsers or clearing site data. Avoid editing the same portfolio in multiple tabs. Storage is unencrypted and limited by the browser. A warning appears if saving fails.

## Read the dashboard

- Press **/** to search by name, ID, region or risk type. The region, asset and risk selectors narrow the current scope. The period changes historical charts. Headline scores always show the latest readings.
- The score is the rounded, equal-weight average of available readings. Each asset carries its most recent score forward from the first recorded date. Saving twice on the same UTC day updates that day's score. Changing an asset's metadata applies to its whole history.
- Low covers 0–34, Moderate 35–64, High 65–84 and Critical 85–100. High-risk totals include Critical. The alert tile shows open alerts. Its historical bars count scores meeting the current threshold before review.
- Each exposure column estimates one day's distribution using 22 dots. The trend line shows the average score and bars show the percentage at high or critical risk. Open **Intelligence** for exact daily counts.
- Map pin numbers count assets at identical coordinates. Pin centers show the location's mean risk level. Terrain colors are regional artwork from the reference, independent of scores. Zoom in to pan. Use **Locate** in asset details to isolate a location.
- On the world map, **Asset density** draws contours of relative asset concentration. The colors rescale with the current view and filters. Select **Sites** for counts and scores.
- Select a risk chip for matching assets, an exposure column for daily counts, or a review dot to inspect an alert. On phones, open the sliders beside search for all four filters.
- **Portfolio data** shows the last 16 weeks of recorded scores at or above your current threshold. Select a day to inspect its readings. This calendar uses actual entries only, so a day without a reading contributes zero.
- **Share** opens the system share sheet or copies a text summary. **Reports** supports browser printing and Save as PDF where available.

## Import a CSV

Download the template in **Portfolio data**. Use the following headers and one row per asset per UTC date. Repeat an ID for historical readings with the same name, region, coordinates and hazard.

```csv
ID,Asset,Region,Latitude,Longitude,Risk,Score,Date
A1,Station,Europe,50,14,heat,62,2025-01-01
A1,Station,Europe,50,14,heat,68,2025-01-02
```

IDs allow letters A–Z, digits, underscores and hyphens. IDs, names and regions have a 60-character limit. Use decimal degrees, one of wildfire, heat, flood or water, an integer score from 0 through 100 and a valid date no later than today. Import supports up to 2,000 assets and files up to 50 MB. Browser storage can fill earlier. Retain the original file and keep backups.

## Development

- `data/dashboard-data.js` contains the demo generator, validation, CSV parsing, history and score aggregation.
- `workspace.js` connects navigation, data, dialogs, storage and export. `visuals.js` draws the landscape prints, traces, archive and threshold chart.
- `charts.js` renders responsive D3 charts. `map.js` draws projected terrain and markers. Regional colors and terrain settings are in `data/map-config.js`.
- `instruments.js` draws the globe, charts, dials and panoramic report. `instruments.css` handles these views, map layers and inspector layouts.
- `styles.css` contains the reference styles. `workspace.css` adds controls, layouts, motion and print rules.
- Run `node --test tests/portfolio.cjs` for model tests. With Playwright installed and Google Chrome available, run `node tests/workflow.cjs` from the repository root. It uses an isolated browser context.

## Files

- `vendor/` — D3 7.9.0 and topojson-client 3.1.0 (from npm, with licences).
- `data/countries-50m.js` — world-atlas 2.0.2 countries (Natural Earth, public domain) wrapped as a script so the page works from `file://`.
- `assets/relief.jpg` — terrain shading derived from Natural Earth shaded relief (public domain): the colour tint and ocean are removed, leaving only land light and shadow so colours can come from code.
- `assets/crumple.jpg` — a generated, tileable "crumpled clay" texture layered over the real terrain for the stylised 3D look (strength set in the config).
- `assets/` also holds the avatar, globe icon and insight orb cut from the mockups.
- `mockups/` — the reference shots.
- Inter and Instrument Serif are bundled as Latin WOFF2 files from Fontsource. See the SIL Open Font Licenses in `vendor/`.
