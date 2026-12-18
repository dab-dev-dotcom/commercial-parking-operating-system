# **SOFTWARE REQUIREMENTS SPECIFICATION (SRS)** 

_Student Mini Project_ 

|**Project Title**|Commercial Parking Operations System|
|---|---|
|**Document Version**|2.0 (MongoDB MERN Edition)|
|**Team Members**|Dawood Abdul Basith J – 24BCS054<br>Kaphin Raj Velu G K – 24BCS121<br>Priyadharshan R – 24BCS417|
|**Date of Release**|18/12/2026 (Updated from 03/08/2026 v1.0 Draft)|
|**Team No**|18|



### **1. Introduction** 

#### **1.1 Purpose** 

The purpose of this Software Requirements Specification (SRS) is to define the functional and nonfunctional requirements of the **Commercial Parking Operations System (CPOS)** . This document serves as a reference for developers, testers, project evaluators, and future maintenance teams. The system aims to simplify commercial parking operations through online reservations, QR-based entry/exit, digital payments, and real-time parking management without using dedicated parking hardware. 

#### **1.2 Document Conventions** 

- **Functional requirements** are numbered sequentially (e.g., FR-1, FR-2). 

- Requirements use the phrase **"The system shall..."** . 

- Requirement priorities are classified as **High, Medium, and Low** . 

- Standard software engineering and UML terminology is used throughout the document. 

#### **1.3 Intended Audience and Reading Suggestions** 

|**Audience**|**Relevant Sections**|
|---|---|
|Project Manager|Introduction, Overall Description|
|Developers|System Features, Interfaces|
|Testers|Functional & Non-Functional Requirements|
|Database Designers|System Features, ER Diagram|
|Evaluators|Entire Document|



#### **1.4 Product Scope** 

The Commercial Parking Operations System is a web-based application that enables customers to reserve parking slots online, make payments, receive QR verification, and manage bookings. Parking operators can verify vehicle entry and exit, managers can monitor parking operations and revenue, and administrators can manage users, parking locations, and system settings. The system is completely software-based and **does not** depend on IoT sensors, RFID, or ANPR cameras. 

#### **1.5 References** 

- IEEE Software Requirements Specification (IEEE 830) 

- UML 2.x Standards 

- Software Engineering – Ian Sommerville 

- React.js Documentation 

- Node.js Documentation 

- Express.js Documentation 

- MongoDB 8.0 & Mongoose ODM Documentation

- Google Identity Services (OAuth 2.0) Documentation

- JWT Authentication (`jsonwebtoken`) Documentation

- Selenium WebDriver & GitHub Actions CI/CD Documentation

- REST API Documentation ([`CPOS_API_REVIEW.md`](CPOS_API_REVIEW.md))

### **2. Overall Description** 

#### **2.1 Product Perspective** 

The **Commercial Parking Operations System (CPOS)** is a standalone, web-based parking management system designed for commercial parking facilities. It replaces traditional manual parking operations with a fully software-driven solution. The system manages parking reservations, slot allocation, QR verification, payments, and reports **without** relying on dedicated hardware such as IoT sensors, RFID, or ANPR cameras. 

#### **2.2 Product Functions** 

The system provides the following major functions: 

- User Registration and Login 

- Online Parking Slot Reservation 

- Slot Allocation 

- QR Code Generation 

- Vehicle Entry and Exit Management 

- Walk-in Parking Management 

- Real-Time Parking Slot Status 

- Virtual Queue Management 

- Dynamic Pricing 

- Monthly and Corporate Pass Management (Planned / Schema-backed)

- Digital Valet Service and Key Dispatch

- Customer Feedback and Loyalty Management (Planned / Schema-backed)

- Violation and Penalty Management 

- Online Payment and Invoice Generation 

- Reports and Analytics Dashboard 

- User and Role Management 

#### **2.3 User Classes and Characteristics** 

|**User**|**Description**|
|---|---|
|Customer|Books parking slots, makes payments, views booking history, downloads invoices,<br>and manages reservations.|
|Parking Operator|Verifies QR/OTP, manages vehicle entry/exit, updates parking slot status, and<br>assists customers.|
|Branch Manager|Manages parking layouts, pricing, reservations, operators, and monitors reports.|
|Super<br>Administrator|Manages users, branches, roles, permissions, system settings, and overall platform<br>administration.|



#### **2.4 Operating Environment** 

|**Component**|**Technology**|
|---|---|
|**Frontend**|React 19 (`^19.2.8`), Vite 8 (`^8.3.0`), HTML5, Vanilla CSS Design System, JavaScript|
|**Backend**|Node.js 24+, Express 5 (`^5.3.0`), `bcrypt` (12 salt rounds), `express-rate-limit`|
|**Database**|NoSQL - MongoDB 8.0+ with Mongoose ODM (`^9.13.6`) & atomic `Counter` sequences _(legacy SQL schemas archived in `database/`)_|
|**Operating System**|Windows / Linux (GitHub Actions `ubuntu-latest` CI)|
|**Browser**|Google Chrome, Microsoft Edge, Mozilla Firefox|
|**APIs & Auth**|REST API (27 endpoints across 5 route modules), JWT (HS256), Google OAuth 2.0 (`google-auth-library`), QR/OTP Pass Engine|
|**Invoice / Report View**|Printable Digital Tax Invoice Modal & JSON Telemetry (Browser Print / Save to PDF)|
|**Testing & CI**|Node.js `node --test` (`backend/test/smoke.test.js`), ESLint 10 + Vite Build, Selenium WebDriver (`tests/selenium/`), GitHub Actions (`mongo:8.0` service)|



#### **2.5 Design and Implementation Constraints** 

- The system shall be completely software-based. 

- **No** IoT sensors, RFID, ANPR cameras, or automated barriers shall be used. 

- Internet connectivity is required. 

- Access shall be **role-based using secure** authentication. 

- The system shall support multiple parking branches. 

#### **2.6 Assumptions and Dependencies** 

   - Users have internet access. 

   - Payment gateway services are available. 

   - Browser camera permission is granted for QR scanning. 

   - Administrators configure parking layouts before reservations begin. 

   - Email services are available for notifications. 

**3. System Features (Specific Requirements)** 

#### **3.1 User Authentication Module** 

**Priority:** High 

#### **Description:** 

This module allows users to securely register, log in, and access the system according to their assigned roles. 

#### **Inputs:** 

- Name 

- Email 

- Mobile Number 

- Password 

- Confirm Password 

- User Role 

#### **Outputs:** 

- User Account 

- Login Confirmation 

- Dashboard Access 

#### **Functional Requirements** 

**FR-3.1.1:** The system shall allow users to register using a valid email address. 

**FR-3.1.2:** The system shall validate password strength before account creation. 

**FR-3.1.3:** The system shall authenticate users using email and password, as well as Google OAuth 2.0 Sign-In (`google-auth-library` verification).

**FR-3.1.4:** The system shall redirect users to their respective dashboards based on their roles and preserve post-login target routes.

**FR-3.1.5:** The system shall enforce IP rate limiting (`10` login attempts per `15` minutes; `5` registrations per `60` minutes) and log authentication events to the immutable audit trail. *(Self-service password reset remains a planned enhancement.)*

#### **3.2 Parking Reservation Module** 

**Priority:** High 

#### **Description:** 

Customers can search available parking lots, select a parking slot, choose the reservation time, and confirm the booking. 

#### **Inputs:** 

- Parking Location 

- Date 

- Time 

- Vehicle Details 

#### **Outputs:** 

- Reservation Confirmation 

- Booking ID 

#### **Functional Requirements** 

**FR-3.2.1:** The system shall display available parking lots. 

**FR-3.2.2:** The system shall allow customers to reserve available parking slots. 

**FR-3.2.3:** The system shall prevent double booking of parking slots. 

**FR-3.2.4:** The system shall generate a unique booking reference. 

#### **3.3 QR Code & Entry Management** 

**Priority:** High 

#### **Description:** 

After successful booking, the system generates a **QR** code or OTP for parking entry. Parking operators verify the QR code or OTP during vehicle entry and exit. 

#### **Inputs:** 

- Booking ID 

- QR Code / OTP 

#### **Outputs:** 

- Entry Confirmation 

- Exit Confirmation 

#### **Functional Requirements** 

**FR-3.3.1:** The system shall generate a unique QR code or OTP after successful payment. 

**FR-3.3.2:** The system shall verify QR codes during vehicle entry. 

**FR-3.3.3:** The system shall update the parking slot status to **Occupied** after successful entry. 

**FR-3.3.4:** The system shall update the parking slot status to **Available** after vehicle exit. 

#### **3.4 Payment & Invoice Module** 

**Priority:** High 

#### **Description:** 

This module allows customers to pay parking fees securely and automatically generates invoices. 

#### **Inputs:** 

- Booking ID 

- Payment Method 

#### **Outputs:** 

- Payment Confirmation 

- Digital Invoice 

#### **Functional Requirements** 

**FR-3.4.1:** The system shall process online payments. 

**FR-3.4.2:** The system shall generate a digital invoice after successful payment. 

**FR-3.4.3:** The system shall maintain payment history. 

#### **3.5 Parking Management Module** 

**Priority:** High 

#### **Description:** 

Managers can create parking layouts, manage parking slots, monitor occupancy, and configure pricing. 

#### **Functional Requirements** 

**FR-3.5.1:** The system shall allow managers to add, edit, and remove parking slots. 

**FR-3.5.2:** The system shall display real-time parking occupancy. 

**FR-3.5.3:** The system shall allow managers to configure parking prices. 

**FR-3.5.4:** The system shall generate parking utilization reports. 

#### **3.6 Virtual Queue Management Module** 

**Priority:** High 

#### **Description:** 

This module manages a virtual waiting queue when all parking slots are occupied. Customers are notified automatically when a parking slot becomes available. 

#### **Inputs:** 

- Customer ID 

- Parking Lot 

- Queue Request 

#### **Outputs:** 

- Queue Position 

- Slot Availability Notification 

#### **Functional Requirements** 

**FR-3.6.1:** The system shall allow customers to join a virtual waiting queue. 

**FR-3.6.2:** The system shall notify customers when a parking slot becomes available. 

**FR-3.6.3:** The system shall automatically remove customers from the queue after successful booking or queue expiry. 

#### **3.7 Digital Valet Service & Key Dispatch** 

**Priority:** Medium 

#### **Description:** 

This module enables operators to manage valet parking digitally by recording key-tag information, physical slot assignments, and handling customer vehicle retrieval requests. 

#### **Functional Requirements** 

**FR-3.7.1:** The system shall assign vehicles to available valet staff. 

**FR-3.7.2:** The system shall record key tag information. 

**FR-3.7.3:** The system shall allow customers to request vehicle retrieval. 

#### **3.8 Violation & Penalty Management** 

**Priority:** High 

#### **Description:** 

This module records parking violations and generates penalties for rule violations such as overstaying and unauthorized parking. 

#### **Functional Requirements** 

**FR-3.8.1:** The system shall record parking violations. 

**FR-3.8.2:** The system shall generate digital penalty invoices. 

**FR-3.8.3:** The system shall allow customers to submit penalty disputes. 

**3.9 Reports & Analytics Module** 

**Priority:** High 

**Description:** 

This module provides operational and financial reports to managers and administrators. 

#### **Functional Requirements** 

**FR-3.9.1:** The system shall generate occupancy reports. 

**FR-3.9.2:** The system shall generate revenue reports. 

**FR-3.9.3:** The system shall display dashboard analytics. 

**FR-3.9.4:** The system shall allow report viewing and printable browser export from the Executive Analytics & Invoice modals. 

### **4. External Interface Requirements** 

#### **4.1 User Interfaces (UI)** 

The system provides a responsive and user-friendly web interface for different users. 

- **Customer Dashboard:** Registration, login, parking search, slot reservation, payment, booking history, and invoice download. 

- **Parking Operator Dashboard:** QR/OTP verification, vehicle entry/exit, slot status updates, and active parking sessions. 

- **Branch Manager Dashboard:** Parking layout management, pricing configuration, reservation monitoring, staff management, and reports. 

- **Super Admin Dashboard:** User management, role management, branch management, system settings, and audit logs. 

#### **4.2 Hardware Interfaces** 

The Smart Commercial Parking Operations System is a **software-only solution** and **does not** require dedicated parking hardware. 

The system may use: 

- Desktop/Laptop 

- Smartphone 

- Standard webcam or mobile camera for QR code scanning 

- Internet connection 

The following hardware is **not required** : 

- RFID Readers 

- IoT Sensors 

- ANPR Cameras 

- Automatic Barrier Gates 

#### **4.3 Software Interfaces** 

The system interacts with the following software components: 

|**Component**|**Purpose**|
|---|---|
|**MongoDB 8.0 + Mongoose ODM**|Primary NoSQL document store, schema validation, partial unique indexes, and atomic counters|
|**Express 5 REST API**|27 RESTful JSON endpoints across auth, bookings, operations, audit logs, and health routes|
|**QR & OTP Pass Engine**|Dynamic entry QR token and 6-digit verification OTP generation/validation|
|**Payment & Invoice Processor**|Simulated Card, UPI, and Net Banking settlement with sequential `INV-XXXXXX` tax invoices|
|**Google Identity Services (GIS)**|OAuth 2.0 ID token verification via `google-auth-library`|
|**JWT (`jsonwebtoken`) & `bcrypt`**|Stateless HS256 session tokens and salted password hashing (12 rounds)|
|**Immutable Audit Logger (`auditLogger.js`)**|Write-ahead audit log persistence for `AUTH`, `BOOKINGS`, `OPERATIONS`, `PAYMENTS`, `VIOLATIONS`, and `SYSTEM` events|



#### **4.4 Communication Interfaces** 

The system uses the following communication protocols: 

- HTTPS for secure communication 

- REST APIs for client-server communication 

- JSON for data exchange 

- TLS for encrypted data transmission 

### **5. Non-Functional Requirements (NFRs)** 

#### **5.1 Performance Requirements** 

- The system shall load pages within **2 seconds** under normal conditions. 

- API response time shall be less than **500 milliseconds** . 

- The system shall support at least **500 concurrent users** . 

- QR verification shall complete within **2 seconds** .  Reports shall be generated within **5 seconds** . 

- **5.2 Reliability & Availability**  The system shall maintain **99% availability** .  Daily database backups shall be performed.  System failures **shall not result** in data loss.  Error messages shall be displayed for invalid operations.  Audit logs shall record **important system** activities. 

#### **5.3 Security Requirements** 

- Passwords shall be securely hashed using **bcrypt** (salt factor 12; 8–72 UTF-8 bytes).
- All production communication shall use **HTTPS/TLS encryption**, with environment-driven CORS (`FRONTEND_URL`) and `20kb` JSON payload limits.
- **JWT** (`HS256`) shall be used for stateless user authentication, paired with IP-based **rate limiting** (`express-rate-limit`).
- **Role-Based Access Control (RBAC)** and per-user ownership checks shall restrict unauthorized cross-user and cross-role access.
- The system shall validate all user inputs using **Mongoose schemas** and parameterized filters to prevent **NoSQL Injection** and **Cross-Site Scripting (XSS)**.
- Security-sensitive operations shall be recorded in the immutable **`AuditLog`** collection (`auditlogs`). 

#### **5.4 Maintainability and Scalability** 

- The system shall follow a modular architecture. 

- Source code shall be well documented. 

- New parking branches can be added without affecting existing operations. 

- Additional features can be integrated with minimal code changes. 

- The system shall support future expansion to multiple locations. 

## **6. Appendix: System, Database & Workflow Diagrams**

Architecture and database models are maintained as visual diagrams and verified implementation artifacts:

- **System Architecture Diagram:** [`docs/images/system-architecture.png`](images/system-architecture.png)
- **Database Architecture Diagram (MongoDB 8.0 / Mongoose):** [`docs/images/db-architecture.png`](images/db-architecture.png)
- **Legacy Relational Schema Reference:** [`database/schema_srs.sql`](../database/schema_srs.sql) and [`database/schema.sql`](../database/schema.sql)

### **Core Booking & Gate Entry Sequence**

```mermaid
sequenceDiagram
    participant C as Customer (React UI)
    participant API as Express 5 REST API
    participant DB as MongoDB 8.0 (Mongoose)
    participant OP as Parking Operator (Gate UI)

    C->>API: POST /api/bookings (JWT + slotId + window)
    API->>DB: Overlap check + create Booking (CONFIRMED)
    DB-->>API: Booking document + atomic booking_id
    API-->>C: Booking confirmation + GET /api/operations/qr/:id (OTP/QR)
    OP->>API: POST /api/operations/entry/verify (Booking ID / OTP)
    API->>DB: Transition CONFIRMED -> ACTIVE, Slot -> OCCUPIED, write AuditLog
    OP->>API: POST /api/operations/exit/verify (Booking ID)
    API->>DB: Transition ACTIVE -> COMPLETED, Slot -> VACANT, write AuditLog
```

## **7. Glossary & Acronyms** 

Define all technical terms, acronyms, and domain-specific vocabulary used in this document. 

|**Acronym**|**Definition**|
|---|---|
|**SRS**|Software Requirements Specification|
|**UML**|Unified Modeling Language|
|**API**|Application Programming Interface|
|**QR Code**|Quick Response Code used for parking verification|
|**OTP**|One-Time Password used for user verification|
|**RBAC**|Role-Based Access Control|
|**JWT**|JSON Web Token used for authentication|
|**CRM**|Customer Relationship Management|
|**AI**|Artificial Intelligence|
|**BI**|Business Intelligence|
|**SCPOS**|Smart Commercial Parking Operations System|
|**REST API**|Representational State Transfer Application Programming Interface|
|**SaaS**|Software as a Service|
|**Dashboard**|Interface used to monitor and manage system activities|



