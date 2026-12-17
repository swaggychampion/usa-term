# USA term

A small offline-capable web app for an exchange term: schedule, timetable, budget, bucket list, wishlist and to-dos.

- `index.html`: the app (HTML, CSS and JavaScript in one file)
- `sw.js`: service worker that keeps a copy on the phone so it opens offline
- `manifest.webmanifest` and `icon-*.png`: let the phone install it like an app
- `vendor/firebase.js`: Google Firebase SDK (sign-in and the synced database), bundled so it works offline

Personal data is not stored in this repository. It lives in a private Firebase database behind Google sign-in.
