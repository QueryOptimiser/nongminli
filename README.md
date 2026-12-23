# 农民历

A Chinese almanac (农民历) web app in Simplified Chinese, using Singapore time.

- No ads, no tracking, no login.
- Installs on an Android phone from Chrome ("Add to Home screen") and works offline.
- When a new version is published, the installed app updates itself.

All almanac content comes from the [lunar-typescript](https://github.com/6tail/lunar-typescript) library (MIT licence). Nothing is made up by this app.

## Working on it

```
npm install
npm test          # checks the almanac data against known dates
npm run build     # builds the app into dist/
npm run check     # builds, then tests the layout at phone size (needs Microsoft Edge)
npm run preview   # opens the built app on this computer
```

Pushing to `main` runs the tests and publishes to GitHub Pages.
