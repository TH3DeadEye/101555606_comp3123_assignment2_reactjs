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
   | `Test1` (User A) | test1@example.com | `Demo@12345` |
   | `Test2` (User B) | test2@example.com | `Demo@12345` |

   These are test accounts for marking. They protect no real data. Usernames are not case-sensitive: `Test1` is stored as `test1` (that is how the app shows it), and either spelling logs in. Running the command again resets those two users only.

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
npm run seed                # optional: demo users Test1 and Test2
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

## API

Base URL: `http://localhost:5001`. All API routes are under `/api/v1`. Requests and responses are JSON, except that adding or editing an employee may also be sent as `multipart/form-data` (needed for a picture). The Postman collection in `backend/postman/` contains a request for every row below.

| Method | Path | Auth | Success | Purpose |
| --- | --- | --- | --- | --- |
| POST | `/api/v1/user/signup` | no | 201 | Create an account |
| POST | `/api/v1/user/login` | no | 200 | Log in, receive a JWT |
| GET | `/api/v1/emp/employees` | yes | 200 | List my employees |
| POST | `/api/v1/emp/employees` | yes | 201 | Create an employee (optional picture) |
| GET | `/api/v1/emp/employees/search?department=&position=` | yes | 200 | Search my employees |
| GET | `/api/v1/emp/employees/:eid` | yes | 200 | Get one employee |
| PUT | `/api/v1/emp/employees/:eid` | yes | 200 | Update an employee (optional new picture) |
| DELETE | `/api/v1/emp/employees?eid=<id>` | yes | 204 | Delete an employee |
| GET | `/uploads/<file>` | no | 200 | A stored profile picture |
| GET | `/health` | no | 200 or 503 | Health check |

"Auth: yes" means the header `Authorization: Bearer <token>` is required.

### Users

**`POST /api/v1/user/signup`**

```json
{ "username": "test1", "email": "test1@example.com", "password": "Demo@12345" }
```

- `username`: 3 to 30 characters, letters, numbers, `.`, `_` and `-`. It is stored in lower case and must be unique.
- `email`: a valid address, at most 254 characters, stored in lower case and unique.
- `password`: 8 to 72 bytes with a lowercase letter, an uppercase letter, a number and a special character.
- Any other property is rejected (400), so a client cannot slip in extra fields.

Response `201`:

```json
{
  "message": "User registered successfully.",
  "user": { "_id": "6650...", "username": "test1", "email": "test1@example.com", "created_at": "...", "updated_at": "..." }
}
```

The password (or its hash) is never returned. A taken username or email gives `409`.

**`POST /api/v1/user/login`**

Send a `username` or an `email` (or both, which must then belong to the same account) and the `password`.

```json
{ "username": "test1", "password": "Demo@12345" }
```

Response `200`:

```json
{ "message": "Login successful.", "token": "<jwt>", "user": { "_id": "6650...", "username": "test1", "email": "test1@example.com" } }
```

Wrong password and unknown account give the same `401 INVALID_CREDENTIALS` message, so the response does not reveal which accounts exist.

### Employees

An employee looks like this:

```json
{
  "_id": "6651...",
  "first_name": "Emma",
  "last_name": "Johnson",
  "email": "emma.johnson@example.com",
  "position": "Software Engineer",
  "department": "Engineering",
  "salary": 98000,
  "date_of_joining": "2022-03-14T00:00:00.000Z",
  "profile_picture": "/uploads/3f2b9c1e-....png",
  "user": "6650...",
  "created_at": "...",
  "updated_at": "..."
}
```

| Field | Rules |
| --- | --- |
| `first_name`, `last_name` | required, at most 50 characters, letters (any language), spaces, `.`, `'` and `-` |
| `email` | required, valid address, **unique per owner** (two different users may each have an employee with the same address) |
| `position`, `department` | required, 2 to 100 characters, letters, numbers and common punctuation such as `& / . , ( ) + # -` |
| `salary` | required, greater than 0, at most 10,000,000, at most 2 decimal places |
| `date_of_joining` | required, `YYYY-MM-DD` or a full ISO timestamp, between 1950 and one year from today. Stored as midnight UTC |
| `profile_picture` | optional file (see below). `null` when there is none |
| `user` | the owner. Set by the server from the token, **never** from the request |

**`GET /api/v1/emp/employees`** returns a JSON array with the logged-in user's employees only, sorted by last name, then first name. An empty array means there are none yet.

**`POST /api/v1/emp/employees`** creates an employee from the fields above. All seven text fields are required. The response is `201` with the new employee. A duplicate email for the same owner gives `409`.

**`GET /api/v1/emp/employees/:eid`** returns one employee.

**`PUT /api/v1/emp/employees/:eid`** updates an employee. Every field is optional, but at least one field or a new picture must be sent, and the sent fields follow the same rules as on creation. The response is `200` with the updated employee. When a new picture is uploaded, the old picture file is deleted.

**`DELETE /api/v1/emp/employees?eid=<id>`** deletes the employee and its picture file. The response is `204` with no body.

For the three routes that take an id: `400` if the id is not a valid 24-character id, **`403`** if the employee exists but belongs to someone else, **`404`** if no employee has that id.

### Search

**`GET /api/v1/emp/employees/search?department=Eng&position=engineer`**

- Search by `department`, by `position`, or both. At least one is required (`400` otherwise). A blank value counts as not given.
- The match is **partial and case-insensitive** (`eng` finds `Engineering`). When both are given, an employee must match both.
- The search text is escaped, so it is matched literally: `.*` or `$ne` have no special meaning.
- It only ever searches the logged-in user's own employees.
- The response is `200` with an array in the same order as the list. No match gives `200` and `[]`, not an error.

### Profile picture upload

Send the employee as `multipart/form-data` and put the file in a field named `profile_picture`. The other fields are normal text fields (a salary written as text such as `55000.50` is accepted).

```bash
curl -X POST http://localhost:5001/api/v1/emp/employees \
  -H "Authorization: Bearer $TOKEN" \
  -F first_name=Emma -F last_name=Johnson -F email=emma@example.com \
  -F position="Software Engineer" -F department=Engineering \
  -F salary=98000 -F date_of_joining=2022-03-14 \
  -F profile_picture=@backend/postman/fixtures/profile.png
```

Restrictions:

- Only **JPEG, PNG and WebP**, **one file**, at most **2 MB**.
- The server does not trust the file name or the type the client claims. It reads the first bytes of the file and accepts it only if they really are a JPEG, PNG or WebP image. A script or text file renamed `.png` is refused, and SVG is not accepted at all.
- A rejected file never touches the disk, and nothing from the request is saved.
- The file is stored under a random name (`/uploads/<uuid>.jpg|png|webp`). The original name is never used, so there is nothing to overwrite or traverse. The employee stores only this path.
- The frontend shows a picture by putting the API address in front of the path: `http://localhost:5001/uploads/<uuid>.png`.

| Problem | Status | `code` |
| --- | --- | --- |
| Not a JPEG, PNG or WebP image | 400 | `INVALID_FILE_TYPE` |
| Larger than 2 MB | 413 | `FILE_TOO_LARGE` |
| More than one file | 400 | `TOO_MANY_FILES` |
| File in a field with another name | 400 | `UNEXPECTED_FILE` |

### Errors

Every error has the same shape, so the frontend handles them in one place:

```json
{
  "status": "error",
  "code": "VALIDATION_ERROR",
  "message": "Validation failed. Please check the submitted values.",
  "errors": [{ "field": "email", "message": "Enter a valid email address." }]
}
```

`errors` appears for validation and conflict errors (one entry per field, so a form can show each message next to the right input). `retry_after_seconds` appears on `429`. Stack traces and database messages never reach the client: anything unexpected becomes a generic `500 INTERNAL_ERROR`, and the real cause goes to the log file.

| Status | `code` | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | A field is missing, has the wrong type or format, or is not allowed |
| 400 | `MALFORMED_JSON`, `INVALID_VALUE`, `INVALID_FILE_TYPE`, `TOO_MANY_FILES`, `UNEXPECTED_FILE`, `BAD_UPLOAD` | Unreadable body, a bad id value, or a problem with the upload |
| 401 | `AUTH_REQUIRED` | No `Authorization` header |
| 401 | `TOKEN_INVALID` | Malformed, forged or tampered token, or the account no longer exists |
| 401 | `TOKEN_EXPIRED` | The token's time is up |
| 401 | `INVALID_CREDENTIALS` | Wrong username/email or password at login |
| 403 | `FORBIDDEN` | The employee belongs to another user |
| 404 | `NOT_FOUND` | No employee with that id |
| 404 | `ROUTE_NOT_FOUND` | No such route |
| 409 | `CONFLICT` | Username or email already taken, or duplicate employee email for this owner |
| 413 | `FILE_TOO_LARGE`, `PAYLOAD_TOO_LARGE` | Picture over 2 MB, or JSON body over 10 KB |
| 429 | `RATE_LIMITED` | Too many requests (see [Security](#security)) |
| 500 | `INTERNAL_ERROR` | Anything unexpected |

### Health check

`GET /health` (no login needed):

```json
{ "status": "ok", "uptime_seconds": 421, "timestamp": "2026-11-30T15:04:05.000Z", "database": "connected" }
```

It answers `200` while MongoDB is connected and `503` with `"status": "error"` and `"database": "disconnected"` otherwise. Docker uses it for the backend's healthcheck.

## Authentication and authorization

### Signup and login

1. **Signup.** The body is validated with zod. The password is hashed with **bcrypt (cost 12)** in a Mongoose `pre('save')` hook, so a plain-text password can never be stored. The password field is also `select: false` and removed from JSON output, so the hash is not returned by accident.
2. **Login.** The user is looked up by username or email and the password is compared with bcrypt. Unknown account and wrong password give the same `401` message. When the account does not exist the server still runs a bcrypt comparison against a dummy hash, so both cases take the same time and the response time does not reveal valid usernames.
3. **Token.** A successful login returns a signed JWT (**HS256**). It contains only the user's id (`sub`) and the expiry (`exp`, default 1 hour). A JWT is signed, not encrypted, so nothing personal is put in it.
4. **Every protected request** goes through the `authenticate` middleware, which:
   - requires `Authorization: Bearer <token>` (otherwise `401 AUTH_REQUIRED`),
   - verifies the signature and expiry, accepting only HS256 (so `alg: none` and algorithm-swapping tricks fail) and answering `401 TOKEN_EXPIRED` or `401 TOKEN_INVALID`,
   - loads the user from MongoDB, so a token for a deleted account stops working,
   - puts the verified user on `req.user`. Everything after this point uses `req.user`, never anything the client sends.

### How the frontend stores and sends the token

- After login the token and the public user details are saved in **`localStorage`** (`token`, `user`), so the session survives a page refresh.
- One Axios instance adds `Authorization: Bearer <token>` to every request (a request interceptor).
- The token's `exp` is read (the signature is not checked, the server does that) only to improve the user experience: an expired session is detected when the page opens, when it is restored from the browser's back/forward cache, and by a timer that fires at the moment of expiry.
- A `401` from any protected endpoint (a response interceptor) clears the session and sends the user to the login page with a message such as "Your session has expired". Login and signup are excluded, because for them a `401` or `409` only means "wrong password" or "name taken".
- Logging out in one browser tab logs out the other tabs too, through the `storage` event.

**The trade-off.** `localStorage` can be read by any JavaScript that runs on the page, so a cross-site scripting (XSS) bug would let an attacker steal the token. The alternative is an `HttpOnly` cookie, which scripts cannot read, but it brings its own work: the browser sends it automatically, so the API would need CSRF protection (`SameSite` cookies or CSRF tokens) and CORS with credentials. This project keeps the token in `localStorage`, as the assignment describes ("JWT stored and sent with Axios requests"), and reduces the XSS risk instead: React escapes all text, nothing is rendered as raw HTML, nginx sends a strict Content-Security-Policy (only the app's own scripts may run), and tokens are short-lived (1 hour). A production system with sensitive data should consider the cookie approach.

### Users can only reach their own employees

Ownership is enforced on the server, in four layers:

1. **The owner comes from the token.** An employee's `user` field is set from `req.user` when it is created. The request body is never trusted for it: the schemas are strict, so a body that contains `user`, `_id`, `created_at` or `profile_picture` as text is rejected with `400`.
2. **Every query contains the owner.** List and search use `{ user: req.user.id, ... }`. Reading, updating and deleting load the employee with `{ _id, user }`, so another user's document is never even loaded. The final write (`findOneAndUpdate`, `deleteOne`) repeats the owner in its filter.
3. **The right status code.** If the owner-scoped lookup finds nothing, a second question decides the answer: the employee exists for somebody else, so `403 FORBIDDEN`, or it does not exist, so `404 NOT_FOUND`. Ownership is checked before the request body is looked at, so a stranger gets the same answer whatever they send.
4. **The frontend shows it.** Typing `/employees/<another user's id>` (or its `/edit` address) in the browser shows an "Access denied" screen, and a deleted or unknown id shows "Not found". Hiding buttons would not be security, which is why the server decides.

This is also what the required two-user test checks: User A sees only A's employees, A's searches return only A's employees, and A cannot open, edit or delete B's employee by typing its address (and the other way round).

## Security

| Area | What the project does |
| --- | --- |
| **Password hashing** | bcrypt with cost 12. Passwords longer than 72 bytes are refused rather than silently cut (bcrypt ignores everything after 72 bytes). Strength rules: 8+ characters with lowercase, uppercase, number and special character, checked in the form (live checklist) and again on the server. |
| **JWT** | HS256 only, secret of at least 32 characters (the server will not start with a shorter one), short expiry, only `sub` and `exp` inside, user must still exist. |
| **Helmet** | `helmet()` on the API: `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options`, `Referrer-Policy` and others. `X-Powered-By` is removed. API responses also carry `Cache-Control: no-store`, so tokens and personal data are not cached. The frontend's nginx sends its own security headers and a Content-Security-Policy. |
| **Rate limiting** | Per client IP address, in memory, with a 15-minute window. **Login:** 10 *failed* attempts (successful logins do not count, so real users are never locked out). **Signup:** 10 requests. **Whole API:** 300 requests. The 11th attempt gets `429 RATE_LIMITED` with a `Retry-After` header and `retry_after_seconds`, and the UI shows how long to wait. Limits are configurable (see [Configuration](#configuration)). |
| **Input validation** | zod schemas for every body, query and id, on the server, and the same rules in the React forms for instant feedback. Schemas are strict (unknown fields are rejected). Strings must be strings, which stops NoSQL operator injection such as `{"$ne": null}`. Ids must be valid ObjectIds. Search text is regex-escaped. JSON bodies are limited to 10 KB. Names, positions and departments only accept sensible characters, so `<script>` is rejected. |
| **CORS** | Only the origins listed in `CORS_ORIGIN` are allowed (no `*`, checked at startup). Methods `GET POST PUT DELETE OPTIONS` and headers `Content-Type` and `Authorization` only. The middleware runs first, so even error responses (such as `429`) carry the headers and the frontend can read them. |
| **File upload** | JPEG, PNG and WebP only, one file, 2 MB maximum, checked twice (claimed type, then the real file signature). Random file names, kept in memory until everything else has validated, stored without execute permission, served with `index: false` and no dotfiles. When an employee is deleted or its picture replaced, the old file is removed, and only file names the app generated itself can ever be deleted. |
| **Environment variables** | Secrets live only in `.env` files that are git-ignored. `.env.example` files hold no secrets. The backend validates its configuration at startup and exits with a clear message when something is wrong. Compose refuses to start when a required value is missing. Nothing secret is ever logged. |
| **Database access** | MongoDB is reachable only from the backend: it has no published port in Docker Compose, authentication is on, and the application uses an account limited to `readWrite` on its own database. The root account is used once, to create that account. mongo-express listens on `127.0.0.1` only and asks for a password. |
| **Containers** | Both app images are multi-stage builds without compilers or dev dependencies, run as non-root users, and mongo-express is pinned to an exact image version. |
| **Errors** | Unexpected errors become a generic `500` for the client. Stack traces go to the log only. |

## Frontend

A single-page React app written in TypeScript, built with Vite and styled with Material UI. Each screen is its own lazily loaded chunk, so the first page load only downloads what it needs.

### Routes

| Path | Access | Screen |
| --- | --- | --- |
| `/login` | public only (a logged-in user is sent to `/employees`) | Log in with username or email |
| `/signup` | public only | Create an account, with a live password checklist |
| `/employees` | login required | Employee table with the search bar, add button, and delete with confirmation |
| `/employees/add` | login required | Add employee, with picture picker and preview |
| `/employees/:id` | login required | Employee details |
| `/employees/:id/edit` | login required | Edit employee, replace the picture |
| `/` | | Redirects to `/employees` |
| anything else | | "Page not found" |

`ProtectedRoute` sends visitors without a session to `/login`, whichever address they typed or bookmarked. `PublicOnlyRoute` keeps logged-in users away from the login and signup forms. These guards only decide what is shown: the API checks the token on every request, so bypassing the guards would give a visitor nothing.

### Main components

| Component | Job |
| --- | --- |
| `AppLayout`, `NavBar` | Page frame, navigation, account menu with logout, responsive down to phone width |
| `EmployeeTable`, `EmployeeSearchBar` | Sortable, paginated table (less important columns are hidden on narrow screens), and the department/position search boxes |
| `EmployeeForm`, `PicturePicker` | The add and edit form with field-by-field validation, and the picture chooser that checks type and size before anything is sent |
| `ConfirmDialog` | The "Delete this employee?" confirmation |
| `AuthCard`, `TextInput`, `PasswordField`, `PasswordRequirements` | Shared parts of the login and signup forms |
| `StateMessages`, `ErrorBoundary` | Loading, empty and error screens (retry button, access denied, not found), and a last-resort screen so a rendering bug never leaves a blank page |

### State and session management

- **Session** (`AuthContext` / `AuthProvider`): the token and the user, loaded from `localStorage` at start-up. It exposes `login`, `logout` and `isAuthenticated`, ends the session at the token's expiry and when another tab logs out, and registers the function the Axios `401` handler calls.
- **Server data** (TanStack Query): employee lists, search results and single employees are cached under the key `['employees', ...]`. After adding, editing or deleting, those queries are refreshed. A search is a different query key, so going back to an earlier search is instant. Previous rows stay on screen (slightly dimmed) while the next search loads. Failed requests are retried once, and only when retrying can help (network problems, `5xx`). `401`, `403`, `404`, `429` and validation errors are never retried, because asking again cannot change the answer and would use up the rate limit.
- **Messages** (`NotificationContext`): short "saved" and "deleted" toasts.
- **Forms** keep their own state and are validated on blur and on submit. The same rules run on the server, and when the server reports a problem with a field (for example `409`: this email is already used), the message is shown next to that input and the focus moves to it.

### How Axios is configured

`frontend/src/api/client.ts` creates the one instance every call goes through:

- `baseURL` is `<VITE_API_URL>/api/v1` and the timeout is 15 seconds. `VITE_API_URL` must be a full `http(s)` address, otherwise the app stops with a clear message at start-up.
- A **request interceptor** reads the token and adds `Authorization: Bearer <token>`.
- A **response interceptor** reacts to `401` from protected endpoints: it tells the auth context to clear the session and go to `/login`, with "session expired" or "please log in again" depending on the error code.
- File uploads are sent as `FormData`, and Axios chooses the correct `multipart/form-data` header and boundary itself.
- `frontend/src/utils/errors.ts` turns every failure (an API error body, a timeout, a lost connection) into one friendly message and a `kind` (`validation`, `conflict`, `forbidden`, `not-found`, `rate-limit`, `network`, ...). Screens never show raw error objects or stack traces.

### Messages shown for failures

| Situation | What the user sees |
| --- | --- |
| Wrong login (401) | "Incorrect username/email or password." on the login form |
| Username or email taken (409) | The message next to the field |
| Validation (400) | Each message next to its field, and the first invalid field gets the focus |
| Expired or invalid token (401) | Redirect to `/login` with "Your session has expired. Please log in again." |
| Someone else's employee (403) / unknown id (404) | An "Access denied" ("You don't have access to this employee.") or "Not found" screen with a way back to the list |
| Too many requests (429) | "Too many attempts. Please wait N minutes and try again." (from `retry_after_seconds`) |
| Server down or no network | A message with a "Try again" button, and the old data stays visible if there is any |
| Wrong file type or file over 2 MB | Checked in the browser before upload, and the server's `400` / `413` is shown too |

### Build and checks

```bash
cd frontend
npm run typecheck    # TypeScript
npm run lint         # ESLint
npm test             # Vitest, 297 tests
npm run build        # production build in dist/
```

## Logging and health check

### Where the logs are

The backend uses winston and writes to two files plus the console:

| Destination | Content |
| --- | --- |
| `backend/logs/app.log` | Everything at `LOG_LEVEL` (default `info`) and above |
| `backend/logs/error.log` | Errors only, plus uncaught exceptions and unhandled promise rejections |
| Console | Colored and readable in development, the same JSON as the files in production (so `docker compose logs` shows it) |

Each file line is one JSON object (`timestamp`, `level`, `message`, `event` and details), which is easy to read, search and parse. Files rotate at 5 MB and the last 5 are kept. In Docker the folder is `/app/logs`, a volume, so logs survive container restarts:

```bash
docker compose exec backend tail -n 20 /app/logs/app.log
docker compose logs -f backend
```

The log folder's contents are git-ignored (only a `.gitkeep` is committed). Real lines from a short scripted session against the API (a signup, a wrong password, a request for another user's employee, a rejected signup, and a blocked login). Only ids and field names appear, never values:

```json
{"event":"user_signup","level":"info","message":"New user registered","timestamp":"2026-11-30T13:21:43.870Z","userId":"6b0d7867c7ddde5c46f5faeb"}
{"event":"login_failed","level":"warn","message":"Login failed","reason":"wrong_password","timestamp":"2026-11-30T13:21:44.293Z","userId":"6b0d7867c7ddde5c46f5faeb"}
{"code":"FORBIDDEN","employeeId":"6b0d7868c7ddde5c46f5faed","event":"authorization_failure","level":"warn","message":"You do not have permission to access this employee.","method":"GET","path":"/api/v1/emp/employees/6b0d7868c7ddde5c46f5faed","timestamp":"2026-11-30T13:21:45.058Z","userId":"6b0d7868c7ddde5c46f5faee"}
{"code":"VALIDATION_ERROR","event":"validation_failure","fields":["password","password","password","password"],"level":"warn","message":"Validation failed. Please check the submitted values.","method":"POST","path":"/api/v1/user/signup","timestamp":"2026-11-30T13:21:44.087Z"}
{"code":"RATE_LIMITED","event":"rate_limited","level":"warn","message":"Too many failed login attempts. Please wait a few minutes and try again.","method":"POST","path":"/api/v1/user/login","timestamp":"2026-11-30T13:21:46.978Z"}
```

### What is logged

| `event` | When | Level |
| --- | --- | --- |
| `server_start`, `server_stop`, `db_connected` | The server starts, shuts down, connects to MongoDB | info |
| `http_request` | Every finished request: method, path (without the query string), status, duration in ms, IP, user id when logged in | info, `warn` for 4xx, `error` for 5xx |
| `user_signup`, `login_success` | A user registered or logged in (user id only) | info |
| `login_failed` | Wrong password or unknown account (only the reason and, if known, the user id) | warn |
| `authentication_failure` | Missing, invalid or expired token | warn |
| `authorization_failure` | Access to another user's employee (403), with the employee id | warn |
| `validation_failure` | A request was rejected, with the **names** of the invalid fields | warn |
| `employee_created`, `employee_updated`, `employee_deleted`, `employee_search` | Changes and searches, with ids and counts | info |
| `rate_limited` | A request was answered with 429 | warn |
| `server_error` | Anything unexpected (500), with the real error message and stack trace | error |

### What is never logged

- Passwords, password hashes, JWTs, the `Authorization` header and cookies
- Request bodies and query strings, so the values users typed (including search text) are not stored
- The MongoDB connection string, which may contain a password
- Salaries and other personal data of employees

As a safety net, the logger also replaces the value of any property whose name contains `password`, `secret`, `token`, `authorization`, `cookie` or `jwt` with `[REDACTED]`. The health check is logged at `debug` level, so Docker polling it every 15 seconds does not fill the log.

### Health check

`GET http://localhost:5001/health` needs no login:

```json
{ "status": "ok", "uptime_seconds": 421, "timestamp": "2026-11-30T15:04:05.000Z", "database": "connected" }
```

- `200` when the API is running and MongoDB is connected.
- `503` with `"status": "error"` and `"database": "disconnected"` when MongoDB cannot be reached. The API recovers by itself when MongoDB returns.

Docker Compose uses it as the backend's healthcheck, and the frontend container waits until the backend is healthy before it starts. `docker compose ps` shows `healthy` for each service.

## Testing

### API tests (Postman collection)

The collection is `backend/postman/COMP3123_Assignment2.postman_collection.json`. It covers the new search API and picture upload as well as signup, login, CRUD, the failure cases and the two-user ownership check. Each request has test scripts, and the folders are meant to run in order:

| Folder | What it checks |
| --- | --- |
| 0. Health check | `200` and the response shape |
| 1. Signup | Success (no password in the response), duplicate username and duplicate email (409), invalid email, invalid password, missing fields (400) |
| 2. Login | By username and by email, wrong password and unknown user give the same 401 message, missing credentials (400) |
| 3. Employees (User A) | Create, list, get, partial update, search by department, by position and by both (partial and case-insensitive), no match gives an empty array, search text is not treated as a regular expression, search without parameters (400) |
| 4. Validation and authentication failures | Missing fields, bad email, bad or negative salary, bad date, a client trying to choose the owner (all 400), no / invalid / tampered JWT (401), bad id (400), unknown id and unknown route (404), malformed JSON (400) |
| 5. Two-user ownership test | User B's list contains only B's employee. A cannot read, update or delete B's employee (403), B cannot touch A's (403), searching the other user's department finds nothing, and both users' data is unchanged afterwards |
| 6. Profile pictures | PNG, JPEG and WebP accepted, the file is served and its path is returned by get, list and search, replacing a picture removes the old file, updating text keeps the picture, text file and SVG with a script rejected (400), 2.5 MB file rejected (413), wrong form field name (400), another user cannot change the picture (403) |
| 7. Delete | `204`, deleting again gives 404, invalid or missing `eid` (400), the picture file is removed with the employee, the list is empty afterwards |
| 8. Rate limiting (run last) | Wrong logins until `429`, a correct login is refused while blocked, signup is limited too |

**Run it from a terminal** with Newman (`npm install -g newman`, or `brew install newman`). Start the backend first, then:

```bash
cd backend/postman
newman run COMP3123_Assignment2.postman_collection.json --working-dir .
```

`--working-dir .` lets Newman find the picture files in `backend/postman/fixtures/`. Change the `baseUrl` collection variable (default `http://localhost:5001`) to test another address.

**Or in the Postman app:** import the collection, set the working directory to `backend/postman` in the app's settings so the file uploads resolve, and use the Collection Runner.

**Important:** the rate limits are counted in memory, and folder 8 uses up this computer's login and signup allowance on purpose. Restart the backend before every run (`docker compose restart backend`, or restart `npm run dev`), or wait 15 minutes.

Result of the last run against the Docker stack: **85 requests, 86 assertions, 0 failures.**

The collection deletes the employees it creates, but it leaves five test users whose names start with `pm_` in the database (there is no delete-account endpoint). To remove them from the Docker database:

```bash
docker compose exec mongo sh -c 'mongosh --quiet -u "$MONGO_APP_USER" -p "$MONGO_APP_PASSWORD" \
  --authenticationDatabase "$MONGO_DB" "$MONGO_DB" --eval "db.users.deleteMany({ username: /^pm_/ })"'
```

### Frontend tests

```bash
cd frontend
npm test            # 32 test files, 297 tests
```

Vitest and React Testing Library check the validation rules (including the 72-byte password limit), the mapping of every API error to a message, session handling (storage, expiry, corrupt data), the route guards, the forms, the picture picker, the table and sorting, the search bar, the delete dialog and each page's loading, empty, error and success states. `npm run typecheck` and `npm run lint` pass with no warnings.

### Manual UI test scenarios

These are the checks the assignment asks to see through the UI. Start the stack, load the demo data (see [Installation](#installation-and-running)) and open <http://localhost:3000>.

| Scenario | How to try it |
| --- | --- |
| **Two-user isolation** | Log in as `Test1`: the list shows Test1's six employees only, and searching "Engineering" shows only theirs. Copy the address of one of their employees (`/employees/<id>`). Log out, log in as `Test2`: Test2 sees their own five. Paste Test1's address (and the same with `/edit`): the page says "Access denied". Delete is not possible either. Repeat in the other direction. |
| **Protected routes** | While logged out, open `/employees` or `/employees/add`: you are sent to `/login`. After logging out, the browser's back button does not show employee data. |
| **Expired or invalid token** | Set `JWT_EXPIRES_IN=1m` in `.env` and run `docker compose up -d backend` (or, in the browser's developer tools, change the `token` value in Local Storage and click anything). You are sent to the login page with "Your session has expired" or "no longer valid". |
| **Rate limit (429)** | Enter a wrong password on the login form 11 times. The form then shows "Too many attempts. Please wait ... and try again." Restart the backend to reset. |
| **Picture upload** | Add an employee with `backend/postman/fixtures/profile.png`: it shows in the list and on the details page. Try `invalid.txt` (wrong type) and `oversized.png` (2.5 MB, too large): both are refused with a clear message. |
| **Validation and conflicts** | Submit the signup form empty, with a weak password, with an existing username: each problem is shown next to its field. |
| **Search** | On `/employees` type part of a department or position (`eng`, `manager`). The list is filtered by the backend, and "Show all employees" resets it. |
| **Network failure** | Run `docker compose stop backend` and reload the list: the page shows an error message with a "Try again" button instead of crashing. |

## Known limitations

- **The token is kept in `localStorage`** (see the trade-off in [Authentication and authorization](#authentication-and-authorization)). There are no refresh tokens, and logging out only removes the token in the browser: the server does not keep a deny-list, so a copied token stays valid until it expires (1 hour by default).
- **Rate limits are in memory and per IP address.** They reset when the backend restarts and are not shared between several instances. Behind a reverse proxy the backend would need Express's `trust proxy` setting to see real client addresses. With Docker Desktop on macOS or Windows, requests may all arrive from the same gateway address, so every user then shares one allowance.
- **A saved profile picture can be replaced but not removed.** The "Remove" button only discards a picture you have just chosen. Deleting the employee deletes the file.
- **Pictures are public files.** `/uploads/<random-name>` needs no login, because an `<img>` tag cannot send an `Authorization` header. The names are random UUIDs and cannot be guessed or listed. Pictures are stored as uploaded (checked, but not resized or re-encoded) on the local disk or Docker volume, so the backend is meant to run as a single instance.
- **No HTTPS in the Docker setup.** Everything runs on `http://localhost`. A real deployment needs a reverse proxy with TLS in front.
- **Not deployed to the cloud.** The Docker Compose option was chosen, so there are no live URLs.
- **The list is not paginated by the server.** `GET /employees` returns all of a user's employees, and the table sorts and pages them in the browser. That is fine for hundreds of employees, but would need server-side paging for many more. Search is done by the backend.
- **No automated tests for the backend and no automated browser tests.** The API is covered by the Postman collection, and the interface by the Vitest component tests plus the manual scenarios above.
- **Account features are minimal.** There is no email verification, password reset, profile editing, account deletion or admin role. Each user manages only their own employees.
- **`VITE_API_URL` is fixed when the frontend is built.** Changing the API address in Docker means rebuilding the frontend image.
