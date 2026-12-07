# Department of Mathematics: API

[![Tests](https://github.com/nour-hmadi/final_Backend/actions/workflows/tests.yml/badge.svg?branch=main)](https://github.com/nour-hmadi/final_Backend/actions/workflows/tests.yml)

The REST API behind the Department of Mathematics website: a full-stack portfolio project with a public site, a Math Community, profiles and an admin dashboard.

- **Live site:** https://mathdep-portal.netlify.app
- **API:** https://mathdep-api.onrender.com (the first request after a quiet period can take up to a minute: the free plan sleeps)
- **Frontend repository:** https://github.com/nour-hmadi/mathdep-frontend
- **Try the dashboard:** sign in at https://mathdep-portal.netlify.app/login with `admin@example.com` / `admin123`

All names, news and research on the site are fictional demo content.

## What it does

- **Site content from the database.** News and events (with a due date and an optional auto-hide), research posts (summary, full article with math, optional PDF), gallery, home page pictures, programs, courses with syllabus PDFs, the academic calendar, admissions, and the site's texts and contact details. The admin edits all of it.
- **Math Community.** Students post questions and replies, with math written in LaTeX. Posts appear after an admin approves them.
- **Profiles.** Every person has a profile; teachers add a title, an "about" text and a link to their own website. The Activities tab (posts and replies) follows role-based access: a teacher's is public, a student's is visible only to teachers, admins and the student.
- **Admin dashboard.** Create, edit, hide and delete everything above; manage users and teaching staff; read contact messages and the newsletter list. Each admin sees their own most frequent actions of the last 30 days.

## Security

- **Sign-in:** passwords hashed with bcrypt; JSON Web Tokens valid 7 days, and every request checks that the account still exists and is active, so a deactivated account is stopped at once.
- **Roles on the server:** student, teacher and admin rights are checked by middleware on each route, never only in the browser.
- **Injection:** keys starting with `$` are removed from request data, so a MongoDB operator can't be sent in place of a value; sign-in accepts text only.
- **Rate limits:** sign-in 10 attempts per 15 minutes, contact form 5 messages per hour, newsletter 10 sign-ups per hour (per address). The two public forms also have a hidden honeypot field against bots.
- **HTTP:** `helmet` security headers; CORS limited to the live site (and `localhost` in development).
- **Uploads:** pictures and PDFs only, 10 MB at most; temporary files are deleted after the upload to Cloudinary, or when a request is refused.
- **Data returned:** passwords are never sent; profiles never include an email, phone or file number; links must start with `http://` or `https://` (no `javascript:` links).
- **Errors:** in production, error responses carry no stack trace.
- **Demo account:** the public demo admin can't be edited, demoted or deleted, so its sign-in keeps working for every visitor.

## Built with

Node.js 24, Express 4, MongoDB Atlas with Mongoose 7, JSON Web Tokens, bcryptjs, Multer and Cloudinary (files), helmet, express-rate-limit. Hosted on Render.

## API overview

| Area | Public | Signed in | Admin only |
|---|---|---|---|
| `/api/user` | sign up, sign in, teachers list | own account (`/me`) | users, add staff, edit, roles, delete |
| `/api/profiles` | a profile; a teacher's activity | edit your own profile; a student's activity (teachers) | |
| `/api/posts`, `/api/comments` | approved posts and replies | post, reply, delete your reply | pending posts, approve, delete |
| `/api/announcements` | news and events on the site | | all items with their status, CRUD |
| `/api/research` | visible posts | | all posts, CRUD, picture and PDF |
| `/api/gallery`, `/api/carousel`, `/api/headdepartment` | read | | CRUD with pictures |
| `/api/content` | all site content in one request | | programs, courses, calendar, admissions, fees, settings |
| `/api/messages`, `/api/subscribers` | send a message, subscribe | | read, mark as read, delete |
| `/api/activity` | | | your most frequent actions, recent changes |

## Run it locally

```bash
git clone https://github.com/nour-hmadi/final_Backend.git
cd final_Backend
npm install
# create .env (see below), then:
npm run dev
```

The API starts on http://localhost:8000.

### Environment variables (`.env`, never committed)

| Name | What it is |
|---|---|
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | a long random string used to sign tokens |
| `CLOUD_NAME`, `API_KEY`, `API_SECRET` | Cloudinary account details |
| `PORT` | optional, default `8000` |
| `NODE_ENV` | `production` on the server: hides error details and the `localhost` CORS rule |
| `DEMO_PASSWORD` | optional, the demo students' password for `seed_community.js` |

## Scripts

| Command | What it does |
|---|---|
| `node make-admin.js <email> [first] [last]` | makes a user an admin (or creates one) and prints a new password once |
| `node make-demo-admin.js` | creates the public demo admin, or puts it back as it should be |
| `node seed.js --confirm` | replaces test content with the fictional demo set (dry run without `--confirm`; backups in `backups/`) |
| `node seed-content.js <path to site.js>` | copies the frontend's built-in texts into the database (only fills empty lists) |
| `node seed_community.js` | adds demo students, posts and replies to the Math Community |
| `node seed-photos.js` | adds 15 free Pexels photos to the home page and the gallery (skips those already there) |
| `node seed-research-text.js` | writes the full articles and authors of the six research posts (`--force` to rewrite) |
| `node migrate-news-dates.js` | one-time: gives older news items a full date |

## Project structure

```
index.js          the server: security settings, then one router per part of the site
config/           database and Cloudinary connection
models/           Mongoose schemas
controllers/      what each route does
routes/           URLs and who may use them
middlewares/      sign-in, admin, sanitizing, uploads, activity log, errors
utils/            file uploads, website-link checks
```

## Credits

Stock photos from [Pexels](https://www.pexels.com) (Pexels License). Built by Nour Hmadi: started in 2023 as a final project at Codi Tech, and reworked in 2026 with the security, dashboard, profiles and content features above.
