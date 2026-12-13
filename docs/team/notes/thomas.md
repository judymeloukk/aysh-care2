# Thomas Fikry: Backend API and security

Notes on Thomas's part, prepared for the web defense (14 December 2026).

## My part

I built the Express REST API under `/api/v1` and its error handling, and I own its security: log-in and sessions
with refresh-token rotation, the role checks on every route, CORS, the Origin check, rate limits and input
validation. I also built the user administration for the admin.

## How it works

1. The middleware order in `server/app.ts` and why rate limiting comes before authentication.

   _Your explanation:_ Every API request goes through, in order:
   - `helmet`, which adds security headers;
   - `cors`, which allows only our own origin, with cookies;
   - the JSON and form body parsers, limited to 100 kB;
   - `cookieParser`;
   - `apiLimiter`, at most 300 requests per minute from each address;
   - `originCheck`;
   - `authenticate`, which reads the `ac_at` cookie, verifies the JWT and sets `req.user`.

   After that come the routers (`/auth`, catalogue, customer, `/staff`, `/admin`), the 404 handler and the
   `errorHandler`.

   The rate limit runs before authentication because it is the cheapest check. A flood of requests or a password
   guessing attack is refused before we spend any work on verifying tokens or reading the database. The log-in,
   register, verify and password-reset routes also have a stricter `authLimiter`: 20 attempts per 15 minutes.

2. Log-in, the 15-minute access token and refresh-token rotation with reuse detection (`server/services/session.service.ts`).

   _Your explanation:_ On log-in, `AccountService` checks the password. After 5 failed attempts the account is locked
   for 15 minutes and the owner gets an e-mail. When the password is right, `SessionService` issues two cookies, both
   httpOnly so JavaScript cannot read them:
   - `ac_at` is a JWT access token that lasts 15 minutes and holds the user id, role and name;
   - `ac_rt` is a random refresh token. The database stores only its SHA-256 hash, with a `familyId`, for at most
     7 days.

   When the access token expires, the client calls `/auth/refresh`. The old refresh token is marked revoked and
   linked to the new one, so each refresh token works only once. If an already-used token comes back, someone copied
   it, so we revoke the whole family and both the attacker and the user have to log in again. A family that is idle
   for 30 minutes is dead, and log-out revokes the family at once.

3. How roles are enforced on the server (`requireRole` in `server/http/middleware.ts`) and how CORS, the Origin check and rate limits protect the API.

   _Your explanation:_ `requireRole(...roles)` is a middleware on the routes. With no logged-in user it answers 401.
   With a role that is not in the list it answers 403. We use it as `requireCustomer`, `requireStaff` (pharmacist or
   admin) and `requireAdmin`, so the server checks the role on every request whatever the pages show.

   - **CORS** lets the browser send our cookies only from the allowed origin.
   - **The Origin check** protects against CSRF: every request that changes something (anything except GET, HEAD and
     OPTIONS) must come with an `Origin` or `Referer` from our own site, otherwise it gets 403.
   - **The rate limits** slow down brute force and e-mail flooding.

## What I checked on the live site

Tick each line you checked yourself (`- [x]`) and add a note if something looked wrong.

- [ ] As a guest, `/admin` sends me to the log-in page.
- [ ] Logged in as the customer, `/api/v1/admin/users` answers 403.
- [ ] In DevTools, the cookies `ac_at` and `ac_rt` are HttpOnly.
- [ ] The response headers of `/api/v1/products` include `ratelimit-policy`.

## A question I expect, and my answer

_Question:_ What happens if someone steals a user's refresh token?

_Answer:_ The token works only once. Either the thief or the user refreshes first, and when the other one sends the
same token, the server sees a token that was already rotated. It revokes the whole family, so both sessions end and
the real user logs in again with the password. The token is also in an httpOnly cookie, so a script on the page
cannot read it, and the database keeps only its hash.
