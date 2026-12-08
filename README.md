# Campus Relay

Campus Relay recommends the next campus session based on a student's priority, the current venue, and available time. The fictional demo begins with an 11:00 AM check-in. A ten-minute break can change the plan. Finishing a session moves the planner to that session's end time and venue.

## Run locally

Use Node.js 22 or later. In Windows PowerShell, use `npm.cmd` if `npm` resolves to a blocked PowerShell script.

```sh
npm test
npm run dev
```

Open [the local app](http://127.0.0.1:4173/). Select **Take a 10-minute break** to see how the recommendation changes, then **Mark session finished** to advance. Use **Restart sample day** to repeat the flow.

Choose **My schedule** to add or edit activities by date. Use **Edit priorities** to choose tags from the selected date or add comma-separated keywords. **Active priorities** shows what's saved and lets you remove each tag. Activities get more weight for each matching tag. Dates, activities and priorities are saved in this browser.

Use **Skip session** on the next recommendation or **Skip** beside a later session. The plan updates from the same checkpoint. Use **Restore** in the timeline to put a skipped session back in consideration. **Dismiss check-in** keeps the current recommendation. Attendance and skips reset on reload.

Use **Choose this session** in the timeline to plan around an activity. If it conflicts with the current plan, review the affected sessions, then select **Keep current plan** or **Choose and replace**. **Clear choice** removes the commitment. Your choices apply until you switch days, restart the day, or reload.

## Tag suggestions

Run `npm run dev:mock` to try the tag suggestion flow without a key or network request. In an activity, enter a description, choose **Suggest tags with Gemini**, then select which demo suggestions to add before saving.

For an authorized live test, set `GEMINI_API_KEY` in the project-root `.env` and start `npm run dev`. The Node server keeps the key, sends only the description, and caps live requests at ten per server process. `GEMINI_MODEL` can override the default model.

## Build and release

`npm run build` writes the static site to `dist/`. Run `npm run preview` to serve that build locally after stopping the dev server.

**Check build** runs tests and builds the site on pull requests and pushes to `main`. For a release, select GitHub Actions as the source in **Settings → Pages** and run **Publish Campus Relay** on `main`. The publish workflow tests the revision, uploads `dist/`, and deploys it to Pages.

The Pages release also needs a hosted Gemini service. Create a Node Web Service on Render from the repository branch `codex/campus-relay-gemini-backend`. Set the build command to `node --check scripts/gemini-server.mjs`, the start command to `node scripts/gemini-server.mjs`, and the health check path to `/health`. In the service's Environment settings, set `NODE_VERSION` to `24` and `GEMINI_API_KEY` to the provider key. Set `GEMINI_MODEL` there if using a model override.

Set the GitHub Actions repository variable `GEMINI_TAG_ENDPOINT` to the service's HTTPS URL followed by `/api/tag-suggestions`. This public URL goes in the Pages build. The key belongs in the backend environment. The publish workflow checks Pages-origin access and requires a usable live response to one synthetic description before it builds and uploads the site. Manual tagging stays available if a suggestion request fails. The browser origin restriction controls cross-origin access. It does not authenticate callers, and the request cap resets when the service restarts.
