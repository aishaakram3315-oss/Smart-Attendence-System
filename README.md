# Smart Attendance System

Full-stack attendance app: **React (Vite) + TypeScript + Tailwind CSS v4 + Supabase** (Auth, Postgres, Row Level Security, Storage, Realtime).

## Features

- Email/password auth and role-based routing (`admin` / `student` stored in `profiles`)
- Student dashboard: attendance rate, present/absent pie chart, month calendar, mark present / scan session QR (`qr-scanner` + `qrcode`)
- Admin dashboard: KPIs, Recharts bar + pie, student list (remove + copy signup link), filtered attendance table with CSV export, QR session generator
- Supabase Realtime subscriptions on `attendance` (admin + student views)
- Profile avatars via Supabase Storage (`avatars` bucket, path `{user_id}/...`)
- Dark / light theme (persisted), toast notifications, loading states, responsive layout with sidebar + top bar

## Environment

Create `.env` in the project root:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=your_anon_key
```

Never commit real keys. For production, set the same variables on your host (Vercel, Netlify, etc.).

## Supabase database

1. Open **SQL Editor** and run `supabase/schema.sql` (once). Adjust or drop policies if you already created objects with the same names.
2. **Authentication → Providers**: enable Email.
3. **Database → Replication**: add table `public.attendance` to the `supabase_realtime` publication so live updates work.
4. **Storage**: create a public bucket named `avatars` (the SQL file inserts the bucket row if missing; confirm in the UI).

## Local development

```bash
npm install
npm run dev
```

```bash
npm run build   # production bundle
npm run lint
```

## Routes

| Path | Who |
|------|-----|
| `/auth` | Login / signup |
| `/dashboard` | **Students** — attendance, calendar, QR scan |
| `/admin` | **Admins only** — KPIs, students, attendance CRUD, QR sessions (query `tab`: `overview`, `students`, `attendance`, `qr`) |
| `/profile` | Avatar + account (all logged-in users) |

Admins who open `/dashboard` are redirected to `/admin`. Students cannot open `/admin`.

## Folder structure

```
src/
  components/
    layout/          # DashboardLayout, Sidebar, TopNav
    ui/              # Card, LoadingPage
  contexts/
    AuthContext.tsx
    ThemeContext.tsx
  lib/
    supabase.ts      # Supabase client (env-based)
    utils.ts         # cn() helper
  pages/
    Auth.tsx
    StudentDashboard.tsx
    AdminDashboard.tsx   # Admin UI — use route /admin
    Profile.tsx
  App.tsx
  main.tsx
  index.css
supabase/
  schema.sql         # Tables, RLS, storage policies
```

## Deployment

1. `npm run build`
2. Deploy the `dist` folder
3. Configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` on the platform

## Notes

- **Add students**: client apps cannot safely call the Admin API with the anon key. The admin UI copies the public signup URL; students self-register as **Student**. Removing a student deletes their `profiles` row (RLS allows admins to delete `role = 'student'`).
- **QR sessions**: admins generate a code stored in `sessions`; students scan it in the browser (HTTPS + camera permission required).
