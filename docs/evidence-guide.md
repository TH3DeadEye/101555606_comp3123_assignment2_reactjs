# Evidence guide

Where to find (or how to produce) each item of the submission checklist. Everything runs with `docker compose up --build` and the demo data from the README (`docker compose exec backend node dist/scripts/seed.js --force`).

**Test credentials** (non-sensitive, created by the seed script):

| User | Username | Email | Password |
| --- | --- | --- | --- |
| User A | `alice` | alice@example.com | `Demo@12345` |
| User B | `bob` | bob@example.com | `Demo@12345` |

Do not include `.env` files, tokens or the mongo-express password in screenshots.

| Checklist item | How to show it |
| --- | --- |
| **MongoDB: users and employees collections** | Open <http://localhost:8081> (mongo-express, login from `MONGO_EXPRESS_USER` / `MONGO_EXPRESS_PASSWORD` in the local `.env`), open the `comp3123_assignment2` database, then the `users` and `employees` collections. |
| **Hashed passwords** | In the `users` collection the `password` field of every user starts with `$2b$12$` (bcrypt, cost 12). No plain text is stored. |
| **Ownership relationship** | In `employees`, each document has a `user` field. Its value is the `_id` of the owning document in `users`. Show one employee of Alice next to Alice's user document. |
| **`profile_picture` field** | In `employees`, documents with a picture have `profile_picture` set to `/uploads/<uuid>.png` (others have `null`). |
| **Signup and login, with validation errors** | `/signup`: submit it empty, then with a weak password (the checklist shows what is missing), then with the username `alice` (409, message under the field). `/login`: a wrong password, then a successful login. |
| **Employee list, add, view, update, delete** | `/employees` (list), `Add employee`, click a row (details), `Edit`, and `Delete` with its confirmation dialog. |
| **Search** | On `/employees` type `eng` in Department, then `manager` in Position, then a term with no match. |
| **Picture upload: success and rejected file** | Add an employee with `backend/postman/fixtures/profile.png` (success). Then choose `invalid.txt` (wrong type) and `oversized.png` (2.5 MB, too large). Both show a message before anything is sent. |
| **Protected route and logout redirect** | Log out with the account menu, then open <http://localhost:3000/employees>: you land on `/login`. |
| **Rate limiting (429)** | Enter a wrong password on `/login` 11 times in a row. The form shows "Too many attempts. Please wait ... and try again." Do this last and run `docker compose restart backend` afterwards. |
| **Expired or invalid token** | In the browser's developer tools, change the `token` value in Local Storage and click any link: you are sent to `/login` with a message. |
| **Health check** | <http://localhost:5001/health> returns `{"status":"ok", ... "database":"connected"}`. `docker compose ps` shows every service healthy. |
| **Local logging** | `docker compose exec backend tail -n 20 /app/logs/app.log`, or the committed sample [`docs/sample-logs/app.sample.log`](sample-logs/app.sample.log). |
| **Two-user authorization test through the UI** | 1. Log in as `alice`: only her six employees, and a search shows only hers. 2. Open an employee and copy the address (`/employees/<id>`). 3. Log out, log in as `bob`: only his five employees. 4. Paste Alice's address (and the same with `/edit`): "Access denied". 5. Repeat the other way round. |
| **Postman collection** | `backend/postman/COMP3123_Assignment2.postman_collection.json`. Run it with Newman or the Collection Runner and screenshot the result (README, Testing). |
| **Sample test credentials** | The table above. |
