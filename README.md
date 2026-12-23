# 农民历

A small project for my dad. The almanac app he checks every day got buried under scary clickbait ads, so I made him one without the adware.

It's here because he likes his almanac. It isn't indicative of my own beliefs.

- No ads, no tracking, no login.
- Simplified Chinese, Singapore time.
- Installs on an Android phone from Chrome ("Add to Home screen") and works offline.
- When a new version is published, the installed app updates itself.

## Where the content comes from

The almanac content comes from the [lunar-typescript](https://github.com/6tail/lunar-typescript) library (MIT licence). The 生肖 line (合 / 冲 / 害) is looked up from the standard tables for the day's 地支. The app doesn't write or generate any fortune text.

The 神佛 line joins the library's Buddhist, Taoist and folk festival lists and drops repeats. Only real 圣诞 / 成道 / 出家 / 涅槃 / 飞升 days are kept, and the "犯者…" warning text that comes with the Buddhist list is never shown.

## Adding a 神佛 birthday

Open `data/shenfo.json` and add a line with the lunar month, lunar day and name, like the one already there:

```json
{ "月": 11, "日": 15, "名称": "无极老母娘圣诞" }
```

Put a comma between entries. If something is typed wrong, the tests fail and nothing gets published, so the app on the phone stays as it was.

## Singapore public holidays

`data/sg-holidays.json` holds the dates copied from the [MOM public holidays page](https://www.mom.gov.sg/employment-practices/public-holidays) (2025 to 2027 so far). Nothing is worked out or guessed, so a year MOM hasn't published shows no public holidays. When MOM announces a new year, add its lines to the file the same way. The 补假 lines are the Mondays MOM lists after a holiday that falls on a Sunday.

Other Western-calendar festivals come from a short allow-list (情人节, 妇女节, 母亲节, 父亲节, 平安夜 and a few more). The library's mainland China observances such as 建党节 and 建军节 are never shown.

## Weather

The small forecast comes from NEA through data.gov.sg, fetched by the phone itself. It can be switched off in 设定, and then the app contacts no other site at all. Offline, it says so and shows the last forecast it saved.

## Settings and explanations

Text size and 生肖 are kept only in the phone's browser storage. The 用语解释 texts in `src/glossary.ts` are plain-language explanations written for this app; entries marked `c(` there are the ones still worth double-checking.

## 初一 / 十五 reminders

`reminders/chuyi-shiwu.ics` is a calendar file with every 初一 and 十五 for three years, each with an alert at 8am the day before. It isn't part of the app. Import it into Google Calendar on a computer. To make a fresh one, run `node scripts/make-ics.mjs`.

## Working on it

```
npm install
npm test          # checks the almanac data against known dates
npm run build     # builds the app into dist/
npm run check     # builds, then tests the layout at phone size (needs Microsoft Edge)
npm run preview   # opens the built app on this computer
```

Pushing to `main` runs the tests and publishes to GitHub Pages.
