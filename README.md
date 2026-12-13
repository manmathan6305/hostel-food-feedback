# Hostel Food Feedback Tracker

A full-stack web application for hostel students and wardens. Students can rate daily meals (`Breakfast`, `Lunch`, or `Dinner`) and leave optional comments, while the hostel warden can monitor submissions, filter by meal, and track overall and meal-specific average ratings in real time.

- **GitHub Repository:** https://github.com/manmathan6305/hostel-food-feedback
- **Screenshots Directory:** https://github.com/manmathan6305/hostel-food-feedback/tree/main/screenshorts
- **Local App URLs (when running):** Frontend http://localhost:5173/ | Backend API http://127.0.0.1:5000

---

## Table of Contents

1. [Features and Functionality](#features-and-functionality)
2. [Technologies Used](#technologies-used)
3. [Application Architecture](#application-architecture)
4. [Database Schema](#database-schema)
5. [Setup and Installation](#setup-and-installation)
6. [Running the Application](#running-the-application)
7. [API Endpoints](#api-endpoints)
8. [Testing and Verification](#testing-and-verification)
9. [Screenshots](#screenshots)
10. [AI Development Experience (Code0)](#ai-development-experience-code0)
11. [Known Limitations](#known-limitations)

---

## Features and Functionality

- **Role Toggle (Student / Warden):** Switch between the Student submission view and Warden dashboard in [client/src/App.jsx](client/src/App.jsx).
- **Student Feedback Form:**
  - Select meal type: `Breakfast`, `Lunch`, or `Dinner`.
  - Choose an integer rating from `1` to `5` (defaults to `4`).
  - Enter an optional comment up to `500` characters with a live character counter (`0/500`).
  - Displays loading state, submission confirmation (`Feedback submitted successfully.`), and validation/network error banners.
- **Warden Dashboard:**
  - Displays total feedback count and rounded average rating (`e.g. 4.2/5`, or `—` when no feedback exists), calculated via MongoDB aggregation.
  - Filter entries by meal (`All meals`, `Breakfast`, `Lunch`, `Dinner`) or reload manually with **Refresh**.
  - Lists feedback newest first with meal tag, rating, formatted local date/time, and comment text.
  - Cancels stale in-flight API requests using `AbortController` when filters change quickly.
- **Backend Validation & Error Handling:**
  - Validates meal enum, integer rating range (`1`–`5`), comment length (`<= 500`), and query filters (`validateMealFilter`).
  - Returns structured JSON responses with appropriate HTTP status codes (`200`, `201`, `400`, `404`, `413`, `500`, `503`).

---

## Technologies Used

| Layer | Technologies |
|---|---|
| **Frontend** | React `^19.3.1`, Vite `^8.4.0`, CSS, `oxlint` `^1.94.0` |
| **Backend** | Node.js, Express `^5.3.0`, CORS `^2.8.6`, dotenv `^18.0.10` |
| **Database & ODM** | MongoDB, Mongoose `^9.13.4` |
| **Testing** | Jest `^29.7.0`, Supertest `^7.3.2`, `mongodb-memory-server` `^12.0.0` |

---

## Application Architecture

![Architecture Diagram](screenshorts/architecture-diagram.png)

### How the Layers Interact

1. **Student & Warden (Users):** Access the web app in a browser at `http://localhost:5173/`.
2. **React Frontend (`client/`):** Sends `fetch` **HTTP Requests** (`GET`, `POST`) to the backend and renders the **JSON Response** in `StudentView` or `WardenView`.
3. **Node.js and Express API (`server/src/index.js`):** Enables CORS, parses JSON bodies, and serves `/api/health`, `/api/feedback`, and `/api/feedback/stats`.
4. **Validation and Error Handling:** Validates request payloads and `?meal=` query filters, returning `400`, `404`, `413`, or `500` JSON errors when invalid input or faults occur.
5. **Mongoose ODM (`server/src/models/Feedback.js`):** Enforces schema constraints and executes queries and aggregations.
6. **MongoDB (`hostel_food_feedback.feedbacks`):** Stores feedback documents with `createdAt` / `updatedAt` timestamps and computes count and average rating via `$group` aggregation.

### Project Structure

```text
hostel-food-feedback/
├── client/                  # React + Vite frontend
│   ├── public/
│   ├── src/
│   │   ├── App.css
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── server/                  # Node.js + Express + Mongoose API
│   ├── src/
│   │   ├── models/Feedback.js
│   │   └── index.js
│   ├── .env.example
│   ├── feedback.test.js
│   └── package.json
├── screenshorts/            # Architecture diagram and verification screenshots
├── .gitignore
└── README.md
```

---

## Database Schema

Stored in MongoDB database `hostel_food_feedback`, collection `feedbacks` (defined in [server/src/models/Feedback.js](server/src/models/Feedback.js)):

| Field | Type | Constraints |
|---|---|---|
| `meal` | `String` | Required; enum: `'breakfast'`, `'lunch'`, `'dinner'` |
| `rating` | `Number` | Required; integer between `1` and `5` (`Number.isInteger`) |
| `comment` | `String` | Optional; trimmed; max `500` characters |
| `createdAt` | `Date` | Auto-generated via `timestamps: true` |
| `updatedAt` | `Date` | Auto-updated via `timestamps: true` |

---

## Setup and Installation

### Prerequisites

- **Node.js** `22.12` or later
- **MongoDB Server** running locally on port `27017` (or a valid MongoDB connection string)

### 1. Clone the Repository

```powershell
git clone https://github.com/manmathan6305/hostel-food-feedback.git
Set-Location .\hostel-food-feedback
```

### 2. Install Backend Dependencies & Configure `.env`

```powershell
Set-Location .\server
npm.cmd ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Default `server/.env.example`:

```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/hostel_food_feedback
```

### 3. Install Frontend Dependencies

From the repository root:

```powershell
Set-Location .\client
npm.cmd ci
```

*(Optional)* If your backend uses a different URL/port, copy `client/.env.example` to `client/.env` and update `VITE_API_BASE_URL` (defaults to `http://127.0.0.1:5000`):

```env
VITE_API_BASE_URL=http://127.0.0.1:5000
```

---

## Running the Application

Run the backend and frontend in **two separate PowerShell terminals** from the repository root:

### Terminal 1 — Start the Backend API

```powershell
Set-Location .\server
npm.cmd start
```

Expected output:

```text
MongoDB connected
Server listening on 5000
```

Backend API URL: `http://127.0.0.1:5000` (health endpoint: `http://127.0.0.1:5000/api/health`).

### Terminal 2 — Start the Frontend Dev Server

```powershell
Set-Location .\client
npm.cmd run dev
```

Open the URL printed by Vite in your browser: `http://localhost:5173/`.

*(Shortcut from the repository root once dependencies are installed: `npm --prefix server start` and `npm --prefix client run dev`.)*

---

## API Endpoints

| Method | Path | Query / Body | Success | Error |
|---|---|---|---|---|
| `GET` | `/api/health` | — | `200` `{ "ok": true }` | `503` `{ "ok": false }` |
| `POST` | `/api/feedback` | JSON `{ meal, rating, comment? }` | `201` `{ "success": true, "data": ... }` | `400` validation error |
| `GET` | `/api/feedback` | Optional `?meal=breakfast\|lunch\|dinner` | `200` `{ "success": true, "data": [...] }` | `400` invalid meal filter |
| `GET` | `/api/feedback/stats` | Optional `?meal=breakfast\|lunch\|dinner` | `200` `{ "success": true, "data": { averageRating, count } }` | `400` invalid meal filter |

- Feedback entries are returned sorted newest first (`createdAt: -1, _id: -1`).
- A meal with zero entries returns `{ "averageRating": null, "count": 0 }`.
- Unknown routes return `404`; oversized JSON bodies return `413`; malformed JSON or Mongoose validation errors return `400`; unexpected errors return `500`.

---

## Testing and Verification

### Backend Automated Tests (Jest + Supertest + `mongodb-memory-server`)

```powershell
Set-Location .\server
npm.cmd test
```

Runs **11 tests** in [server/feedback.test.js](server/feedback.test.js) covering valid submissions (`201`), invalid inputs (`400`), newest-first listing and meal filtering (`200`), stats aggregation (`200`), and unknown routes (`404`).

### Frontend Lint and Production Build

```powershell
Set-Location .\client
npm.cmd run lint
npm.cmd run build
```

---

## Screenshots

### Server & Frontend Startup

| Backend Server (`node .\src\index.js`) | Frontend Dev Server (`npm run dev`) |
|---|---|
| ![Backend Startup](screenshorts/Backend%20Screenshort.png) | ![Frontend Startup](screenshorts/Frontend%20screenshort.png) |

### Application Screens

| Student Feedback Form | Submission Confirmation |
|---|---|
| ![Student Form](screenshorts/student-form.png) | ![Submission Success](screenshorts/submission-success.png) |

| Warden Dashboard | Meal Filtering |
|---|---|
| ![Warden Dashboard](screenshorts/warden-dashboard.png) | ![Meal Filter](screenshorts/meal-filter.png) |

### API Test Results & Code0 Workflow

| Jest API Test Suite (`11/11` Passing) | Code0 API Development |
|---|---|
| ![API Testing](screenshorts/api-testing.png) | ![Code0 API](screenshorts/codezero-api.png) |

---

## AI Development Experience (Code0)

I used **Code0** (CodeZero) inside VS Code as an AI coding assistant throughout planning, implementation, testing, and troubleshooting of this project. Breaking the work into structured tasks (API scaffold, validation/error handling, React UI, automated tests, and documentation) helped move quickly from design to a working full-stack app, while independently verifying every change via MongoDB Compass, browser testing, `oxlint`, `vite build`, and `jest`.

### Specific Tasks Completed with Code0

1. **Express API & Validation Implementation (`server/src/index.js`, `server/src/models/Feedback.js`):** Used Code0 to structure the `Feedback` Mongoose schema, implement `POST /api/feedback`, `GET /api/feedback`, `GET /api/feedback/stats`, and `/api/health`, and wire `validateMealFilter` plus centralized `400`/`404`/`413`/`500` error handling. Independently verified with live MongoDB connection and `GET /api/health` returning `{"ok":true}`.
2. **React Student & Warden Interface (`client/src/App.jsx`, `client/src/App.css`):** Used Code0 to build `StudentView` (meal selector, 1–5 rating, 500-char comment counter, feedback banners) and `WardenView` (meal filter, feedback count and average display, `AbortController` request cancellation). Verified with `npm run lint` (`0` errors/warnings), `npm run build`, and browser walkthroughs.
3. **API Integration Test Suite & Jest Fixes (`server/feedback.test.js`, `server/package.json`):** Created and debugged 11 Supertest + Jest tests (`200`, `201`, `400`, `404`), resolved a duplicate `devDependencies` block in `server/package.json`, configured `runtimeAdapters: { os }` for Jest 29 VM compatibility with `mongodb` v7, and added local Windows `mongod.exe` detection so `npm test` completes all 11 tests cleanly.
4. **Server Startup & Lifecycle Debugging (`server/src/index.js`):** Fixed the missing `if (require.main === module)` startup invocation of `start()` so `npm start` connects to MongoDB and listens on port `5000` without breaking test imports, and fixed the Express 5 `app.listen` error callback check to avoid false `Server listening on 5000` logs on `EADDRINUSE`.

---

## Known Limitations

- The **Student / Warden** toggle is a demo control with no authentication or role-based access control.
- Meal options are fixed (`breakfast`, `lunch`, `dinner`), and editing or deleting submitted entries is out of scope.
- The Warden feedback list is not paginated.
