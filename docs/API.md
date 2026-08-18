# API

All JSON responses use `{ data }` on success and `{ error, code }` on failure.

Authentication: session cookie `rentify_session` (configurable).

## Auth

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/api/auth/session` | `{ identifier, password, remember }` |
| GET | `/api/auth/session` | Current user |
| DELETE | `/api/auth/session` | Logout |
| POST | `/api/auth/forgot` | `{ email }` |
| POST | `/api/auth/reset` | `{ token, password }` |
| POST | `/api/auth/otp` | Request or verify OTP |
| POST | `/api/auth/verify-email` | `{ token }` |

## Operations

| Resource | Path |
| --- | --- |
| Dashboard | `GET /api/dashboard` |
| Residents | `GET/POST /api/residents`, `GET/POST /api/residents/:id` |
| Occupancy | `GET /api/rooms` |
| Attendance | `GET/POST /api/attendance` (`?format=csv`) |
| Movement | `GET/POST /api/movement` actions `request-exit`, `scan-exit`, `scan-return` |
| Food | `GET/POST /api/food` |
| Parking | `GET/POST /api/parking` |
| Visitors | `GET/POST /api/visitors` |
| Maintenance | `GET/POST/PATCH /api/maintenance` |
| Complaints | `GET/POST/PATCH /api/complaints` |
| Laundry | `GET/POST/PATCH /api/laundry` |
| Billing | `GET/POST /api/billing` |
| Payments | `GET/POST /api/payments` (HMAC webhook via `x-rentify-signature`) |
| Expenses | `GET/POST /api/expenses` |
| Inventory | `GET/POST /api/inventory` |
| Staff | `GET/POST /api/staff` |
| Tasks | `GET/POST/PATCH /api/tasks` |
| Announcements | `GET/POST /api/announcements` |
| Emergency | `GET/POST/PATCH /api/emergency` |
| Search | `GET /api/search?q=` |
| Reports | `GET /api/reports` (`?format=csv`) |
| Notifications | `GET/PATCH /api/notifications` |
| Activity | `GET /api/activity` |
| Audit | `GET /api/audit` |
| QR | `GET/POST /api/qr` |
| Vehicle QR | `GET /api/vehicles/qr?vehicleId=` |
| SSE | `GET /api/events` |
| Uploads | `GET/POST /api/uploads` |
| Settings | `GET/PATCH /api/settings` |
| Health | `GET /api/health` |
