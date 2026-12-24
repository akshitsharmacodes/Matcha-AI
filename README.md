# Matcha

Matcha compares a resume with a job description, scores it from 0 to 100, and marks which skills it found and which are missing. Shortlisted candidates get a link to a voice interview with an AI interviewer.

- **Backend:** Django REST API in `core/`, PostgreSQL in production, SQLite by default on your PC
- **Frontend:** React, Vite and Tailwind in `matcha_frontend/`
- **Outside services:** Clerk (sign-in), OpenRouter (scoring), Pinecone (job search index), Beyond Presence (interviews), Gmail (email)

## Run it on your PC

You need Python 3.10+ and Node.js 20.19+.

> **Check `DATABASE_URL` in `.env` first.** If it points to the live database, everything below, `migrate` included, changes live data. Remove that line to use a local SQLite file.

Backend, from this folder:

```bash
python -m venv env
.\env\Scripts\activate          # macOS/Linux: source env/bin/activate
pip install -r requirements.txt
copy .env.example .env          # skip this if you already have a .env. macOS/Linux: cp
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

Frontend, in a second terminal. Put `VITE_CLERK_PUBLISHABLE_KEY=...` in `matcha_frontend/.env.local` first:

```bash
cd matcha_frontend
npm install
npm run dev
```

The site opens at http://localhost:5173 and talks to the backend at http://127.0.0.1:8000. Set `VITE_API_BASE_URL` to use another backend.

## Who can do what

| | Not signed in | Candidate | Approved hiring account |
|---|---|---|---|
| Read jobs | Yes | Yes | Yes |
| Apply, follow and withdraw own applications | | Yes | Yes |
| Post, edit and delete jobs | | | Yes |
| See all candidates, resumes and scores, and send invitations | | | Yes |

Every new account is a candidate. To give someone hiring access:

1. They open **Hiring** on the site and press **Ask for hiring access**.
2. You open `/admin/` on the backend, go to **User profiles**, tick **Is hr approved** and save.

An interview page has no sign-in: whoever has the link can open it.

## How a resume is scored

1. The candidate uploads a PDF with selectable text, up to 5 MB.
2. The AI model scores it in the background. 85 or more is shortlisted, anything lower is marked not selected. The number is `SHORTLIST_THRESHOLD` in `core/tasks.py`.
3. The candidate and all approved hiring accounts get an email.

If the AI call fails, nobody is rejected or emailed. The candidate shows as **Scoring failed**, and **Score again** retries.

Background work runs inside the web server, so a restart can interrupt it. To avoid that, set `REDIS_URL` (`docker-compose up -d` starts Redis) and run `celery -A matcha_backend worker -l info`, with `--pool=solo` on Windows.

## Email

`EMAIL_HOST_PASSWORD` must be a Gmail **App Password**, not the normal one. Test it with:

```bash
python manage.py sendtestemail you@example.com
```

Render's free plan [blocks the ports Gmail needs](https://render.com/changelog/free-web-services-will-no-longer-allow-outbound-traffic-to-smtp-ports), so email from the live site needs a paid Render plan or an email service with a web API.

## Put it live

**Backend on Render**

- Build command: `bash build.sh`. It also updates the database. With only `pip install`, new versions break on missing columns.
- Start command: `gunicorn matcha_backend.wsgi`
- Set everything from `.env.example`, always including `SECRET_KEY`. Don't set `DEBUG`.
- Uploaded PDFs are lost on each deploy unless you add a disk. The text and score stay in the database.

**Frontend on Vercel**

- Set `VITE_CLERK_PUBLISHABLE_KEY` and `VITE_API_BASE_URL` (the backend address, without `/api`).

**Clerk**

- Under **Sessions**, customise the session token with `{"email": "{{user.primary_email_address}}"}`. Hiring accounts get no email without it.
- For welcome emails, add a webhook to `/api/clerk-webhook/` and put its secret in `CLERK_WEBHOOK_SECRET`.

## Check your changes

```bash
python manage.py test core.tests
cd matcha_frontend
npm run lint
node --test src/highlight.test.js
npm run build
```

Tests need a database user that can create databases, so run them with SQLite rather than the live `DATABASE_URL`.
