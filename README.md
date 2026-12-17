# Student Management System (PostgreSQL)

A full-stack academic administration portal for **Kargil DCPD** built with React, Express, and PostgreSQL, ready for free cloud deployment on Render.

## Stack
- **Frontend**: React 18 + Vite 8
- **Backend**: Node.js + Express (`backend/src/server.js`)
- **Database**: PostgreSQL (`pg`) with automatic schema initialization on boot
- **Cloud Deployment**: Render Blueprint (`render.yaml`) serving both frontend and API from one free web service
- **Containers**: Docker + Docker Compose (`compose.yaml`)

## Features
- **Admin Portal**: JWT login and setup-key protected admin registration (`Register Admin` tab)
- **Dashboard Overview**: Live student, course, semester, and today's attendance KPIs with interactive distribution charts
- **Student Directory**: Add, edit, delete, search, filter by course/semester, and export filtered records as CSV
- **Daily Attendance**: Date-based roll call with bulk actions (`Mark Filtered Present` / `Absent`) and batch persistence
- **REST API**: Health check (`/api/health`), auth, student CRUD, and attendance endpoints

## Free Cloud Deployment on Render

This repository includes a [`render.yaml`](render.yaml) Blueprint that deploys the React frontend and Express API together on a single free Render Web Service plus a free PostgreSQL database:

1. Push this repository to GitHub (`main` branch).
2. Open [Render Dashboard](https://dashboard.render.com) → **New +** → **Blueprint** and select this GitHub repository.
3. Render automatically provisions:
   - Web service `student-management-system` (`plan: free`)
   - PostgreSQL database `student-management-db` (`plan: free`)
   - Generated secrets for `JWT_SECRET` and `ADMIN_SETUP_KEY`
4. After the first deploy completes:
   - Open your Render service → **Environment** and copy the generated `ADMIN_SETUP_KEY`.
   - Open your live app URL, switch to **Register Admin**, enter a username, a 12+ character password, and the `ADMIN_SETUP_KEY`, then sign in.

> **Long-term Free Database Tip:** Render's free PostgreSQL tier expires 30 days after creation. To keep your database free indefinitely, create a free PostgreSQL database on [Neon](https://neon.tech) or [Supabase](https://supabase.com) and paste its connection string into `DATABASE_URL` in Render's **Environment** settings (SSL is enabled automatically for external Postgres hosts).

## Local Development (without Docker)

You need Node.js 20+ and a PostgreSQL connection string (`DATABASE_URL`).

### 1. Backend
```bash
cd backend
cp .env.example .env
# Edit backend/.env with your DATABASE_URL, JWT_SECRET, and ADMIN_SETUP_KEY
npm install
npm run dev
```
Backend listens on `http://localhost:5000`. Tables (`admins`, `students`, `attendance`) are created automatically on startup.

### 2. Frontend (new terminal)
```bash
cd frontend
npm install
npm run dev
```
Frontend listens on `http://localhost:5173` and proxies `/api` to `http://localhost:5000`.

## Local Docker Compose
```bash
docker compose up --build
```
- Frontend (Nginx): `http://localhost:5173`
- Backend API: `http://localhost:5000`
- PostgreSQL: internal service `postgres:5432`

## API Endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/health` | Public | API and PostgreSQL connection health |
| POST | `/api/auth/register` | Setup Key | Register admin (`username`, `password >= 12`, `setupKey`) |
| POST | `/api/auth/login` | Public | Authenticate admin and return JWT |
| GET | `/api/students` | Public | List students; optional `?search=` |
| GET | `/api/students/:id` | Public | Get one student by ID |
| POST | `/api/students` | Bearer JWT | Create student |
| PUT | `/api/students/:id` | Bearer JWT | Update student |
| DELETE | `/api/students/:id` | Bearer JWT | Delete student |
| GET | `/api/attendance?date=YYYY-MM-DD` | Bearer JWT | Get attendance records for a date |
| POST | `/api/attendance` | Bearer JWT | Batch upsert attendance records for a date |
