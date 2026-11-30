# Employee Manager

COMP3123 Assignment 2: a full-stack MERN application where people sign up, log in and manage their own list of employees, including a search by department or position and a profile picture for each employee.

- **Student:** Arman Milani (101555606), George Brown College
- **Repository:** `101555606_comp3123_assignment2_reactjs`
- **Database name:** `comp3123_assignment2`

The whole system starts with one command (`docker compose up --build`) and opens at <http://localhost:3000>.

## Contents

1. [Project](#project)
2. [Installation and running](#installation-and-running)
3. [Configuration](#configuration)
4. [API](#api)
5. [Authentication and authorization](#authentication-and-authorization)
6. [Security](#security)
7. [Frontend](#frontend)
8. [Logging and health check](#logging-and-health-check)
9. [Testing](#testing)
10. [Known limitations](#known-limitations)

## Project

### What it does

- Sign up and log in. Passwords are hashed, and the login returns a JWT.
- Add, list, view, edit and delete employees. Every employee belongs to the user who created it, and nobody else can see, change or delete it.
- Search the employee list by department, position or both. The search runs on the backend.
- Upload a profile picture (JPEG, PNG or WebP, up to 2 MB) when adding or editing an employee.
- Friendly messages for every failure the spec lists: wrong credentials, duplicate user, validation errors, expired session, employee not found or not yours, too many requests, network failure, and a rejected picture.

### Technologies

| Part | Technology |
| --- | --- |
| Backend | Node.js, Express 5, TypeScript, Mongoose 9, zod (validation), bcrypt, jsonwebtoken, helmet, cors, express-rate-limit, multer, winston |
| Frontend | React 19, TypeScript, Vite, Material UI, TanStack Query, React Router, Axios |
| Database | MongoDB 8 |
| Tests | Vitest and Testing Library (frontend), Postman collection run with Newman (API) |
| Packaging | Docker and Docker Compose, nginx for the frontend |

### Architecture

The browser only talks to two things: the frontend files (served by nginx) and the backend API. Only the backend talks to MongoDB, and MongoDB is not published to the host machine at all.

```mermaid
flowchart LR
    B["Browser<br/>React app"]
    N["frontend container<br/>nginx :3000<br/>static React build"]
    A["backend container<br/>Express API :5001<br/>JWT, validation, uploads"]
    M[("mongo container<br/>MongoDB<br/>only reachable inside Docker")]
    V[("uploads volume<br/>profile pictures")]
    E["mongo-express<br/>127.0.0.1:8081<br/>database viewer"]

    B -- "1. loads the page (HTML, JS, CSS)" --> N
    B -- "2. Axios calls /api/v1/... with Authorization: Bearer token" --> A
    B -- "3. loads pictures from /uploads/..." --> A
    A -- "Mongoose, limited app account" --> M
    A --- V
    E -- "limited app account" --> M
```

The same thing in words:

1. The browser downloads the React app from nginx on port 3000. nginx never talks to the API.
2. The React app calls the API on port 5001 with Axios. After login every request carries `Authorization: Bearer <token>`.
3. The API validates the request, checks the token, and reads or writes MongoDB through Mongoose. The database is only reachable from inside the Docker network, using an account that can read and write the application database and nothing else.
4. Profile pictures are saved to disk (a Docker volume) and the database stores only their path. The browser loads them from the API under `/uploads/...`.
5. Because the frontend (port 3000) and the API (port 5001) are different origins, the API sends CORS headers for the frontend's origin and no other.

### Project structure

```
101555606_comp3123_assignment2_reactjs/
├── docker-compose.yml          mongo, mongo-express, backend, frontend
├── .env.example                settings for Docker Compose (copy to .env)
├── docker/mongo-init/          creates the limited MongoDB account on first start
├── backend/                    Express API (TypeScript, no src folder)
│   ├── index.ts                starts the server, shuts down cleanly
│   ├── app.ts                  middleware order and routes
│   ├── config/                 env (validated), logger, database connection
│   ├── middleware/             auth, rate limiters, upload, errors, request log
│   ├── models/                 User and Employee (Mongoose)
│   ├── controllers/            user and employee logic
│   ├── routes/                 /api/v1/user, /api/v1/emp, /health
│   ├── validators/             zod schemas for every request body and query
│   ├── utils/                  tokens, image checks and storage, helpers
│   ├── scripts/seed.ts         demo users and employees
│   ├── postman/                Postman collection and its test files
│   ├── uploads/  logs/         runtime folders (contents are not committed)
│   ├── Dockerfile              two stages, runs as a non-root user
│   └── .env.example
└── frontend/                   React app (TypeScript)
    ├── src/
    │   ├── api/                Axios instance, API calls, query client, types
    │   ├── components/         layout, forms, table, dialogs, route guards
    │   ├── context/            auth session and notifications
    │   ├── hooks/              data hooks and small UI hooks
    │   ├── pages/              one file per screen
    │   ├── utils/              session storage, validation, error messages
    │   └── test/               test setup and helpers
    ├── nginx.conf.template     security headers and single-page-app routing
    ├── Dockerfile              two stages: build with Node, serve with nginx
    └── .env.example
```

## Installation and running

### Option A: Docker Compose (recommended)

You need Docker with Compose v2. Nothing else (no Node.js, no MongoDB) has to be installed.

1. **Clone the repository**

   ```bash
   git clone https://github.com/TH3DeadEye/101555606_comp3123_assignment2_reactjs.git
   cd 101555606_comp3123_assignment2_reactjs
   ```

2. **Configure the environment variables.** Copy the example file and fill in the empty values. The passwords may contain letters and numbers only, and `openssl rand -hex 16` makes a good one. `JWT_SECRET` needs at least 32 characters (`openssl rand -hex 32`). Every variable is explained in [Configuration](#configuration).

   ```bash
   cp .env.example .env
   ```

   The frontend needs no `.env` file in this mode: its API address comes from `API_PUBLIC_URL` in the root `.env`.

3. **Build and start everything**

   ```bash
   docker compose up --build
   ```

   The first start downloads the images and compiles both apps, which takes a few minutes. When all four services are healthy the application is ready (`docker compose ps` shows the state).

4. **Open the application** at <http://localhost:3000>.

   | Address | What it is |
   | --- | --- |
   | <http://localhost:3000> | the React application |
   | <http://localhost:5001/health> | API health check |
   | <http://localhost:8081> | mongo-express, a viewer for the database (log in with `MONGO_EXPRESS_USER` / `MONGO_EXPRESS_PASSWORD`; reachable from this computer only) |

5. **(Optional) Load the demo data.** This creates two users, each with a few employees and some profile pictures, so the two-user test can be tried straight away:

   ```bash
   docker compose exec backend node dist/scripts/seed.js --force
   ```

   | Username | Email | Password |
   | --- | --- | --- |
   | `alice` (User A) | alice@example.com | `Demo@12345` |
   | `bob` (User B) | bob@example.com | `Demo@12345` |

   These are test accounts for marking. They protect no real data. Running the command again resets those two users only.

6. **Run the API tests**, see [Testing](#testing).

Useful commands:

```bash
docker compose logs -f backend      # follow the API's output
docker compose stop                 # stop, keep all data
docker compose down                 # remove the containers, keep the data volumes
docker compose down -v              # remove everything, including the database and pictures
```

The database, the uploaded pictures and the log files live in Docker volumes, so they survive `down` and `up`. MongoDB creates its limited application account only the first time it starts with an empty volume. If you change `MONGO_APP_USER` or `MONGO_APP_PASSWORD` afterwards, run `docker compose down -v` once so the account is created again.

### Option B: run locally without Docker

You need Node.js 22 or newer and a MongoDB server. The quickest MongoDB is a throwaway container that is reachable from this computer only:

```bash
docker run -d --name dev-mongo -p 127.0.0.1:27017:27017 mongo:8
```

(A MongoDB installed on the machine works as well. Use its address in `MONGODB_URI`.)

**Backend** (API on <http://localhost:5001>)

```bash
cd backend
npm install
cp .env.example .env        # then set JWT_SECRET to a random value of 32+ characters
npm run dev                 # restarts on every change
npm run seed                # optional: demo users alice and bob
```

For a production-style run use `npm run build` followed by `npm start`.

**Frontend** (app on <http://localhost:5173>)

```bash
cd frontend
npm install
cp .env.example .env        # VITE_API_URL=http://localhost:5001
npm run dev
```

Open <http://localhost:5173>. The default `CORS_ORIGIN` of the backend already allows this address.

## Configuration

Real values live in `.env` files. They are listed in `.gitignore`, so they are never committed, and the `.env.example` files contain no secrets.

### Root `.env` (Docker Compose)

| Variable | Required | Default in `.env.example` | Meaning |
| --- | --- | --- | --- |
| `MONGO_DB` | no | `comp3123_assignment2` | Name of the application database |
| `MONGO_ROOT_USER` | yes | `root` | MongoDB administrator. Used only once, to set the database up |
| `MONGO_ROOT_PASSWORD` | yes | empty | Password of the administrator |
| `MONGO_APP_USER` | yes | `employee_app` | The account the backend and mongo-express use. It can read and write `MONGO_DB` and nothing else |
| `MONGO_APP_PASSWORD` | yes | empty | Password of that account (letters and numbers only, it becomes part of a connection URL) |
| `MONGO_EXPRESS_USER` | yes | `admin` | Login for the mongo-express viewer |
| `MONGO_EXPRESS_PASSWORD` | yes | empty | Password for the viewer |
| `JWT_SECRET` | yes | empty | Secret that signs login tokens, at least 32 characters |
| `JWT_EXPIRES_IN` | no | `1h` | Lifetime of a login: a number and `s`, `m`, `h` or `d` |
| `API_PUBLIC_URL` | no | `http://localhost:5001` | Where the **browser** finds the API. It is written into the frontend when the image is built, and nginx also uses it in its Content-Security-Policy |
| `CORS_ORIGIN` | no | `http://localhost:3000` | The frontend's address as the browser sees it, the only origin the API accepts |

Compose stops with a clear message if a required value is missing. If you change `API_PUBLIC_URL`, rebuild with `docker compose up --build`.

### `backend/.env`

Docker Compose sets these itself, so this file is only used when you run the backend locally.

| Variable | Default | Meaning |
| --- | --- | --- |
| `NODE_ENV` | `development` | `development`, `production` or `test` |
| `PORT` | `5001` | Port of the API (5000 is used by AirPlay on macOS) |
| `MONGODB_URI` | none, required | Connection string, for example `mongodb://127.0.0.1:27017/comp3123_assignment2`. It may contain a password, so it is never logged |
| `JWT_SECRET` | none, required | At least 32 characters or the server refuses to start |
| `JWT_EXPIRES_IN` | `1h` | Token lifetime, for example `30m`, `1h`, `7d` |
| `CORS_ORIGIN` | none, required | Comma-separated list of allowed frontend origins. No wildcard, no path, no trailing slash. For example `http://localhost:5173,http://localhost:3000` |
| `RATE_LIMIT_WINDOW_MINUTES` | `15` | Length of the rate-limit window |
| `AUTH_RATE_LIMIT_MAX` | `10` | Failed logins, and separately signup requests, allowed per window and IP address |
| `API_RATE_LIMIT_MAX` | `300` | All `/api` requests allowed per window and IP address |
| `UPLOAD_DIR` | `uploads` | Folder where profile pictures are stored (`/app/uploads` in Docker) |
| `LOG_LEVEL` | `info` | `error`, `warn`, `info` or `debug` |
| `LOG_DIR` | `logs` | Folder for the log files (`/app/logs` in Docker) |

The backend checks all of these at startup and prints every problem it finds before exiting, instead of failing later in some request.

### `frontend/.env`

| Variable | Default | Meaning |
| --- | --- | --- |
| `VITE_API_URL` | `http://localhost:5001` | Address of the backend API, without a trailing slash |

Vite copies every `VITE_` variable into the JavaScript that is sent to the browser, so never put a secret in this file. In Docker the value is set at build time from `API_PUBLIC_URL`.
