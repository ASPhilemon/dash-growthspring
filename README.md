# GrowthSpring dashboards

One Node.js service serves the member dashboard at `/` and the admin dashboard at `/admin`. Members sign in at `/login` with their email and password. The browser uses the dashboard's own origin. Node forwards requests to the GrowthSpring API and keeps the API token on the server.

The pages use plain HTML, CSS and JavaScript. There is no frontend build step or third-party runtime dependency.

## Run locally

Use Node.js 24.2 or later in the 24.x line. Start the GrowthSpring API with a test database, then run these commands from the folder containing `package.json`.

```sh
npm ci
npm test
npm run dev
```

Open [the local dashboard](http://127.0.0.1:5173). The default API address is `http://127.0.0.1:3000`. To change it, copy `.env.example` to `.env` and edit `API_BASE_URL`. Keep `.env` out of Git.

The automated tests start an isolated API. The interactive dashboard reads and writes through the configured API, including when running locally.

## Deploy a Node.js web service

Set the repository root to this folder and select the intended branch. Use a separate hostname for staging. Set these values in the hosting service.

| Setting | Example | Purpose |
| --- | --- | --- |
| `APP_ORIGIN` | `https://dashboard.example.com` | Required public HTTPS origin, with no path |
| `API_BASE_URL` | `https://api.example.com` | Required GrowthSpring API root, before `/auth` and `/users` |
| `PORT` | `8080` | Optional listening port. Keep the host's assigned port if present. |

Use `npm ci` for installation and `npm start` to run the service. Serve the site at the root of the hostname. Terminate HTTPS at the host or reverse proxy and preserve the browser's `Host` and `Origin` headers. The health check is `GET /healthz`. It checks the dashboard process only.

Run **one process in one replica**. Sessions expire after one hour and a restart signs everyone out. The browser receives a secure, HTTP-only session cookie. The server checks the user's active admin status with the API for every admin request.

## Deploy with Docker

A managed container host can build the root `Dockerfile` directly. Set the same environment variables at runtime. To run behind an HTTPS reverse proxy on the host machine, replace the example addresses and run the following commands.

```sh
docker build -t dash-growthspring .
docker run --rm -p 127.0.0.1:8080:8080 -e APP_ORIGIN=https://dashboard.example.com -e API_BASE_URL=https://api.example.com dash-growthspring
```

Point the reverse proxy at `127.0.0.1:8080`. If the API runs as a service named `api` on the same trusted private Docker network, its address can be `http://api:3000`. Inside the dashboard container, `localhost` refers to the dashboard container itself. Use HTTPS for external APIs.

## API compatibility

Deploy the matching user, loan and profits services separately. The user service needs the updated `services/user-service/dashboard.js` **and** the controller and routes that expose the planners. The dashboard uses these API endpoints.

| Feature | Required API routes |
| --- | --- |
| Authentication and roles | `POST /auth/signin-password`, `POST /auth/signout`, `GET /users/me` |
| Member balances and planners | `GET /users/me/dashboard`, `GET /users/me/dashboard/plan` |
| Admin records | `GET /users/me/admin-dashboard`, `GET /loans` |
| Deposits and Club Fund | `POST /deposits`, `PUT /deposits/:id`, `POST /fund-transactions` |
| Loans and reports | Quotes, requests, approvals, cancellation, payments and reports under `/loans` |
| Payment corrections | `PATCH /loans/:id/payments/:paymentId` for eligible flat-rate loans |
| Profits | `POST /api/profits/preview`, `POST /api/profits/apply`, `GET /api/profits/distributions/:date` |

See `api.js` for the full route list and `server.js` for hosting and session handling. The files under `public/` contain the pages, styles, interactions and spreadsheet export.

## Release checks

1. Run `npm test`. Check `/healthz` on the staging host and sign in as a member. Confirm that opening `/admin` returns to the member dashboard.
2. Change the deposit, loan amount and duration. Check that both planners refresh. The Temporary dashboard stays disabled.
3. Sign in as an admin. Open Admin, return to Member Dashboard and check sign-out on a phone and a desktop.
4. Reconcile a month of deposits and a sample of legacy and flat-rate loans against the API. Pending payments include principal and cash interest after applicable points. The borrowing pool uses all permanent savings and the member's full limit.
5. Verify corrections, reports and profit preview with test records. Loan terms are read-only. Confirm a distribution only in an isolated test database during release checks.
