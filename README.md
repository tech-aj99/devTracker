# DevTrack

DevTrack is a project and task tracker with a React/Vite frontend, an Express API, and MongoDB persistence.

## Features

- Account registration, login, and role-based JWT-protected API access (`admin` and `user`).
- Separate **Admin** (`/admin/*`) and **Team Member** (`/user/*`) workspaces with React Router DOM and role-based route guards.
- **Admin management:** create/edit/delete projects, add/remove project members, assign tasks with priorities and deadlines, view all projects/tasks, and monitor project progress analytics.
- **Team member workflow:** view assigned projects and tasks, search/filter assigned tasks, view personal task statistics, and update task status (`To Do`, `In Progress`, `Completed`).
- Request validation, rate limiting, API error responses, and a database-aware health endpoint.
- Real-time updates via **Socket.IO** (role- and user-scoped rooms with JWT handshake auth) and live UI toast notifications via **React-Toastify**.

## Technologies Used

### Backend
- **Runtime & Framework:** Node.js, Express (`^5.3.0`), Socket.IO (`^4.8.1`)
- **Database & ODM:** MongoDB, Mongoose (`^9.13.6`)
- **Authentication & Security:** JSON Web Tokens (`jsonwebtoken ^9.0.3`), `bcryptjs` (`^3.0.3`), `cors` (`^2.8.6`), `express-rate-limit` (`^8.7.6`)
- **Validation & Config:** Zod (`^4.6.7`), `dotenv` (`^18.0.10`)
- **Testing & Dev Tooling:** Node.js built-in test runner (`node --test`), `nodemon` (`^3.1.14`)

### Frontend
- **UI Library & Routing:** React (`^19.3.1`), React DOM (`^19.3.1`), React Router DOM (`^7.5.0`)
- **Real-Time & Notifications:** `socket.io-client` (`^4.8.1`), `react-toastify` (`^11.0.5`)
- **Build & Linting:** Vite (`^8.4.3`), `@vitejs/plugin-react` (`^6.3.1`), `oxlint` (`^1.97.0`)

## Application Architecture

DevTrack is split into an Express REST API (`backend`) and a React SPA (`frontend/dev-Tracker`):

```text
devTracker/
├── backend/
│   ├── index.js                  # Connects to MongoDB, then starts Express server
│   ├── src/
│   │   ├── app.js                # CORS, JSON parser, rate limiter, /api/health, routes, errorHandler
│   │   ├── config/
│   │   │   ├── env.js            # Zod-validated environment configuration
│   │   │   ├── db.js             # Mongoose connection (with SRV DNS fallback for Atlas)
│   │   │   └── socket.js         # Socket.IO server with JWT auth & role/user room emitters
│   │   ├── models/               # Mongoose schemas: User, Project, Task
│   │   ├── routes/               # Express routers: auth, projects, tasks, users
│   │   ├── controllers/          # Business logic & Zod request schemas
│   │   ├── middleware/           # JWT + RBAC protection (auth.js), Zod validation (validate.js), errorHandler.js
│   │   └── utils/                # asyncHandler, generateToken, escapeRegex, projectMembership
│   └── test/
│       ├── quality.test.js       # Unit tests for validation, regex escaping, and membership/assignment checks
│       ├── rbac.test.js          # HTTP/middleware RBAC tests for Admin vs User permissions
│       └── socket.test.js        # Socket.IO JWT auth and room emission tests
└── frontend/
    └── dev-Tracker/
        ├── vite.config.js        # Dev server + /api and /socket.io proxy to http://localhost:5001
        └── src/
            ├── App.jsx           # React Router routes, Socket.IO toast listeners, ToastContainer
            ├── services/
            │   ├── api.js        # Fetch wrapper attaching Bearer JWT and normalizing API errors
            │   └── socket.js     # Authenticated Socket.IO client manager
            ├── store/authStore.js# Auth state + localStorage persistence + session refresh
            ├── hooks/
            │   ├── useAuth.js    # useSyncExternalStore hook subscribed to authStore
            │   └── useRealtime.js# Hook for subscribing pages to real-time Socket.IO events
            ├── lib/              # Route helpers (routes.js) and form validators (validators.js)
            ├── components/       # AdminLayout, UserLayout, AppShell, ProtectedRoute, cards
            └── pages/
                ├── Login.jsx, Register.jsx, NotFound.jsx
                ├── admin/        # AdminDashboard, AdminProjects, AdminProjectDetail, AdminTasks
                └── user/         # UserDashboard, UserProjects, UserProjectDetail, UserTasks
```

### Request & Auth Flow
1. **Authentication:** `POST /api/auth/register` or `/api/auth/login` validates input with Zod, hashes/verifies passwords with `bcryptjs`, and returns a signed JWT (`JWT_SECRET`). The frontend stores the token and user in `localStorage` via `authStore` and redirects Admins to `/admin/dashboard` and Users to `/user/dashboard`.
2. **Protected Requests & Role Guards:** `ProtectedRoute` blocks unauthenticated users and prevents cross-role URL navigation. `api()` in `src/services/api.js` attaches `Authorization: Bearer <token>` and handles HTTP `401` by clearing stored credentials.
3. **API Pipeline:** Requests pass through `cors`, `express.json()`, `rateLimit`, `protect` (verifies JWT and active user status from MongoDB), `requireRole('admin')` on admin-only endpoints, `validate(schema)` (Zod validation on `body`/`query`/`params`), controller logic wrapped in `asyncHandler`, and `errorHandler`.

## Requirements

- Node.js `^20.19.0` or `>=22.12.0` (Vite 8 requirement).
- npm.
- A running MongoDB instance or a MongoDB connection URI.

## Local setup

1. Configure the backend:

   ```powershell
   cd backend
   npm install
   if (-not (Test-Path .env)) { Copy-Item .env.example .env }
   ```

   Edit `backend/.env`: set `MONGO_URI` to your MongoDB connection and replace `JWT_SECRET` with a strong, private value. The example uses port `5001`, which matches the frontend's Vite development proxy. Keep `.env` local; it is ignored by Git.

2. Start MongoDB, then run the backend from the `backend` directory:

   ```powershell
   npm run dev
   ```

   The API listens on `http://localhost:5001` with the example configuration. `GET /api/health` reports the API and MongoDB readiness; it returns HTTP 503 when the database is disconnected.

3. In a second terminal, install and start the frontend:

   ```powershell
   cd frontend/dev-Tracker
   npm install
   npm run dev
   ```

   Open the local URL printed by Vite. In development, `/api` requests are proxied to `http://localhost:5001`. For a deployed frontend, set `VITE_API_URL` to the API origin in the frontend build environment, or route `/api` to the backend on the same origin.

## Checks

Run backend tests from `backend`:

```powershell
npm test
```

Run the frontend lint and production build from `frontend/dev-Tracker`:

```powershell
npm run lint
npm run build
```

## API

All API routes are under `/api`. Except for registration, login, and health, requests require:

```http
Authorization: Bearer <JWT>
```

JSON request bodies should use `Content-Type: application/json`. Validation errors return HTTP 400 with a `message` and field-level `errors`. Other errors return a JSON `message`.

### Health and authentication

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | API/MongoDB readiness |
| POST | `/api/auth/register` | Register with `{ "name", "email", "password", "role?" }`; returns token and user |
| POST | `/api/auth/login` | Sign in with `{ "email", "password" }`; returns token and user |
| GET | `/api/auth/me` | Return the authenticated user |

### Projects

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/projects?search=<text>&status=<active\|archived\|completed>` | List all projects (Admin) or assigned projects (User) |
| POST | `/api/projects` | Create project (**Admin only**) |
| GET | `/api/projects/:id` | Get a project (Admin or assigned User) |
| PUT | `/api/projects/:id` | Update name, description, or status (**Admin only**) |
| DELETE | `/api/projects/:id` | Delete a project and its tasks (**Admin only**) |
| POST | `/api/projects/:id/members` | Add `{ "userId" }` (**Admin only**) |
| DELETE | `/api/projects/:id/members` | Remove `{ "userId" }`; unassigns their tasks (**Admin only**) |

### Tasks and dashboard

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/tasks?project=&status=&assignee=&priority=&search=` | List all tasks (Admin) or assigned tasks (User) |
| POST | `/api/tasks` | Create and assign task (**Admin only**) |
| GET | `/api/tasks/:id` | Get a task (Admin or assigned User) |
| PUT | `/api/tasks/:id` | Update full task (**Admin only**) or status only (assigned User) |
| PATCH | `/api/tasks/:id/status` | Update task status (Admin or assigned User) |
| DELETE | `/api/tasks/:id` | Delete a task (**Admin only**) |
| GET | `/api/tasks/stats/dashboard` | Get organization analytics (Admin) or personal task stats (User) |
| GET | `/api/users` | List active users (**Admin only**) |

Task assignees must be active members of the task's project. Task operations require access to that project. Search treats input as literal text and is limited to 100 characters. Status and priority values are validated against the supported project/task values.

## Known Limitations

- **Frontend test coverage:** Automated unit and RBAC integration tests cover backend validation, regex escaping, and role-based API permissions (`backend/test/quality.test.js`, `backend/test/rbac.test.js`); there are no automated frontend component/E2E tests yet.
- **No pagination on list endpoints:** `GET /api/projects`, `GET /api/tasks`, and `GET /api/users` return all matching records in a single response, which assumes small-to-medium datasets.
- **In-memory rate limiting:** `express-rate-limit` uses the default in-memory store, which resets on server restarts and does not share counters across multiple server instances.
- **Auth lifecycle:** Passwords and JWTs are supported without email verification, password reset flows, or server-side token revocation (`localStorage` is used on the client).
- **Direct Admin registration:** Self-registration supports selecting `user` or `admin` to simplify local evaluation; production deployments should restrict admin creation via invite codes or manual promotion.

## Screenshots & Demonstration

### Short Demonstration Video
[Watch Short Demonstration](docs/screenshots/short-demonstration.mp4)

### Admin Dashboard
![Admin Dashboard](docs/screenshots/admin-dashboard.png)

### Project Members & Task Management (Admin)
![Project Members and Tasks](docs/screenshots/admin-project.png)

### Assign & Manage Tasks (Admin)
![Admin Assign Tasks](docs/screenshots/admin-assign-tasks.png)

### Team Member Dashboard
![Team Member Dashboard](docs/screenshots/user-dashboard.png)

### Assigned Projects (Team Member)
![User Assigned Projects](docs/screenshots/user-assigned-projects.png)

### My Tasks & Status Updates (Team Member)
![User Tasks](docs/screenshots/user-tasks.png)

### Responsive Mobile View
![Mobile View](docs/screenshots/mobile-view.png)

## AI Development Experience (Code0)

During development and verification, I used the **Code0 VS Code Extension** (`frigga.code0`) to audit role-based permissions, trace MongoDB `ObjectId` task assignment and dashboard scoping, and review Socket.IO real-time room security:

1. **Task 1 — Auditing Project RBAC Middleware & Controllers**
   - **How Code0 helped:** Code0 inspected `backend/src/routes/projectRoutes.js` and `backend/src/controllers/projectController.js`, confirming that `router.use(protect)` enforces a valid active JWT across all project routes and that create, update, delete, add-member, and remove-member routes enforce `requireRole('admin')` at both the router and controller (`requireAdminAccess`) layers.
   - **What I independently verified:** Checked `projectRoutes.js` and `auth.js`, ran the backend RBAC test suite (`backend/test/rbac.test.js`), and tested direct API calls and route URLs in the browser to confirm regular users receive HTTP `403` and are redirected away from `/admin/*`.
   - **Outcome:** Confirmed strict backend and frontend separation between Admin management endpoints and Team Member read-only project access.

2. **Task 2 — Tracing Task Assignment (`ObjectId`) & Member Dashboard Visibility**
   - **How Code0 helped:** Code0 traced the task creation, update, and retrieval pipeline in `backend/src/controllers/taskController.js`, verifying how `teamMember` / `assignee` 24-character hex IDs are validated through `validateAssignee()` for active project participation, stored as `ObjectId` references on `Task.assignee`, and scoped in `listTasks()` and `getDashboardStats()` to `{ project: { $in: accessibleIds }, assignee: req.user._id }` for regular users.
   - **What I independently verified:** Tested assigning tasks from the Admin workspace to a Team Member, refreshed MongoDB/API responses, and logged in as the Team Member to confirm assigned tasks and status counts (`todoTasks`, `inProgressTasks`, `completedTasks`, `overdueTasks`) appeared accurately.
   - **Outcome:** Validated end-to-end persistence and member-scoped task visibility across MongoDB, Express APIs, and the React dashboards.

3. **Task 3 — Verifying Socket.IO JWT Handshake & Room-Scoped Real-Time Events**
   - **How Code0 helped:** Code0 reviewed `backend/src/config/socket.js`, `frontend/dev-Tracker/src/services/socket.js`, and `frontend/dev-Tracker/src/App.jsx`, confirming that Socket.IO extracts the JWT from `auth.token` or the `Authorization` header, reloads the active user from MongoDB, rejects missing/invalid/inactive users, joins authenticated sockets to `user:<userId>` and `role:<role>` rooms, and delivers targeted notifications via `emitToAdmins()`, `emitToUser()`, and `emitToUsers()` while suppressing self-triggered toasts on the client.
   - **What I independently verified:** Reviewed `backend/test/socket.test.js` (covering missing-token rejection, active-user acceptance, and targeted room emission) and tested live two-browser sessions between Admin and Team Member accounts with `react-toastify` notifications.
   - **Outcome:** Confirmed that real-time updates and toast notifications are strictly scoped by role and user ID without leaking cross-user events.
