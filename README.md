# Secure Connect & Communication Platform

Node.js backend: signup/login (bcrypt), JWT auth, protected routes, RBAC,
Notes CRUD API, Socket.IO real-time chat, EventEmitter-driven events, dotenv config.

## Setup
```bash
npm install
cp .env.example .env      # then set a long random JWT_SECRET
npm start
```
Open http://localhost:3000 for the chat UI.

## Project structure
```
src/
  server.js            Express + HTTP server bootstrap
  config.js            dotenv loading and validation
  store.js             in-memory users/notes
  events.js            EventEmitter + listeners
  socket.js            Socket.IO (JWT-authenticated)
  middleware/auth.js   authenticate + authorize(role)
  routes/auth.js       signup, login, profile
  routes/notes.js      Notes CRUD (owner-only)
  routes/admin.js      admin-only endpoints
public/index.html      minimal chat client
```

## Expected output

### Server start
```
Server running on http://localhost:3000
Socket.IO ready for real-time chat
```

### Signup
```
POST /api/auth/signup   {"username":"alice","password":"Passw0rd!23"}
201 {"message":"User registered successfully","user":{"id":1,"username":"alice","role":"user"}}

Duplicate username  -> 409 {"error":"Username already taken"}
Short password      -> 400 {"error":"Password must be at least 8 characters"}
```
Console: `[EVENT 2026-12-02T07:10:01.120Z] user:registered -> alice (user)`

### Login
```
POST /api/auth/login   {"username":"alice","password":"Passw0rd!23"}
200 {"message":"Login successful","token":"eyJhbGciOiJIUzI1NiIs...","expiresIn":"1h"}

Wrong password      -> 401 {"error":"Invalid credentials"}
6th failed attempt  -> 429 {"error":"Too many failed attempts. Try again later."}
```

### Protected route
```
GET /api/auth/profile   (Authorization: Bearer <token>)
200 {"id":1,"username":"alice","role":"user","createdAt":"2026-12-02T07:10:01.118Z"}

No token            -> 401 {"error":"Missing or malformed Authorization header"}
Tampered token      -> 401 {"error":"Invalid token"}
Expired token       -> 401 {"error":"Token expired"}
```

### RBAC
```
GET /api/admin/users   (as alice, role=user)  -> 403 {"error":"Forbidden: insufficient permissions"}
GET /api/admin/users   (as "admin" account)   -> 200 [{"id":1,"username":"alice","role":"user",...}, ...]
```

### Notes API
```
POST   /api/notes      {"title":"Todo","content":"Finish lab"}
201 {"id":1,"ownerId":1,"title":"Todo","content":"Finish lab","createdAt":"...","updatedAt":"..."}

GET    /api/notes      -> 200 [ {note 1} ]
GET    /api/notes/1    -> 200 {note 1}
PUT    /api/notes/1    {"content":"Finish lab + README"} -> 200 {updated note}
DELETE /api/notes/1    -> 200 {"message":"Note deleted"}

Another user's note id -> 404 {"error":"Note not found"}
```
Console:
```
[EVENT ...] note:created -> #1 by user 1
[EVENT ...] note:updated -> #1
[EVENT ...] note:deleted -> #1
```

### Real-time chat (Socket.IO)
Client connects with `io({ auth: { token } })`. Without a valid token:
`connect_error: Authentication required` / `Invalid or expired token`.

Server console:
```
[EVENT ...] chat:joined -> alice
[EVENT ...] chat:joined -> bob
[EVENT ...] chat:message -> alice: Hello Bob!
[EVENT ...] chat:left -> bob
```
Alice's chat window:
```
Online: alice, bob
bob joined the chat
[7:12:40 AM] alice: Hello Bob!
[7:12:52 AM] bob: Hi Alice!
bob left the chat
```

## Quick curl test
```bash
curl -X POST localhost:3000/api/auth/signup -H "Content-Type: application/json" \
  -d '{"username":"alice","password":"Passw0rd!23"}'
TOKEN=$(curl -s -X POST localhost:3000/api/auth/login -H "Content-Type: application/json" \
  -d '{"username":"alice","password":"Passw0rd!23"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')
curl localhost:3000/api/auth/profile -H "Authorization: Bearer $TOKEN"
```

## Security notes
- Passwords hashed with bcrypt (configurable salt rounds); never stored or returned in plaintext
- JWT secret and settings come from `.env` (never commit it)
- Login errors are generic, with a dummy hash compare to reduce user-enumeration timing leaks, plus a basic lockout
- Notes are owner-scoped; non-owners get 404, not 403
- Socket connections are rejected unless the handshake carries a valid JWT
- Production: use a real DB, HTTPS, helmet, and a proper rate limiter
