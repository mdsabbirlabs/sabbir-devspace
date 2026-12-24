# Sabbir's DevSpace
Developer dashboard that mirrors the public GitHub repositories of `mdsabbirlabs`.
Stack: React, Vite, Tailwind, Supabase (Postgres, Auth, Edge Functions, Cron), Vercel.

## Folder structure
```
src/components  Navbar, Sidebar, ProjectCard, ProjectGrid, SearchBar, Pagination, ThemeToggle
src/pages       Home, AdminLogin, AdminDashboard
src/hooks       useRepositories, useTheme, useAuth
src/lib         supabase, github
src/utils       helpers
supabase/       schema.sql, cron.sql, config.toml, functions/sync-github-repos
```

## Setup (Node.js 20+)
1. Create a project at supabase.com. In **SQL Editor**, run `supabase/schema.sql` once.
2. **Authentication**: turn off "Allow new users to sign up". Add your user under Users.
3. Register that user as admin (SQL Editor):
   `insert into public.admin_users(user_id) values ('YOUR_USER_UUID');`
4. Deploy the function (make a long random CRON_SECRET; GITHUB_TOKEN is a fine-grained token with public read-only access, recommended for rate limits):
```
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase secrets set CRON_SECRET=your-long-random-value GITHUB_TOKEN=your-token
npx supabase functions deploy sync-github-repos --no-verify-jwt
```
5. Edit the placeholders in a copy of `supabase/cron.sql` and run it in SQL Editor.
6. Run locally: copy `.env.example` to `.env`, fill the project URL and anon/publishable key, then `npm install` and `npm run dev`.
7. Open `/admin/login`, press **Sync Now**, then pin projects and add your links.

## Vercel
Push to GitHub, import the repo in Vercel (preset: Vite), add the two `VITE_` variables, deploy. `vercel.json` handles page refreshes on admin routes.

## Test checklist (needs your live project)
Create, edit, delete and privatise a test repository, then Sync Now after each. Confirm a non-admin account is refused. Check pin order after a refresh.

## Troubleshooting
- Empty site: run Sync Now and check Sync history.
- 403 on sync: your UUID is not in `admin_users`.
- No automatic sync: check `select * from cron.job_run_details order by start_time desc;` and the function logs. The cron secret must match.
- Rate limit: set `GITHUB_TOKEN`.

## Using the Admin Dashboard
- **dashboard**: totals, last sync and Sync Now.
- **projects**: pin, unpin and reorder featured projects.
- **settings**: name, title, description, links and email. Empty links are hidden.
- **sync history**: the last 50 runs with any errors.

## Upgrading from an earlier version
1. Run `supabase/schema.sql` again (safe to re-run).
2. Right away, redeploy: `npx supabase functions deploy sync-github-repos --no-verify-jwt`. Syncs fail safely between steps 1 and 2.
3. Run `supabase/cron.sql` again with your real values in a local copy.

## Changing or removing the schedule
Edit the schedule in `cron.sql` and run it again. To stop syncing: `select cron.unschedule('sync-github');`. If the check query lists a second job under another name, remove it with `select cron.unschedule(<jobid>);`.

## Security check on your project
Signed out, `site_settings` returns only the `profile` row and `sync_logs` is refused. Signed in as a non-admin, writes to `project_settings` fail and Sync Now returns 403.

## More errors
- `A sync is already running`: wait. A crashed run unlocks after 4 minutes.


## Custom social links (one-time database update)

The Admin Dashboard now supports adding, editing, and removing any number of social links.
After replacing the project files, open the Supabase Dashboard → SQL Editor, run
`supabase/migration_social_links.sql` once, then restart/redeploy the frontend.
The links are stored in the existing `site_settings` profile JSON; no new table is required.
