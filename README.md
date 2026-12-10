# Halcyon

Weather app (Open-Meteo) with live radar (RainViewer on OpenStreetMap). Vite + vanilla JS, packaged with Capacitor.

## Structure
- `src/api.js` network calls · `src/store.js` saved settings · `src/icons.js` weather codes/icons
- `src/ui.js` HTML rendering · `src/map.js` radar · `src/main.js` app wiring · `src/styles.css` theme

## Run
    npm install && npm run dev

## Build the APK
Push to a GitHub repo on `main`. Actions builds it; download `halcyon-apk` from the run's Artifacts, unzip, share `app-debug.apk`.
