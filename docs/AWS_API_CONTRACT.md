# AWS Backend Integration & API Contract — BLANKET RUN

The React frontend (`frontend/src/services/apiClient.ts`) uses one unified service layer (`apiService`) controlled by `VITE_API_MODE`:
- `VITE_API_MODE=api`: sends all reads and writes to `VITE_API_BASE_URL` (Amazon API Gateway + Lambda, or Spring Boot REST API on ECS Fargate).
- `VITE_API_MODE=local`: empty-initial browser persistence (zero dummy data) for offline frontend testing.

## Authentication Headers
When `VITE_AUTH_MODE=cognito`, store the Cognito JWT token in `sessionStorage.setItem('blanket_run_jwt', token)`. `apiClient.ts` attaches:
- `Authorization: Bearer <jwt>`
- `X-Actor-Id: <userId>`
- `X-Actor-Role: <ADMIN|CENTRE_STAFF|SHELTER_COORDINATOR|VOLUNTEER>`

*(Your backend/Lambda authorizer must validate the Cognito JWT and resolve permissions server-side without trusting client headers alone.)*

## Required REST Endpoints (`VITE_API_BASE_URL`)

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/bootstrap` | Returns `{ users, organisations, donations, requests, allocations, tasks, stockMovements, auditLogs, notifications, qrRecords, volunteers }` |
| `POST` | `/auth/register` | Registers user (+ optional pending shelter/centre organisation) and returns `{ user, organisation?, token? }` |
| `POST` | `/auth/login` | Authenticates `{ email, password }` and returns `{ user, token? }` |
| `POST` | `/auth/forgot-password` | Initiates password recovery `{ email }` -> `{ message }` |
| `PATCH` | `/auth/profile` | Updates authenticated user's profile `{ name, serviceAreas? }` |
| `POST` | `/donations` | Registers a new donation batch + `RECEIVED` stock movement + QR record |
| `PATCH` | `/donations/{id}` | Updates batch condition, notes, inspection outcome, or stock adjustment delta |
| `POST` | `/shelter-requests` | Creates a winter-relief request for an approved shelter |
| `PATCH` | `/shelter-requests/{id}` | Updates quantity/priority or cancels request (`{ cancel: true }`) |
| `POST` | `/allocations` | Atomically allocates stock from a batch to a request and creates a `DeliveryTask` |
| `POST` | `/tasks/{taskId}/claim` | Atomic conditional claim (`409 Conflict` if already claimed) |
| `POST` | `/tasks/{taskId}/assign` | Admin assigns/reassigns task to a volunteer `{ volunteerId }` |
| `POST` | `/tasks/{taskId}/release` | Releases a `CLAIMED` task back to `AVAILABLE` |
| `PATCH` | `/tasks/{taskId}/status` | Advances task (`PICKED_UP`, `IN_TRANSIT`, `DELIVERED`) + optional proof URL |
| `POST` | `/deliveries/{id}/confirm` | Shelter coordinator confirms `{ receivedQuantity, damagedOrMissingNotes? }` |
| `POST` | `/qr/scan` | Verifies QR payload + actor role and advances handover stage |
| `PATCH` | `/organisations/{id}/approval` | Admin approves/rejects shelter or collection centre (`APPROVED` / `REJECTED`) |
| `PATCH` | `/users/{id}/status` | Admin activates/suspends user account (`ACTIVE` / `SUSPENDED`) |
| `PATCH` | `/volunteers/availability` | Updates `{ isAvailable, preferredAreas, vehicleType }` |
| `PATCH` | `/notifications/{id}/read` | Marks a single notification read |
| `POST` | `/notifications/read-all` | Marks all notifications read for current user/role |
| `POST` | `/storage/presigned-upload` | Returns `{ uploadUrl, objectKey, configured }` for Amazon S3 direct upload |

