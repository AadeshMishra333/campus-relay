# Campus Relay

Campus Relay recommends the next campus session based on a student's priority, the current venue, and available time. The fictional demo begins with an 11:00 AM check-in. A ten-minute break can change the plan. Finishing a session moves the planner to that session's end time and venue.

## Run locally

Use Node.js 22 or later. In Windows PowerShell, use `npm.cmd` if `npm` resolves to a blocked PowerShell script.

```sh
npm test
npm run dev
```

Open [the local app](http://127.0.0.1:4173/). Select **Yes** to see how a break changes the recommendation, then **Mark session finished** to advance. Use **Restart sample day** to repeat the flow.

Choose **My schedule** to add or edit activities by date. Save comma-separated goal keywords such as **React, teamwork** to prioritize activities with matching tags. Your dates, activities and goal are saved in this browser. The attendance checkpoint resets on reload.

## Build and release

`npm run build` writes the static site to `dist/`. Run `npm run preview` to serve that build locally after stopping the dev server.

**Check build** runs tests and builds the site on pull requests and pushes to `main`. For a release, select GitHub Actions as the source in **Settings → Pages** and run **Publish Campus Relay** on `main`. The publish workflow tests the revision, uploads `dist/`, and deploys it to Pages.
