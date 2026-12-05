# Campus Relay

Campus Relay recommends the next campus session based on a student's priority, the current venue, and available time. The demo uses a fictional timetable and a resettable 11:00 AM check-in. A ten-minute break can change the recommendation and the remaining agenda.

## Run locally

Use Node.js 22 or later. In Windows PowerShell, use `npm.cmd` if `npm` resolves to a blocked PowerShell script.

```sh
npm test
npm run dev
```

Open [the local app](http://127.0.0.1:4173/). Select **Yes** at the check-in to see how the break changes the recommendation. Use **Reset check-in** to repeat the demo.

## Build and release

`npm run build` writes the static site to `dist/`. Run `npm run preview` to serve that build locally after stopping the dev server.

**Check build** runs tests and builds the site on pull requests and pushes to `main`. For a release, select GitHub Actions as the source in **Settings → Pages** and run **Publish Campus Relay** on `main`. The publish workflow tests the revision, uploads `dist/`, and deploys it to Pages.
