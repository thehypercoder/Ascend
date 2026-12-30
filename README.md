# Ascend

A personal training app for one person and one gym. Double-click **Start Ascend.command** to open it.

- `src/data/plan.js`: the plan, by weekday. `src/data/exercises.js`: the exercise library.
- `src/data/food.js`: calorie and protein targets, and the weight trend.
- `src/data/cookbook.js`: the meals. `src/data/pantry.js`: the ingredients. `src/data/meals.js`: portion sizes, the plan and the grocery list. Food pictures from [TheMealDB](https://www.themealdb.com) and the free photos listed in `src/data/credits.js`.
- `src/three/movements.js`: how the 3D figure performs each exercise. `kit.js` builds the equipment, `solver.js` poses the body.
- `server/ai.js`: the coach, food estimates and the connection to Claude. `server/api.js`: storage. Workouts and photos are saved in `data/` on this Mac. Removed photos go to `data/removed/`.
- The AI features use Claude Code, which must be installed and signed in on this Mac. Data leaves the Mac only when you use one: Analyse sends your photos, a food estimate sends what you typed or photographed, and the coach sends your numbers and chat, never your photos.
- **On the phone:** scan `phone-qr.png`. It opens a private page on your own Claude account, with its own saved data (separate from `data/` here). Photos, numbers and chat are stored with that page, and its AI uses your Claude account. `src/cloud.js` is its storage and AI; `npm run phone` builds it into `dist-phone/`.
- **As an iPhone app:** `ios/` wraps the same build in a real app that works offline. Data and photos stay on the phone (`Store.swift`); the AI uses your own Claude API key, asked for once and kept in the keychain (`Claude.swift`). `src/native.js` connects the two. `npm run iphone` builds it; put `DEVELOPMENT_TEAM=<your Apple team>` in the git-ignored `ios/team.local` first. A git-ignored `ios/seed.json` and `ios/seed-photos/` can hold the data a first start begins with.
- `npm run dev` to work on it, `npm test` to check it. `/sheet.html` (dev only) shows every exercise at three points of the rep.

3D body adapted from [Fitnit Anatomy by Caden Burleson](https://github.com/cadenburleson/fitnit-anatomy), CC BY 4.0; its viewer code is MIT.
BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International.

## On the phone: the public link

<https://thehypercoder.github.io/Ascend/>, added to the home screen from Safari. One repository, `thehypercoder/Ascend`, two branches: `main` is the built app the phone opens, `source` is this code. Everything logged stays in the app on the phone (`src/web.js`), with a backup in your profile (the round button at the top).

`npm run web` builds it to `dist-web`. `web/publish.sh "What changed"` builds it and puts it online. The app looks for a new version whenever it is opened, and reloads itself, but never during a workout.

## How it looks

Black, graphite and one red. **Red means you did it** (complete, eaten, a trained muscle), **white means go** (start, next), graphite is everything else. One big condensed word stands behind the 3D figure at the top of a page, and the page slides over it. Few words, big numbers, no outlined boxes, a real picture for every meal and ingredient, and no photos of gym equipment: `src/three/` shows the exercise instead.

Colours and spacing are the variables at the top of `src/app.css`. Look at a change on a phone-sized screen before you publish it, and at `/sheet.html` after you touch a movement: no hand or arm goes through a bench, a bar or the body, and `npm test` checks that too.
