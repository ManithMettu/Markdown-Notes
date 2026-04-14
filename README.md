# Markdown Notes App

Production-ready full-stack Markdown Notes application with React (Vite), FastAPI, and SQLModel on PostgreSQL.

## Project Structure

```text
.
├── client/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Editor.jsx
│   │   │   ├── NotesList.jsx
│   │   │   └── Preview.jsx
│   │   ├── services/
│   │   │   └── api.js
│   │   └── App.jsx
│   └── .env.example
├── server/
│   ├── main.py
│   ├── models.py
│   ├── database.py
│   ├── schemas.py
│   ├── crud.py
│   ├── migrations/
│   ├── alembic.ini
│   └── requirements.txt
└── README.md
```

## Features

- Username/password authentication (register + login) with JWT bearer token
- User-isolated notes (each user only sees their own data)
- Create, update, delete, and list markdown notes
- Split-screen editor and live markdown preview
- Supports headings, bold/italic, ordered and unordered lists, links, inline code, and fenced code blocks
- Debounced auto-save (500ms) to reduce API load
- Search notes by title/content from the sidebar
- SQLModel persistence on PostgreSQL via `DATABASE_URL`

## Run Locally

### 1) Backend (FastAPI)

```bash
cd server
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
set -a && source .env && set +a
alembic upgrade head
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

Backend API: `http://localhost:8000`

#### Migrations

```bash
cd server
source .venv/bin/activate
export DATABASE_URL=postgresql+psycopg://USER:PASSWORD@HOST:5432/DB_NAME
alembic upgrade head
```

Create a new migration after model changes:

```bash
alembic revision --autogenerate -m "describe change"
alembic upgrade head
```

### 2) Frontend (Vite + React)

```bash
cd client
cp .env.example .env
npm install
npm run dev
```

Frontend app: `http://localhost:5173`

## API Endpoints

### Auth

- `POST /auth/register`
- `POST /auth/login`
- `GET /auth/me`

### Notes (requires `Authorization: Bearer <token>`)

- `GET /notes`
- `GET /notes/{id}`
- `POST /notes`
- `PUT /notes/{id}`
- `DELETE /notes/{id}`

## Deployment

### Backend (Render or Railway)

1. Create a new service and point it to the `server` directory.
2. Build command:
   ```bash
   pip install -r requirements.txt
   ```
3. Start command:
   ```bash
   uvicorn main:app --host 0.0.0.0 --port $PORT
   ```
4. Set env vars:
   - `FRONTEND_ORIGIN=https://<your-vercel-domain>`
   - `JWT_SECRET_KEY=<strong-random-secret>`
   - `DATABASE_URL=postgresql+psycopg://USER:PASSWORD@HOST:5432/DB_NAME`
5. Run migration on deploy:
   ```bash
   alembic upgrade head
   ```

### Backend (Vercel using `server/`)

`server/` is now configured for Vercel with:
- `server/vercel.json`
- `server/api/index.py`

Deploy steps:

1. Import repo in Vercel.
2. Set **Root Directory** to `server`.
3. Keep framework preset as **Other**.
4. Add env vars:
   - `FRONTEND_ORIGIN=https://<your-frontend-domain>`
   - `JWT_SECRET_KEY=<strong-random-secret>`
   - `DATABASE_URL=postgresql+psycopg://USER:PASSWORD@HOST:5432/DB_NAME`
5. Deploy.
6. Run migration:
   ```bash
   alembic upgrade head
   ```

Use a managed PostgreSQL database and set `DATABASE_URL` in Vercel before deploying.

### Frontend (Vercel)

1. Import repository in Vercel.
2. Set root directory to `client`.
3. Set environment variable:
   - `VITE_API_BASE_URL=https://<your-backend-domain>`
4. Build command: `npm run build`
5. Output directory: `dist`

## Notes on Architecture

- Backend uses layered separation: schemas (I/O), models (DB), CRUD (data access), and main (HTTP + auth layer).
- Frontend separates API client logic (`services/api.js`) from UI components.
- Axios instance + auth token interceptor centralizes API behavior.
- Autosave is implemented with a 500ms debounce in `App.jsx` for a balanced UX/performance tradeoff.
