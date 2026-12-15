# Seconds Fullstack — Notes API

A full-stack demo: React frontend (Vite) + Express API + JSON-file database.

## Run

1. `npm install`
2. Terminal 1: `npm run server` (API on http://127.0.0.1:4173)
3. Terminal 2: `npm run dev` (frontend on http://127.0.0.1:5173, proxies /api)

## API

- `GET /api/health` — health check
- `GET /api/notes` — list notes
- `POST /api/notes` — create note `{ "title": "..." }`
- `PATCH /api/notes/:id` — update `{ "done": true }` or `{ "title": "..." }`
- `DELETE /api/notes/:id` — delete note

Data persists in `data/db.json`. This is a demo database — for production use a real database (PostgreSQL, SQLite, etc.).
