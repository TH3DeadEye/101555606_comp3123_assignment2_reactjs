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
