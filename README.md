# BLANKET RUN — Smart Winter Relief & Volunteer Coordination Platform

**Tagline:** *Every Donation. Every Delivery. Every Life Matters.*

Blanket Run connects donation collection centres, verified shelters/NGOs, and volunteer couriers through one auditable winter-relief coordination platform—preventing negative inventory, duplicate task claims, and unverified deliveries.

**Zero Dummy Data:** The application contains no hardcoded mock datasets or fake demo accounts. Every user, collection centre, shelter, donation batch, shelter request, allocation, and delivery task is created dynamically via the platform workflows or loaded from your connected backend / AWS services.

## Key Capabilities

- **Role-Based Access & Dashboards**: Administrator, Collection Centre Staff, Shelter/NGO Coordinator, and Volunteer Courier (`Amazon Cognito` + backend RBAC).
- **Donation & Strict Inventory Accounting**: Tracks `Received`, `Available`, `Allocated`, `Dispatched`, and `Delivered` quantities with immutable `stock_movements` and zero-negative-stock enforcement.
- **Explainable Smart Matching Engine**: Rule-based matching scoring compatibility, remaining shelter need, distance, urgency, deadline, and batch condition for partial or full allocations.
- **Concurrency-Safe Volunteer Task Claiming**: Atomic conditional updates (`version` + `status = AVAILABLE`) ensure two simultaneous volunteer claims never double-book a pickup.
- **Winter Relief Intelligence**: Computes transparent `CRITICAL` / `HIGH` / `NORMAL` shelter risk scores from unfulfilled demand, shelter stock deficit, urgency, and deadlines—honestly labelling weather integration as unavailable unless `VITE_WEATHER_API_URL` is configured.
- **QR Donation Traceability**: End-to-end QR custody timeline (`Registered -> Allocated -> Volunteer Assigned -> Picked Up -> Delivered -> Receipt Confirmed`) with role-verified scanning.
- **Interactive Leaflet Map & Impact Analytics**: OpenStreetMap visualization with protected shelter address masking, date-filtered impact metrics, and CSV exports.

## Project Structure

- `frontend/` — React 18, TypeScript, Vite, Tailwind CSS, Recharts, Leaflet, QRCode, Vitest
- `backend/` — Java 21 Spring Boot 3 REST API, PostgreSQL + Flyway schema, Cognito OAuth2 Resource Server, AWS S3 & SQS SDK v2
- `infra/` — AWS SAM template (`Cognito`, `S3`, `SQS`, `Lambda`, `SNS`) + Node.js 20 Lambda worker
- `docs/AWS_API_CONTRACT.md` — Exact REST API payload contracts for integrating your AWS services
- `docs/AWS_DEPLOYMENT.md` — AWS Amplify, ECS Fargate, RDS, and LocalStack setup guide

## Quick Start

### 1. Connect to Your AWS / Spring Boot Backend
Create `frontend/.env` from `frontend/.env.example`:
```env
VITE_API_MODE=api
VITE_API_BASE_URL=https://your-api-endpoint/api/v1
VITE_AUTH_MODE=cognito
VITE_AWS_REGION=us-east-1
VITE_COGNITO_USER_POOL_ID=us-east-1_xxxxxxxxx
VITE_COGNITO_CLIENT_ID=xxxxxxxxxxxxxxxxxxxxxxxxxx
```
*(Or set `VITE_API_MODE=local` and `VITE_AUTH_MODE=local` to run frontend-only with clean empty-initial browser persistence while you build out your AWS services.)*

### 2. Run Frontend
```powershell
cd frontend
npm install
npm run dev
```

### 3. Run Tests & Production Build
```powershell
cd frontend
npm test
npm run build
```
