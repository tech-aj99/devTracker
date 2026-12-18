# Code0 usage and verification record

This file records the user-provided Code0 prompt, the review recommendations approved for implementation, the resulting decisions, and the verification status. It does not invent additional prompts or claim unrun checks succeeded.

## Actual Code0 prompt

> Perform a complete quality review of my DevTrack application.
>
> Verify:
> 1. Backend server and MongoDB connection.
> 2. Registration and login.
> 3. JWT authentication and authorization.
> 4. Project CRUD.
> 5. Task CRUD and assignment.
> 6. Dashboard statistics.
> 7. Frontend-backend communication.
> 8. Search and filtering.
> 9. Error handling and validation.
> 10. Frontend build and lint.
>
> Run available tests and commands. Identify issues before proposing fixes.
>
> After approved fixes, update:
> - README.md with setup instructions, features and API documentation.
> - CODE0_USAGE.md with actual Code0 prompts, suggestions, implementation decisions and verified testing results.
>
> Do not claim tests passed unless they were actually executed successfully. Do not expose environment secrets.

Approval received: **“Approve all proposed fixes”**.

## Review suggestions and implementation decisions

- Enforce project membership for task assignees and require an active account; validate active project members on project creation and addition, and unassign tasks when a member is removed.
- Treat user-entered search as literal text, bound search length, and validate due dates before parsing.
- Clear both persisted and in-memory authentication state after authorization failure. Preserve the session on transient refresh errors and show the refresh error rather than logging the user out.
- Add project editing to the frontend, hide project-management controls from users without permission, and remove the inactive task-edit control from the project detail view.
- Add task priority filtering and limit assignment choices to the selected project's team.
- Make `/api/health` report MongoDB readiness and use the Vite `/api` proxy by default during frontend development.
- Add focused backend tests for literal search escaping, project membership checks, date validation, and search length.

## Verification results

**Executed successfully:** VS Code diagnostics returned no findings.

**Not run / not verified:** backend tests, backend startup, MongoDB connection, registration/login, JWT request flows, project/task CRUD, dashboard API behavior, frontend integration, frontend lint, and frontend production build. The shell could not start because neither `pwsh.exe` nor `powershell.exe` is installed in this environment. No claim is made that the new tests or build checks pass.

The backend previously had no tests and its `test` script was a placeholder that exits with failure. A `node --test` script and focused tests were added, but could not be executed here. The existing `backend/.env` was not opened or copied into this record.
