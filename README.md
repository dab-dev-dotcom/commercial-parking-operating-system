# Commercial Parking Operations System (CPOS)

[![CI Pipeline](https://github.com/dab-dev-dotcom/commercial-parking-operating-system/actions/workflows/ci.yml/badge.svg)](https://github.com/dab-dev-dotcom/commercial-parking-operating-system/actions)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-24%2B-green.svg)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-19-blue.svg)](https://react.dev/)
[![MongoDB](https://img.shields.io/badge/MongoDB-8.0%2B-green.svg)](https://www.mongodb.com/)

An enterprise-grade, full-stack **MERN** (**MongoDB · Express 5 · React 19 · Node.js**) **Commercial Parking Operations System (CPOS)** engineered for high-throughput commercial parking lots, airports, shopping malls, and corporate campuses. Built to IEEE Software Requirements Specification (SRS) standards with multi-tier Role-Based Access Control (RBAC), immutable audit logging, automated Selenium WebDriver E2E testing, and GitHub Actions CI/CD.

---

## Project Summary & Engineering Highlights

> **Built for Technical Review:** CPOS demonstrates end-to-end full-stack ownership—from SRS modeling and security-first API design to database migration, browser automation, and CI/CD delivery.

### Engineering Snapshot
| Dimension | Verified Implementation |
| :--- | :--- |
| **Tech Stack (MERN)** | **MongoDB 8.0 + Mongoose**, **Express 5**, **React 19 + Vite 8**, **Node.js 24** |
| **API & Data Layer** | **27 REST endpoints** across 5 route modules · **14 Mongoose models** + atomic `Counter` sequences |
| **Security & Auth** | **4-tier RBAC**, HS256 JWT + Google OAuth 2.0, `bcrypt` (12 rounds), rate limiting, env-driven CORS |
| **Automated Quality** | **12/12** backend `node --test` checks · **0** ESLint errors · **8/8** Selenium E2E browser flows |
| **CI/CD Automation** | GitHub Actions (`CPOS CI`) with live **`mongo:8.0`** container, auto-seeding, tests, lint & build |

### Key Works Delivered in This Project
1. **End-to-End MERN Stack & MongoDB Migration**:
   - Architected clean separation across `models/`, `controllers/`, `middleware/`, `routes/`, `utils/`, and `config/`, migrating the persistence layer from relational SQL to **MongoDB + Mongoose ODM** with partial unique indexes (`partialFilterExpression`), compound booking overlap indexes, and an idempotent CLI database seeder ([`seed.js`](backend/src/config/seed.js)).
2. **Defense-in-Depth Authentication & RBAC**:
   - Implemented dual sign-in (email/password + Google GIS token verification), IP rate limiting (`loginLimiter` 10/15min, `registerLimiter` 5/hr), `20kb` JSON body limits, production-stripped dev demo chips (`import.meta.env.DEV`), sanitized `.env.example` templates, and strict per-user ownership enforcement across bookings, QR passes, payments, invoices, valet, queue, and violation disputes.
3. **12 Integrated Operational Modules**:
   - **Customers**: Interactive slot map, overlap-checked reservations, 6-digit OTP & QR entry pass modal, digital payments & printable tax invoices, capacity-gated virtual overflow queue, valet retrieval pings, and violation dispute submission.
   - **Staff & Executives**: Operator Gate Scanner (entry/exit check-in & slot release), Branch Manager analytics & revenue KPIs, and **Super Administrator Immutable Audit Trail** (`AuditLog`) with context-aware 404 telemetry & incident reporting.
4. **Full-Spectrum Testing & CI/CD Pipeline**:
   - Built a 12-test Node.js HTTP/RBAC/DB integration suite ([`smoke.test.js`](backend/test/smoke.test.js)), an 8-flow **Selenium WebDriver** browser E2E suite ([`cpos_e2e_test.py`](tests/selenium/cpos_e2e_test.py)) verifying all 4 SRS roles live in Chrome, frontend ESLint + Vite checks, and a dual-job **GitHub Actions** pipeline ([`ci.yml`](.github/workflows/ci.yml)) backed by `mongo:8.0`.

---

## 📑 Table of Contents

- [Project Summary & Engineering Highlights](#project-summary--engineering-highlights)
- [Executive Summary & Architecture](#-executive-summary--architecture)
- [System Architecture Diagram](#-system-architecture-diagram)
- [Repository Structure](#-repository-structure)
- [Technical Stack & Infrastructure](#-technical-stack--infrastructure)
- [Comprehensive Module Breakdown](#-comprehensive-module-breakdown)
  - [1. Authentication, Sessions & Security Shield](#1-authentication-sessions--security-shield)
  - [2. Multi-Tier Role-Based Access Control (RBAC)](#2-multi-tier-role-based-access-control-rbac)
  - [3. Interactive Floor Map & Slot Visualizer](#3-interactive-floor-map--slot-visualizer)
  - [4. Bookings & Reservation Lifecycle](#4-bookings--reservation-lifecycle)
  - [5. Smart Gate Scanner & Entry/Exit Tokens (FR-3.3)](#5-smart-gate-scanner--entryexit-tokens-fr-33)
  - [6. Digital Payments & Tax Invoices (FR-3.4)](#6-digital-payments--tax-invoices-fr-34)
  - [7. Smart Virtual Queue & Overflow Management (FR-3.6)](#7-smart-virtual-queue--overflow-management-fr-36)
  - [8. Digital Valet Service & Key Dispatch (FR-3.7)](#8-digital-valet-service--key-dispatch-fr-37)
  - [9. Compliance, Enforcement & Violation Disputes (FR-3.8)](#9-compliance-enforcement--violation-disputes-fr-38)
  - [10. Executive Analytics & Telemetry Reports (FR-3.9)](#10-executive-analytics--telemetry-reports-fr-39)
  - [11. Super Administrator Immutable Audit Trail](#11-super-administrator-immutable-audit-trail)
  - [12. Enterprise White & Blue 404 Overview & Incident Reporting](#12-enterprise-white--blue-404-overview--incident-reporting)
- [URL Routing Architecture & Route Synchronization](#-url-routing-architecture--route-synchronization)
- [Security & Defense-in-Depth Mechanisms](#-security--defense-in-depth-mechanisms)
- [Database Architecture & Data Integrity](#-database-architecture--data-integrity)
- [REST API Reference](#-rest-api-reference)
- [Demo Personas & Test Credentials](#-demo-personas--test-credentials)
- [Environment Configuration](#-environment-configuration)
- [Installation & Local Deployment](#-installation--local-deployment)
- [CI/CD Pipeline (GitHub Actions)](#-cicd-pipeline-github-actions)
- [Testing & Quality Assurance](#-testing--quality-assurance)
- [AI Development Experience (CodeZero / Code0)](#-ai-development-experience-codezero--code0)
- [Known Limitations](#-known-limitations)
- [Additional Documentation](#-additional-documentation)

---

## Executive Summary & Architecture

CPOS addresses modern urban parking challenges: slot scarcity, entry bottlenecks, unrecorded cash transactions, overstay compliance, and customer wait times. Built on the **MERN stack**, the system combines an asynchronous Node.js/Express REST API backend with a high-performance React (Vite) single-page application, backed by MongoDB and Mongoose ODM.

### Key Architectural Highlights:
1. **Decoupled Client-Server Model**: RESTful stateless JSON communication guarded by JSON Web Tokens (`Bearer` authorization header).
2. **Deterministic State Machine**: Strictly enforced booking statuses (`PENDING` ➔ `CONFIRMED` ➔ `ACTIVE` ➔ `COMPLETED` / `CANCELLED`).
3. **Resilient Browser History Management**: Full pathname and hash routing synchronization (`window.history.pushState` and `popstate` listeners) with role-preserving auth guards.
4. **Defensive Security Perimeter**: Express rate limiters protecting authentication endpoints from brute force attacks, Mongoose schema validation and parameterized filters preventing injection, and bcrypt salt hashing.

---

## 🗺️ System Architecture Diagram

```
+-----------------------------------------------------------------------------------+
|                                 CLIENT BROWSER                                    |
|   React (Vite) Single Page App + Plus Jakarta Sans + Modern Slate & Cobalt CSS    |
|   History PushState Router | Live SVG Visualizer | QR Pass & Invoice Modals       |
+-----------------------------------------------------------------------------------+
                                   │           ▲
                HTTPS / REST JSON  │           │  JWT Token + Telemetry
                                   ▼           │
+-----------------------------------------------------------------------------------+
|                                EXPRESS.JS BACKEND                                 |
|                                                                                   |
|  [Rate Limiter] ---> [CORS & JSON Body Parser] ---> [JWT Auth Middleware]         |
|  - Login: 10/15min                                  - Bearer Token Validation     |
|  - Register: 5/hr                                   - Role Authorization Guards   |
|                                                                                   |
|  +--------------------+--------------------+--------------------+--------------+  |
|  | Auth Routes        | Booking Routes     | Operations Routes  | Audit Logs   |  |
|  | - Bcrypt / Google  | - Slot Locking     | - Gate Entry/Exit  | - Write-Ahead|  |
|  | - Token Issuance   | - RBAC Filters     | - Queue / Valet    | - Immutable  |  |
|  +--------------------+--------------------+--------------------+--------------+  |
+-----------------------------------------------------------------------------------+
                                   │           ▲
                      Mongoose ODM │           │  Schema Validation
                  & Atomic Counters│           │  & Indexed Queries
                                   ▼           │
+-----------------------------------------------------------------------------------+
|                                MONGODB 8.0 DATABASE                               |
|  - users                 - parkingslots       - bookings        - vehicles        |
|  - virtualqueues         - valettasks         - violations      - invoices        |
|  - payments              - auditlogs          - parkinglocations- counters        |
+-----------------------------------------------------------------------------------+
```

---

## 📁 Repository Structure

```text
commercial-parking-operations-system/
├── .github/workflows/
│   └── ci.yml                              # GitHub Actions CI pipeline (Frontend build + Backend/MongoDB checks)
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   ├── db.js                       # Mongoose MongoDB connection manager
│   │   │   └── seed.js                     # Idempotent MongoDB demo/reference data seeder
│   │   ├── controllers/                    # authController, bookingController, operationsController, auditController
│   │   ├── middleware/                     # JWT authMiddleware & authRateLimit
│   │   ├── models/                         # Mongoose schemas (User, Booking, ParkingSlot, Vehicle, AuditLog, etc.)
│   │   ├── routes/                         # authRoutes, bookingRoutes, operationsRoutes, auditRoutes
│   │   ├── utils/auditLogger.js            # Write-ahead AuditLog persistence helper
│   │   └── app.js                          # Express app setup, CORS, JSON parser (20kb limit), health routes
│   ├── test/
│   │   └── smoke.test.js                   # Node.js built-in test runner smoke suite
│   ├── .env.example                        # Backend environment template
│   ├── package.json
│   └── server.js                           # HTTP entry point (default port 5000)
├── frontend/
│   ├── src/
│   │   ├── api.js                          # Centralized fetch API client
│   │   ├── App.jsx                         # SPA routing, RBAC views & operations modules
│   │   ├── App.css / index.css             # Design system & layout styles
│   │   └── main.jsx
│   ├── .env.example                        # Frontend environment template
│   ├── eslint.config.js                    # ESLint configuration
│   ├── package.json
│   └── vite.config.js                      # Vite bundler configuration
├── database/
│   ├── schema_srs.sql                      # Full SRS-compliant relational schema (cpos_schema_test)
│   └── schema.sql                          # Initial simplified baseline schema (cpos_db)
├── docs/
│   ├── CPOS_API_REVIEW.md                  # API & security architecture review
│   ├── SRS_Student_Mini_Project Template.md# Full IEEE-style SRS specification
│   ├── selenium_test_instructions.md       # Quick guide for Selenium WebDriver execution
│   └── web_form.html                       # Local HTML copy of the Selenium demo form
├── tests/
│   └── selenium/
│       ├── cpos_e2e_test.py                # Automated Python Selenium E2E suite for CPOS
│       ├── requirements.txt                # Python Selenium test dependencies
│       └── web_form_test.py                # Standalone Selenium WebDriver smoke script
├── .gitignore                              # Excludes node_modules, .env*, build outputs, *_db_backup.sql
├── LICENSE                                 # Apache License 2.0
├── package.json                            # Root workspace test runner scripts & selenium-webdriver
└── README.md
```

---

## 💻 Technical Stack & Infrastructure

### Frontend Architecture
- **Framework**: React 19 (`^19.2.8`) powered by Vite 8 (`^8.3.0`) for instant HMR and lightweight production bundles.
- **Styling**: Native Vanilla CSS Design System with curated variables (`--primary-600: #2563eb`, `--bg-page: #f8fafc`), glassmorphism, responsive CSS Grid/Flexbox layouts, and zero heavy styling dependencies.
- **Typography**: Google Fonts (*Plus Jakarta Sans* for headings/body, *JetBrains Mono* for IDs and telemetry).
- **Authentication**: Integrated Google Identity Services (GIS) button alongside email/password form.
- **Vector Graphics**: Lightweight inline SVG iconography for zero external icon library overhead.
- **Linting**: ESLint 10 (`^10.10.0`) with `eslint-plugin-react-hooks` and `eslint-plugin-react-refresh`.

### Backend Architecture
- **Runtime**: Node.js (CI runs Node.js 22 LTS).
- **Web Framework**: Express 5 (`^5.3.0`) with modular routing, CORS, and a `20kb` JSON body parser limit.
- **Security & Crypto**:
  - `jsonwebtoken` (`^9.0.3`) for cryptographically signed session tokens.
  - `bcrypt` (`^6.0.0`, salt rounds 12) for irreversibly hashed password verification (`bcryptjs` also included).
  - `google-auth-library` (`^11.2.0`, `OAuth2Client`) for cryptographic backend Google token verification.
  - `express-rate-limit` (`^8.7.1`) for IP-based brute force and spam mitigation.
- **Database ODM**: `mongoose` (`^9.x`) for schema-validated MongoDB collections, compound indexes, and atomic ID sequences (`Counter`).
- **Test Runner**: Built-in Node.js test runner (`node --test`).

### Automation & Tooling
- **Browser Automation**: Python `selenium` + `webdriver-manager` (ChromeDriver) in `tests/selenium/cpos_e2e_test.py` (CPOS E2E suite) and `tests/selenium/web_form_test.py`.
- **CI/CD**: GitHub Actions workflow (`.github/workflows/ci.yml`) with a `mongo:8.0` service container.

---

## 📦 Comprehensive Module Breakdown

### 1. Authentication, Sessions & Security Shield
- **Dual Sign-In Channels**:
  - **Standard Email & Password**: Email normalization, password length requirements, and client-side password toggle.
  - **Google One-Tap / Sign-In**: Authenticates via GIS ID token sent to `/api/auth/google-login`. The backend extracts email, sub, and name, and either finds or auto-provisions a `CUSTOMER` account.
- **Distributed Rate Limiting**:
  - **Login Route (`/api/auth/login`)**: Limited to **10 requests per 15 minutes** per IP (`loginLimiter`). Exceeding returns `HTTP 429 Too Many Requests`.
  - **Registration Route (`/api/auth/register`)**: Limited to **5 account creations per hour** per IP (`registerLimiter`).
- **Session Continuity**: Tokens and user profiles stored in `localStorage` (`cpos_token`, `cpos_user`). Automatically validated against `/api/auth/me` on initial boot.
- **Session Auto-Purge**: On token expiration or `HTTP 401 Unauthorized`, sessions are cleanly wiped, and the user is routed to `/login`.

### 2. Multi-Tier Role-Based Access Control (RBAC)
Every endpoint validates `req.user.role`. Access rules match SRS Section 2.3:

| System Role | Scope & Permissions | Permitted Actions |
| :--- | :--- | :--- |
| **`CUSTOMER`** | Personal Vehicle Owner | Create reservations, view personal booking history, cancel pending/confirmed bookings, view personal entry QR passes, pay invoices, submit violation disputes, join/leave virtual queue. |
| **`PARKING_OPERATOR`** | On-Site Facility Attendant | Full gate scanner control (QR/OTP check-in & check-out), walk-in booking creation for customer IDs, manual status progression (`CONFIRMED` ➔ `ACTIVE` ➔ `COMPLETED`), manage virtual queue members, execute valet check-in/retrieval. |
| **`BRANCH_MANAGER`** | Facility Branch Supervisor | Branch-wide operations monitoring, review violation disputes, override slot allocations, view detailed revenue analytics, manage virtual queue waitlists. |
| **`SUPER_ADMINISTRATOR`** | Global Enterprise Executive | Full root access across all branch facilities, system-wide configuration, and exclusive access to the **Immutable Security Audit Log Engine**. |

### 3. Interactive Floor Map & Slot Visualizer
- **Multi-Level Facility Support**: Instant switching between Floor `L1` and Floor `L2`.
- **Live Status Coloring**:
  - 🟢 **Vacant**: Highlights available slots. Clicking a vacant slot immediately populates the slot ID in the reservation form.
  - 🔴 **Occupied**: Active vehicles parked with live telemetry.
  - 🟡 **Reserved**: Incoming booking scheduled.
- **Specialized Bay Classifications**: Standard, EV Charging (`EV` icon), Accessible / Handicap, and Compact bays.
- **Occupancy Header**: Real-time counters showing total capacity, occupied slots, available slots, and percentage occupancy.

### 4. Bookings & Reservation Lifecycle
- **Status Lifecycle State Machine**:
  ```
  [PENDING] ----> [CONFIRMED] ----> [ACTIVE] ----> [COMPLETED]
     |                 |
     +---> [CANCELLED] <+
  ```
- **Overlap Prevention**: Enforces slot availability check before creating bookings to prevent double-booking.
- **Real-Time Search & Status Filtering**: Search instantly by Booking ID, Slot Number, Vehicle License, or Customer Name, paired with status tab filters (`ALL`, `ACTIVE`, `CONFIRMED`, `COMPLETED`, `CANCELLED`).
- **Paginated Table**: Backend pagination with dynamic page size and total page metrics.

### 5. Smart Gate Scanner & Entry/Exit Tokens (FR-3.3)
- **Digital Entry Pass**: Accessible by customers via the `🎟️ QR Pass` button. Displays dynamic QR code, Booking Reference, Slot Number, and a 6-digit verification OTP.
- **Operator Gate Scanner UI**:
  - **Inbound Gate Verification**: Operator enters or scans OTP/Booking ID. Automatically verifies reservation validity, marks status as `ACTIVE`, locks slot as occupied, and records entry timestamp.
  - **Outbound Gate Checkout**: Operator enters Booking ID. Automatically calculates parking duration, verifies payment/invoice status, marks booking as `COMPLETED`, releases slot to `VACANT`, and logs outbound checkout.

### 6. Digital Payments & Tax Invoices (FR-3.4)
- **Payment Processing**: Supports Card, UPI, and Net Banking payment options.
- **Invoice Generation**: Automated generation of digital commercial invoices with unique sequential invoice numbers (`INV-XXXXXX`), billing timestamps, duration rates, and tax calculations.
- **Printable Modal**: Invoice modal view with full tax breakdown and instant print action.

### 7. Smart Virtual Queue & Overflow Management (FR-3.6)
- **Automated Overflow Activation**: Customers can join the virtual queue **only when all slots in the facility are completely occupied**. If slots remain available, the system enforces direct slot reservation.
- **Role-Based Waitlist Controls**:
  - **Customer**: Can join the waitlist and cancel/remove their *own* entry.
  - **Operator / Manager / Admin**: Can view the entire queue roster, monitor wait times, call up next-in-line vehicles when a slot frees up, or remove members from the queue.
- **Queue Metrics**: Live display of current waiting count, average wait time, and queue position number.

### 8. Digital Valet Service & Key Dispatch (FR-3.7)
- **Key-Tag Tracking**: Assigns unique valet key tags and physical parking slot locations to customer vehicles.
- **Customer Retrieval Request**: Customers can send a digital retrieval ping to the valet desk when preparing to leave.
- **Valet Status Workflow**: Tracks status transitions: `VEHICLE_RECEIVED` ➔ `PARKED` ➔ `RETRIEVAL_REQUESTED` ➔ `RETURNED`.

### 9. Compliance, Enforcement & Violation Disputes (FR-3.8)
- **Violation Logging**: Staff and operators can record parking violations with vehicle plate, violation type (`OVERSTAY`, `UNAUTHORIZED_SLOT`, `NO_RESERVATION`), and penalty fine amounts.
- **Customer Dispute Workflow**: Customers can submit structured dispute explanations against issued penalties directly from their dashboard.
- **Supervisor Adjudication**: Branch managers review dispute logs and either dismiss or uphold fines with audit trail accountability.

### 10. Executive Analytics & Telemetry Reports (FR-3.9)
- **Accessible to Branch Managers & Super Administrators**.
- **Real-Time KPIs**:
  - Facility Occupancy Percentage.
  - Gross Revenue Settled.
  - Total Active & Completed Bookings.
  - Average Parking Duration (hours/minutes).
  - Peak Utilization Hour Identification.

### 11. Super Administrator Immutable Audit Trail
- **Write-Ahead Security Logging**: The backend `auditLogger.js` captures:
  - Sequential Audit ID (`audit_id`) and Timestamp (`action_timestamp`).
  - Actor User ID (`user_id`), Name (`actor_name`), and Email (`actor_email`).
  - Module Name (`AUTH`, `BOOKINGS`, `OPERATIONS`, `PAYMENTS`, `VIOLATIONS`, `SYSTEM`) and Action descriptor.
  - Client IP Address (`ip_address`).
- **Dedicated Audit Log Viewer**: Dedicated table showing actor email, module badge, action tag, and formatted timestamps.

### 12. Enterprise White & Blue 404 Overview & Incident Reporting
- **Open Full-Page Layout**: Replaced traditional floating dark boxes with an open, high-aesthetic layout matching CPOS's clean white and cobalt blue design system.
- **Operations Header**: Topbar with CPOS brand badge and live pulse telemetry indicator (`Facility Sector: 404 Unresolved`).
- **Clear Diagnostic Messaging**: Highlights the unrecognized route `/{currentRoutePath}` with status codes.
- **Dedicated Incident Report Box**:
  - Displays primary support email: `dawoodabdulbasith24bcs054@gmail.com`.
  - **"Report via Email"** CTA: Auto-opens user mail client with pre-filled route, timestamp, and incident telemetry.
  - **"Copy Email"** CTA: Copies `dawoodabdulbasith24bcs054@gmail.com` with real-time feedback.
- **Context-Aware Return CTA**: Seamlessly returns authenticated users to their core dashboard or guest visitors to the login portal.

---

## 🧭 URL Routing Architecture & Route Synchronization

CPOS implements a robust dual-mode routing resolver (`resolveRoute`) supporting standard HTML5 pathnames and hash fallbacks:

```
Browser URL ──► resolveRoute() ──► { tab, authMode, raw } ──► Set State ──► Render View
```

### Route Table:

| URL Path | Primary View | Access Guard | Aliases |
| :--- | :--- | :--- | :--- |
| **`/`**, **`/dashboard`** | Core Operations Dashboard | Authenticated | `/bookings`, `/reservations`, `/parking`, `/map`, `/audit`, `/logs` |
| **`/login`** | Sign In Screen | Public | Auth switcher |
| **`/register`** | Account Creation | Public | Auth switcher |
| **`/gate`** | Operator Gate Scanner | Staff / Operator | `/scanner` |
| **`/queue`** | Virtual Queue System | Authenticated | `/virtual-queue` |
| **`/valet`** | Valet Parking Dispatch | Authenticated | `/valet` |
| **`/violations`** | Violations & Dispute Resolution | Authenticated | `/compliance`, `/disputes` |
| **`/analytics`** | Executive Reports & Analytics | Manager / Admin | `/reports` |
| **`/*` (Any Invalid Route)** | Enterprise 404 Overview | Public | Direct error telemetry & support report |

- **Popstate & Hash Synchronization**: Active event listeners ensure browser Back and Forward navigation update the application view without full page reloads.
- **Post-Login Target Preservation**: Attempting to access a protected route (e.g., `/queue`) while unauthenticated preserves the target route; upon successful login, the user is navigated directly to their requested destination.

---

## 🔒 Security & Defense-in-Depth Mechanisms

1. **Authentication Rate Limiting**:
   - `loginLimiter`: 10 attempts / 15 minutes.
   - `registerLimiter`: 5 attempts / 60 minutes.
2. **Cryptographic Integrity**:
   - Passwords hashed with bcrypt (salt factor 12; minimum 8 characters, maximum 72 UTF-8 bytes).
   - JWT tokens signed with required `JWT_SECRET` and configured expiration (`JWT_EXPIRES_IN`).
   - Google ID tokens verified cryptographically against Google's public certs.
3. **Request & Database Security**:
   - Express JSON body size capped at `20kb` with explicit `HTTP 400` handling for malformed JSON payloads.
   - Strict Mongoose schema validation, type-cast filtering, and input sanitization preventing NoSQL injection vulnerabilities.
   - Per-user ownership enforcement across bookings, QR passes, payments, invoices, valet retrieval, virtual queue, and violation disputes.
4. **Audit Trail Immutability**:
   - Authorization and state modifications written to `auditlogs` (`user_id`, `actor_name`, `actor_email`, `module_name`, `action`, `ip_address`, `action_timestamp`) via `writeAuditLog`.

---

## 📊 Database Architecture & Data Integrity

CPOS uses **MongoDB** with **Mongoose** schemas located in `backend/src/models/` (with legacy SQL references preserved under `database/`):

```text
users (user_id, customer_id, full_name, email, role, account_status, location_id, ...)
  ├──< vehicles (vehicle_id, customer_id, vehicle_number, vehicle_type, model)
  ├──< bookings (booking_id, customer_id, vehicle_id, slot_id, location_id, booking_status, ...)
  │      ├──< parkingsessions (session_id, booking_id, check_in_time, check_out_time, session_status)
  │      ├──< qrverifications (qr_id, booking_id, qr_code, otp, expiry_time, verification_status)
  │      ├──< payments (payment_id, booking_id, amount, tax, payment_method, payment_status)
  │      ├──< invoices (invoice_id, booking_id, payment_id, invoice_number, total_amount)
  │      └──< valettasks (valet_id, booking_id, customer_id, vehicle_id, key_tag_number, valet_status)
  ├──< virtualqueues (queue_id, customer_id, user_id, location_id, queue_number, queue_status)
  ├──< violations (violation_id, booking_id, customer_id, vehicle_number, fine_amount, penalty_status)
  └──< auditlogs (audit_id, user_id, actor_email, module_name, action, ip_address, action_timestamp)

parkinglocations ──< parkingslots (slot_id, location_id, floor_level, slot_number, slot_status, occupied)
                 └──< pricingpolicies (pricing_policy_id, location_id, vehicle_type, hourly_rate, daily_rate)
counters (_id, seq) — atomic numeric sequence generator
```

---

## 📡 REST API Reference

### Health Check Endpoints (`/api`)
- `GET /api/health`: Verifies Express backend availability.
- `GET /api/health/db`: Pings MongoDB (`mongoose.connection.db.admin().ping()`) to verify live database connectivity.

### Authentication Endpoints (`/api/auth`)
- `POST /register`: Registers customer account. *(Rate limited: 5/hr)*
- `POST /login`: Authenticates user, returns JWT and user profile. *(Rate limited: 10/15min)*
- `POST /google-login`: Validates Google GIS token, provisions or logs in customer. *(Rate limited: 10/15min)*
- `GET /me`: Returns profile of the current JWT bearer. *(Authenticated)*

### Booking Endpoints (`/api/bookings`)
*(All routes require a valid JWT)*
- `POST /`: Creates a new parking slot reservation.
- `GET /`: Retrieves paginated reservations (scoped by RBAC role).
- `GET /:id`: Retrieves booking details by ID.
- `PATCH /:id/status`: Updates lifecycle status (`PENDING`, `CONFIRMED`, `ACTIVE`, `COMPLETED`, `CANCELLED`).

### Operations Endpoints (`/api/operations`)
*(All routes require a valid JWT; staff/manager restrictions noted below)*
- `GET /qr/:bookingId`: Generates entry QR token data and 6-digit verification OTP.
- `POST /entry/verify`: Gate scanner check-in — marks booking `ACTIVE`, locks slot, and logs session *(Operator / Manager / Super Admin)*.
- `POST /exit/verify`: Gate scanner check-out — marks booking `COMPLETED` and releases slot *(Operator / Manager / Super Admin)*.
- `POST /payments/process`: Settles balance via Card, UPI, or Net Banking and generates invoice.
- `GET /invoices/booking/:bookingId`: Returns invoice history for a booking.
- `GET /pricing`: Lists active facility pricing policies.
- `POST /pricing`: Creates/updates a pricing policy *(Branch Manager / Super Admin)*.
- `GET /queue`: Returns live virtual queue entries (`VirtualQueue` / `virtualqueues`).
- `POST /queue/join`: Enqueues customer vehicle when all active facility slots are occupied.
- `DELETE /queue/:queueId`: Removes member from queue (Customer for own entry; Staff for any entry).
- `GET /valet`: Returns valet dispatch tasks.
- `POST /valet/request-retrieval`: Pings valet desk for vehicle retrieval.
- `GET /violations`: Lists issued violation notices and fines.
- `POST /violations/issue`: Issues a new violation citation *(Operator / Manager / Super Admin)*.
- `POST /violations/dispute`: Submits customer dispute explanation against a violation.
- `GET /analytics/summary`: Multi-metric operational telemetry (Occupancy, Revenue, Booking stats) *(Branch Manager / Super Admin)*.

### Audit Trail (`/api/audit-logs`)
- `GET /`: Returns paginated audit trail logs (`page`, `limit` up to 100) *(Super Administrator exclusive)*.

---

## 👥 Demo Personas & Test Credentials

Pre-configured test accounts are available in the database for immediate evaluation. All accounts use password: `Test@12345`.

| Persona | Role Code | Email | Password | Primary Dashboard Capabilities |
| :--- | :--- | :--- | :--- | :--- |
| 👑 **Super Administrator** | `SUPER_ADMINISTRATOR` | `cpos.test.auditadmin@example.com` | `Test@12345` | Global audit logs, analytics, all modules |
| 🏢 **Branch Manager** | `BRANCH_MANAGER` | `cpos.test.manager.day2@example.com` | `Test@12345` | Revenue analytics, dispute review, queue |
| 🛠️ **Parking Operator** | `PARKING_OPERATOR` | `cpos.test.operator.day2@example.com` | `Test@12345` | Gate scanner (QR/OTP), walk-in bookings |
| 🚗 **Customer** | `CUSTOMER` | `day2.customer@example.com` | `Test@12345` | Reserve slots, view passes, pay invoices |

*(In development mode—or when `VITE_ENABLE_DEMO_LOGIN=true`—click any persona chip in the **Quick Demo Access** bar on the sign-in screen to automatically load credentials. Demo chips are stripped from production builds by default.)*

---

## ⚙️ Environment Configuration

Templates are committed as `backend/.env.example` and `frontend/.env.example` (`.env` files are excluded via `.gitignore`). Copy each template before running locally:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

### Backend (`backend/.env`)
```env
PORT=5000
FRONTEND_URL="http://localhost:5173"
MONGODB_URI="mongodb://127.0.0.1:27017/cpos_db"
JWT_SECRET="replace_with_a_secure_random_64_byte_secret"
JWT_EXPIRES_IN=1h
GOOGLE_CLIENT_ID="your_google_oauth_client_id.apps.googleusercontent.com"
```

> **Note for CI / Automated Tests:** If `MONGODB_URI` is omitted while `NODE_ENV=test` or `CI=true`, `backend/src/config/db.js` skips connecting on startup instead of crashing.

### Frontend (`frontend/.env`)
```env
VITE_API_BASE_URL=http://localhost:5000
VITE_GOOGLE_CLIENT_ID="your_google_oauth_client_id.apps.googleusercontent.com"
```

---

## 🚦 Installation & Local Deployment

### 1. MongoDB Setup & Seeding
Ensure MongoDB 8.0+ is running (locally or via MongoDB Atlas) and configure `MONGODB_URI` in `backend/.env` (include credentials if `authorization: enabled` is set on your local `mongod`, e.g., `mongodb://<user>:<password>@127.0.0.1:27017/cpos_db?authSource=admin`), then seed the demo users, slots, vehicles, and pricing policies:
```bash
cd backend
npm install
npm run seed
```

### 2. Backend Service
```bash
cd backend
npm run dev       # Development server with nodemon (or `npm start` for node server.js)
```
Backend API will boot at `http://localhost:5000`. Verify health at `GET http://localhost:5000/api/health` and `GET http://localhost:5000/api/health/db`.

### 3. Frontend Application
```bash
cd frontend
npm install
npm run dev
```
Frontend development server will boot at `http://localhost:5173`.

---

## 🔄 CI/CD Pipeline (GitHub Actions)

Continuous Integration is configured in [`.github/workflows/ci.yml`](.github/workflows/ci.yml) under workflow name **`CPOS CI`**.

### Workflow Triggers & Permissions
- **Push**: Runs on every branch (`'**'`).
- **Pull Request**: Runs on pull requests targeting `develop` and `main`.
- **Manual Dispatch**: Supports `workflow_dispatch` from the GitHub Actions UI.
- **Permissions**: `contents: read`.

### Pipeline Jobs

| Job | Runner & Working Dir | Key Steps & Validations |
| :--- | :--- | :--- |
| **`frontend`** *(Frontend lint and build)* | `ubuntu-latest`<br>`frontend/` | 1. Auto-detects SHA-256 vs SHA-1 (`GIT_DEFAULT_HASH=sha256` when `${#GITHUB_SHA} -eq 64`) and checks out repository (`actions/checkout@v4`).<br>2. Sets up **Node.js 24** with npm cache (`frontend/package-lock.json`).<br>3. Installs clean dependencies (`npm ci`).<br>4. Runs ESLint (`npm run lint`).<br>5. Builds production bundle (`npm run build`). |
| **`backend`** *(Backend dependency, MongoDB test, and syntax checks)* | `ubuntu-latest`<br>`backend/`<br>+ **`mongo:8.0` service** | 1. Spins up a **`mongo:8.0`** service container (port `27017`) with `mongosh` ping health checks.<br>2. Sets CI env vars (`MONGODB_URI=mongodb://127.0.0.1:27017/cpos_test`, `NODE_ENV=test`, `CI=true`, `JWT_SECRET`) and auto-detects SHA-256 Git hash format.<br>3. Checks out repo, sets up **Node.js 24** (`backend/package-lock.json`), and runs `npm ci`.<br>4. Seeds MongoDB (`npm run seed`).<br>5. Runs backend test suite (`npm test --if-present` → `node --test`).<br>6. Validates JavaScript syntax across all `.js` files (`node --check`). |

---

## 🧪 Testing & Quality Assurance

### Workspace Test Scripts (Root `package.json`)
From the repository root:
```bash
npm test              # Runs backend tests (npm test --if-present --prefix backend)
npm run test:frontend # Runs frontend lint + production build (npm test --if-present --prefix frontend)
npm run test:all      # Runs both backend and frontend test scripts
npm run test:e2e      # Runs CPOS end-to-end Selenium browser suite
```

### Backend Smoke & Integration Tests
Located in [`backend/test/smoke.test.js`](backend/test/smoke.test.js) using Node's native `node:test` runner. Validates Express bootstrapping, `/api/health`, malformed JSON handling, JWT authentication/401 guards, registration/login validation, rate-limit headers, `writeAuditLog` validation, and (when MongoDB is connected) live RBAC, payment ownership security, and booking lifecycle integration:
```bash
cd backend
npm test
```

### Frontend Linting & Production Build
```bash
cd frontend
npm test              # Runs `npm run lint` and `npm run build`
```

### Selenium WebDriver Browser Automation
Automated end-to-end and smoke UI tests live under `tests/selenium/` (setup details in [`docs/selenium_test_instructions.md`](docs/selenium_test_instructions.md)):
- **Dependencies**: Python 3, Google Chrome, and [`tests/selenium/requirements.txt`](tests/selenium/requirements.txt) (`selenium`, `webdriver-manager`).
```powershell
python -m pip install -r tests/selenium/requirements.txt
npm run test:e2e                          # Full CPOS end-to-end Selenium suite (backend + frontend + MongoDB required)
python tests/selenium/web_form_test.py    # Standalone Selenium WebDriver smoke script
```
Runs headless by default (`HEADLESS=1`); set `HEADLESS=0` to watch Chrome execute live.

---

## 🤖 AI Development Experience (CodeZero / Code0)

Development, refactoring, and debugging workflows were supported using **[CodeZero AI IDE (Code0)](https://marketplace.visualstudio.com/items?itemName=frigga.code0)** by Frigga Labs inside VS Code. Following its *"Context first. Then code."* workflow—local repository indexing, visual Git commit-graph inspection, and system-wide context before edits—every change was planned, reviewed, and independently verified through automated tests.

### Key AI-Assisted Engineering Activities

1. **MySQL-to-MongoDB & Mongoose Migration (`backend/src/models/`, `seed.js`)**
   - **How the agent helped**: Planned and scaffolded 14 Mongoose schemas ([`backend/src/models/`](backend/src/models/)), an atomic `Counter` sequence generator ([`Counter.js`](backend/src/models/Counter.js)) to preserve numeric booking/slot/vehicle IDs for the React UI, and an idempotent seeder ([`seed.js`](backend/src/config/seed.js)).
   - **Independent verification & debugging**: Running `npm run seed` against an authenticated MongoDB 8.2 server exposed an `E11000 duplicate key error` on `{ employee_code: null }` caused by `sparse: true` with `default: null`. Replaced those fields in [`User.js`](backend/src/models/User.js) with MongoDB `partialFilterExpression` unique indexes and synced indexes during seeding.
   - **Outcome**: Clean `npm run seed` execution and `12/12` passing backend integration tests against live MongoDB.

2. **Operations Security Hardening & Controller Extraction ([`operationsController.js`](backend/src/controllers/operationsController.js))**
   - **How the agent helped**: Audited the 622-line [`operationsRoutes.js`](backend/src/routes/operationsRoutes.js) and extracted business logic into a dedicated controller layer.
   - **Independent verification & fixes**: Identified and closed missing customer ownership checks on `POST /api/operations/payments/process`, an unsafe `customer_id || 1` fallback on `POST /api/operations/queue/join`, missing `CANCELLED`/`COMPLETED` state guards on gate entry/exit, and missing positive-integer parameter validation (`HTTP 400`).
   - **Outcome**: Added explicit assertions in [`smoke.test.js`](backend/test/smoke.test.js) verifying `403` cross-customer payment blocks, `403` non-customer queue rejection, and `400` malformed ID responses.

3. **Frontend Logout Routing Fix & Credential Sanitization ([`App.jsx`](frontend/src/App.jsx), `.env.example`)**
   - **How the agent helped**: Reviewed authentication flows, environment templates, and production bundle output for leaked secrets or state bugs.
   - **Independent verification & fixes**: Caught a cross-session routing bug where `logout()` left `activeTab` and `currentRoutePath` on restricted tabs (e.g., `/analytics`), gated Quick Demo Access chips behind `import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEMO_LOGIN === "true"`, rotated `JWT_SECRET`, sanitized `.env.example` templates, and moved `FRONTEND_URL` out of [`app.js`](backend/src/app.js) into `.env`.
   - **Outcome**: Verified via `Select-String` that `0` demo credentials appear in the compiled `frontend/dist/assets/*.js` production bundle, with `0` ESLint errors.

4. **Selenium WebDriver E2E Suite & SHA-256 CI/CD Troubleshooting ([`cpos_e2e_test.py`](tests/selenium/cpos_e2e_test.py), [`ci.yml`](.github/workflows/ci.yml))**
   - **How the agent helped**: Built an 8-flow Selenium WebDriver E2E suite covering all 4 SRS roles and updated [`ci.yml`](.github/workflows/ci.yml) to use a `mongo:8.0` service container.
   - **Independent verification & fixes**: Added cached ChromeDriver fallback for offline reliability, and diagnosed why GitHub Actions `actions/checkout@v4` failed on SHA-256 repositories (`fatal: mismatched algorithms: client sha1; server sha256`), adding automatic `GIT_DEFAULT_HASH=sha256` detection before checkout.
   - **Outcome**: `8/8` headless Chrome E2E flows pass locally and the CI workflow passes green on both SHA-1 and SHA-256 GitHub repositories.

---

## ⚠️ Known Limitations

- **Single-Location Staff Assignment**: `PARKING_OPERATOR` and `BRANCH_MANAGER` roles are scoped to one `location_id` per user; multi-branch switching is not yet implemented.
- **Static Floor Map Layout in UI**: `App.jsx` renders a 12-slot layout (`L1`) and does not yet fetch floor-specific slot lists dynamically from MongoDB (`L2` toggle shares the same 12-slot array).
- **Vehicle Self-Registration**: Newly registered customers must have a `Vehicle` document seeded or created in MongoDB before submitting a booking (`vehicle_id` is required).
- **Token & Rate-Limiter Scope**: Uses short-lived stateless JWTs without refresh-token revocation, and an in-memory `express-rate-limit` store intended for single-node deployments.

---

## 📚 Additional Documentation

- [`docs/CPOS_API_REVIEW.md`](docs/CPOS_API_REVIEW.md) — API endpoints, authentication flow, and RBAC authorization review.
- [`docs/SRS_Student_Mini_Project Template.md`](docs/SRS_Student_Mini_Project%20Template.md) — Complete Software Requirements Specification (SRS).
- [`docs/selenium_test_instructions.md`](docs/selenium_test_instructions.md) — Setup and troubleshooting guide for Selenium WebDriver tests.
- [`.github/workflows/ci.yml`](.github/workflows/ci.yml) — GitHub Actions CI workflow definition.

---

## 📄 License & Attribution

Developed under the **Apache License 2.0** ([`LICENSE`](LICENSE)). Built as a reference implementation for commercial parking operations and facility automation.