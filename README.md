# 农民历

A small project for my dad. The almanac app he checks every day got buried under scary clickbait ads, so I made him one without the adware.

It's here because he likes his almanac. It isn't indicative of my own beliefs.

- No ads, no tracking, no login.
- Simplified Chinese, Singapore time.
- Installs on an Android phone from Chrome ("Add to Home screen") and works offline.
- When a new version is published, the installed app updates itself.

## Where the content comes from

The almanac content comes from the [lunar-typescript](https://github.com/6tail/lunar-typescript) library (MIT licence). The 生肖 line (合 / 冲 / 害) is looked up from the standard tables for the day's 地支. The app doesn't write or generate any fortune text.

## Working on it

```
npm install
npm test          # checks the almanac data against known dates
npm run build     # builds the app into dist/
npm run check     # builds, then tests the layout at phone size (needs Microsoft Edge)
npm run preview   # opens the built app on this computer
```

Pushing to `main` runs the tests and publishes to GitHub Pages.
