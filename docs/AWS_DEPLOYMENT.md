# AWS Architecture & Deployment Guide — BLANKET RUN

## 1. Production Architecture

```text
React + TypeScript (AWS Amplify)
        │
        ▼ (Cognito JWT Bearer Token)
Spring Boot 3 REST API (Amazon ECS Fargate / Amazon Corretto 21)
        ├──► Amazon RDS PostgreSQL (Source of truth: inventory, allocations, tasks, audit logs)
        ├──► Amazon S3 (Private bucket with short-lived presigned upload URLs)
        ├──► Amazon SQS ──► AWS Lambda (Node.js 20) ──► Amazon SNS (Email/SMS alerts)
        └──► Amazon CloudWatch (Container logs, JVM metrics, ECS alarms)
```

## 2. Local Development & Hackathon Free-Tier Mode

### Option A — Instant Frontend Demo (Zero AWS Cost)
```powershell
cd frontend
npm install
npm run dev
```
Runs with `VITE_API_MODE=mock` and `VITE_AUTH_MODE=dev`, pre-seeded with 3 collection centres, 5 shelters, 15 donation batches, 10 shelter requests, 8 volunteers, and 10 delivery tasks.

### Option B — Full Stack + LocalStack AWS Emulation
```powershell
docker compose up --build
```
Starts PostgreSQL 16 (applying `V1__init_schema.sql`), LocalStack (S3, SQS, SNS, Lambda), and the Spring Boot API on `http://localhost:8080`.
Then set `frontend/.env`:
```env
VITE_API_MODE=api
VITE_API_BASE_URL=http://localhost:8080/api/v1
VITE_AUTH_MODE=dev
```

## 3. Production AWS Deployment Steps

1. **Deploy Cognito, S3, SQS, Lambda & SNS via AWS SAM (`infra/template.yaml`)**:
   ```bash
   cd infra
   sam build
   sam deploy --guided --parameter-overrides EnvironmentName=prod AlertEmail=ops@yourdomain.org
   ```
   Save the outputs: `CognitoUserPoolId`, `CognitoClientId`, `MediaBucketName`, `NotificationQueueUrl`, and `ReliefAlertsTopicArn`.

2. **Provision Amazon RDS PostgreSQL & AWS Secrets Manager**:
   - Create an RDS PostgreSQL 16 instance inside private subnets.
   - Store `DB_URL`, `DB_USER`, and `DB_PASSWORD` in AWS Secrets Manager (never in source code).
   - Flyway automatically executes `backend/src/main/resources/db/migration/V1__init_schema.sql` on startup.

3. **Deploy Spring Boot Container to Amazon ECS Fargate**:
   - Build & push `backend/Dockerfile` to Amazon ECR.
   - Create an ECS Task Definition (0.5 vCPU, 1 GB RAM) using an IAM Task Role granting least-privilege `s3:PutObject` on `MediaBucket` and `sqs:SendMessage` on `NotificationQueue`.
   - Set environment variables:
     - `DEV_AUTH_MODE=false`
     - `COGNITO_ISSUER_URI=https://cognito-idp.<region>.amazonaws.com/<userPoolId>`
     - `S3_BUCKET_NAME=<MediaBucketName>`
     - `SQS_NOTIFICATION_QUEUE_URL=<NotificationQueueUrl>`
     - `CORS_ALLOWED_ORIGINS=https://<your-amplify-domain>.amplifyapp.com`
   - Route `/actuator/health` via an HTTPS Application Load Balancer.

4. **Deploy Frontend on AWS Amplify**:
   - Connect your Git repository in AWS Amplify (root `amplify.yml` is already configured).
   - Add Amplify environment variables:
     - `VITE_API_MODE=api`
     - `VITE_API_BASE_URL=https://api.yourdomain.org/api/v1`
     - `VITE_AUTH_MODE=cognito`
     - `VITE_AWS_REGION=<region>`
     - `VITE_COGNITO_USER_POOL_ID=<CognitoUserPoolId>`
     - `VITE_COGNITO_CLIENT_ID=<CognitoClientId>`

5. **Monitoring & Cost Guardrails**:
   - Configure CloudWatch log retention (14–30 days) and a 5xx ALB alarm.
   - Set an AWS Budgets alert before hackathon demos and tear down unused RDS/ALB resources afterward.

