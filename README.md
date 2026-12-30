# Reps

A simple workout tracker that runs in your browser and can be saved to your phone’s home screen. No account and no server: your data stays on your device.

## Features

### Home
- Day, date and time
- “This week” progress bar that turns gold when you reach your planned number of days
- Tap weekdays to set workout days and rest days
- Streak ring with your best streak
- Flame calendar showing your logged days
- Up next routine and your three most recent workouts
- Totals for the past 7 days: sets, reps and average weight

### Streaks
- Logging on any day adds to your streak
- Missing a workout day resets it at midnight, local time
- Rest days never break it
- In the last 6 hours, the ring pulses red if your streak is at risk
- You can log a past date if you forgot

### Routines and logging
- Build routines and optionally pin them to weekdays; unpinned routines rotate
- Set-by-set reps and weight, with a tick for each completed set
- Save progress, autosave, and edit past workouts in the Logbook
- Reorder or remove exercises; swipe the last set left to delete it
- Rest timer: off, 30 s, 60 s, 2, 3 or 5 minutes
- Option to keep the screen awake (on supported devices)

### Exercise library
- Search, filter by muscle or equipment, and show only the equipment you own
- Photos (tap to enlarge) and instructions

### Stats
- Weekly, monthly and yearly graphs for average weight, reps and sets
- Personal records for each exercise

### Settings
- Units (kg or lb)
- My equipment
- Rest timer and screen awake
- Backup: export and import as XML, with a reminder after 7 days

## Add to your home screen
- **iPhone:** open the site in Safari, tap Share, then **Add to Home Screen**.
- **Android:** open the site in Chrome, open the menu, then **Add to Home screen**.

Log from the home screen icon. On iPhone, its data may be separate from Safari’s.

## Hosting on GitHub Pages
1. Upload all the app files to the root of your repository.
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, pick your branch and the `/ (root)` folder, then save.
4. Open the address GitHub shows.

## Your data
Data is stored in your browser. Clearing website data, or losing your phone, erases it, so export a backup regularly. Importing a backup replaces the data in the app.

Don’t commit your backup files to a public repository.

## Offline use
The app works offline after it has been loaded online. The exercise library and photos are available offline once they have been downloaded.

## Files
| File | Purpose |
| --- | --- |
| `index.html` | Page structure |
| `app.js` | App behaviour |
| `styles.css` | Colours and layout |
| `sw.js` | Offline caching |
| `manifest.json` | Home screen app settings |
| `icon.png` | App icon |

## Credits
Exercise data and photos come from [Free Exercise DB](https://github.com/yuhonas/free-exercise-db), a public domain dataset.
