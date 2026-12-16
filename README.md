# 🩸 Blood Donor & Emergency Management System (BDEMS)

A comprehensive, full-stack, real-time **Blood Donor & Emergency Management Web Application** designed to connect voluntary blood donors, patients requiring urgent transfusions, licensed blood banks, and emergency medical teams.

---

## 🛠️ Mandatory Technology Stack Compliance

This application was engineered **strictly** adhering to the required technology stack without any prohibited frameworks:

- **Frontend**:
  - HTML5 & CSS3
  - Bootstrap 5 (Responsive Layout, Modals, Forms, Alerts, Toasts)
  - JavaScript
  - AngularJS 1.8.x (Two-way data binding, dynamic controllers, SPA state routing, custom filters & HTTP interceptors)
  - Leaflet.js (OpenStreetMap Interactive Camps Geolocation)
  - Chart.js (Real-time Blood Stock & Donor Demographic analytics)
  - *No React, No Next.js, No Vue.js, No Tailwind CSS*

- **Backend**:
  - Node.js
  - Express.js
  - RESTful API Architecture
  - Morgan (Logging) & CORS
  - *No Python, No Django, No PHP, No Laravel, No Java Spring*

- **Database & ODM**:
  - MongoDB (Community / Atlas / Embedded MongoDB Memory Server fallback)
  - Mongoose ODM (Schemas, Model validations, Compound Indexes, Virtuals, Pre-save hooks, Relationships & Populates)
  - *No MySQL, No PostgreSQL, No Firebase, No non-Mongo databases*

- **Authentication & Security**:
  - JSON Web Tokens (JWT) for stateless session authentication
  - `bcryptjs` for salted password hashing
  - Role-Based Access Control (RBAC): `donor`, `recipient`, `hospital`, `admin`

---

## 🚀 Key Features

1. **🚨 Real-Time Emergency SOS & Smart Donor Matching**:
   - Post emergency blood requests with urgency levels (*Critical - Immediate SOS*, *Urgent*, *Normal*).
   - Smart compatibility algorithm matches donors by scientific ABO/Rh matrix (e.g. O- universal donor, AB+ universal recipient) and geo-location.
   - Real-time in-app notification dispatch to all matching donors.
   - Donor response workflow (*Accept SOS* / *Decline* / *Call Requester*).

2. **🏥 Blood Bank Inventory & Expiry Tracker**:
   - Stock breakdown by blood group and component (*Whole Blood*, *PRBC*, *Platelets*, *FFP*).
   - Real-time low-stock threshold alerts (< 5 units) with visual gauge meters.
   - Hospital / Staff controls to add/deduct batches and log expiry dates.

3. **🏕️ Donation Camps & Mobile Drives**:
   - Schedule community blood donation drives and mobile collection vans.
   - Interactive Leaflet.js map with clickable venue pins.
   - Time slot reservation system for donors.

4. **📋 Medical Eligibility Self-Assessment Calculator**:
   - Interactive pre-donation screening checklist (Age, Weight, Donation intervals, Tattoos/piercings, Medications, Chronic history).
   - Instant medical recommendation and deferral explanation.

5. **🎖️ Donor Recognition & Digital Appreciation Certificates**:
   - Automatic issue of unique verified certificates (e.g., `BDEMS-2025-XXXXXX`).
   - Printable / PDF-ready appreciation certificate viewer with verification lookup.
   - Gamified donor badges (*Newbie Donor*, *Bronze Life Saver*, *Silver Hero*, *Gold Guardian*, *Platinum Legend*) and Leaderboard.

6. **🛡️ Super Admin Control Panel**:
   - Live system metrics (Total donors, Active emergencies, Units collected, Lives saved).
   - Visual inventory and demographic charts powered by Chart.js.
   - User directory management (Activate / Deactivate accounts, verify hospital licenses).
   - Broadcast system-wide emergency red alerts to all registered users.

---

## 🔑 Demo User Accounts (Pre-Seeded)

For immediate testing, use the **Quick 1-Click Demo Logins** bar at the top of the app, or log in manually with the following credentials:

| Role | Email | Password | Details |
| :--- | :--- | :--- | :--- |
| **Super Admin** | `admin@bloodcare.org` | `Admin@123` | Full system governance, KPIs & broadcasts |
| **Hospital Staff** | `cityhospital@bloodcare.org` | `Hospital@123` | Metro Apex Blood Center inventory management |
| **O- Donor (Universal)** | `sarah.connor@gmail.com` | `Donor@123` | Gold Guardian (8 donations, O-Negative) |
| **O+ Donor** | `john.doe@gmail.com` | `Donor@123` | Gold Guardian (5 donations, O-Positive) |
| **A+ Donor** | `rahul.sharma@gmail.com` | `Donor@123` | Bronze Life Saver (2 donations, A-Positive) |
| **Patient Requester** | `mark.requester@gmail.com` | `User@123` | Recipient with active emergency requests |

---

## 💻 Installation & Setup Instructions

### 1. Prerequisites
- **Node.js** (v18 or higher)
- **npm** (v9 or higher)

### 2. Clone / Open Project
```bash
cd "c:\Users\HP\Desktop\Web Mini Project"
```

### 3. Install Dependencies
```bash
npm install
```

### 4. Configuration (`.env`)
The `.env` file is pre-configured with default settings:
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/blood_donor_emergency_db
JWT_SECRET=super_secret_blood_donor_jwt_key_2025_secure_token
JWT_EXPIRES_IN=7d
ENABLE_IN_MEMORY_DB=true
```

> **Note on MongoDB**: If a local MongoDB server or MongoDB Atlas URI is detected, Mongoose connects to it directly. If no local MongoDB is running, the app automatically boots an embedded MongoDB Memory Server for zero-setup execution!

### 5. Run the Application
```bash
npm start
```

Open your browser and navigate to:
```
http://localhost:5000
```

---

## 📡 RESTful API Endpoints Summary

### Authentication (`/api/auth`)
- `POST /api/auth/register` - Register donor, hospital or recipient
- `POST /api/auth/login` - Authenticate user & get JWT
- `GET /api/auth/me` - Get current user profile (Protected)
- `PUT /api/auth/profile` - Update user details (Protected)
- `PUT /api/auth/change-password` - Change password (Protected)

### Donors (`/api/donors`)
- `GET /api/donors` - Search donors with ABO/Rh and city filters
- `GET /api/donors/leaderboard` - Top donors leaderboard
- `GET /api/donors/certificate/:certId` - Lookup appreciation certificate
- `GET /api/donors/my/donations` - Get donor history & certificates (Protected)
- `PATCH /api/donors/availability` - Toggle donation availability (Protected)
- `POST /api/donors/eligibility-check` - Run medical assessment

### Emergency Requests (`/api/requests`)
- `POST /api/requests` - Create SOS blood request & notify compatible donors (Protected)
- `GET /api/requests` - List active requests with filters
- `GET /api/requests/:id` - Full request case details & matched donors
- `POST /api/requests/:id/respond` - Donor accepts/declines SOS (Protected)
- `POST /api/requests/:id/fulfill` - Record donation fulfillment & issue certificate (Protected)
- `POST /api/requests/:id/broadcast` - Re-broadcast emergency red alert (Protected)

### Blood Banks & Inventory (`/api/blood-banks`)
- `GET /api/blood-banks` - Directory of blood banks
- `GET /api/blood-banks/:id` - Blood bank details & full inventory
- `GET /api/blood-banks/inventory/summary` - Consolidated blood group stock summary
- `POST /api/blood-banks/:id/inventory/adjust` - Adjust units (+/-) (Protected)

### Donation Camps (`/api/camps`)
- `GET /api/camps` - List upcoming drives
- `POST /api/camps` - Schedule a new camp (Hospital/Admin)
- `POST /api/camps/:id/register` - Book donation slot (Protected)

### Super Admin (`/api/admin`)
- `GET /api/admin/stats` - Platform KPIs, inventory & demographic stats
- `GET /api/admin/users` - User directory with role filters
- `PATCH /api/admin/users/:id/status` - Toggle user active/disabled
- `PATCH /api/admin/users/:id/verify` - Verify user/hospital
- `POST /api/admin/broadcast` - Dispatch system-wide alert

---

## 🏛️ Project Directory Structure

```
Web Mini Project/
├── package.json               # Dependencies & scripts
├── server.js                  # Express app entry & static serving
├── .env                       # Environment configuration
├── config/
│   └── db.js                  # MongoDB / Mongoose connection manager
├── models/
│   ├── User.js                # Donor, Hospital, Recipient, Admin schemas
│   ├── BloodRequest.js        # Emergency requests & SOS matching
│   ├── BloodBank.js           # Blood bank facility schema
│   ├── Inventory.js           # Stock units, batches & threshold alerts
│   ├── Camp.js                # Donation drives & slot bookings
│   ├── Notification.js        # System & SOS notifications
│   └── DonationRecord.js      # Transfusion history & certificates
├── middleware/
│   ├── auth.js                # JWT verification & RBAC authorization
│   └── errorHandler.js        # Central error handler
├── controllers/
│   ├── authController.js
│   ├── donorController.js
│   ├── requestController.js
│   ├── bloodBankController.js
│   ├── campController.js
│   ├── adminController.js
│   └── notificationController.js
├── routes/
│   ├── authRoutes.js
│   ├── donorRoutes.js
│   ├── requestRoutes.js
│   ├── bloodBankRoutes.js
│   ├── campRoutes.js
│   ├── adminRoutes.js
│   └── notificationRoutes.js
├── utils/
│   ├── bloodCompatibility.js   # ABO/Rh compatibility matrices
│   └── seedData.js            # Realistic test data seeder
└── public/                    # Frontend Client Application
    ├── index.html             # Master SPA Container (AngularJS 1.8 + Bootstrap 5)
    ├── css/
    │   └── style.css          # Medical Crimson Theme
    ├── js/
    │   ├── app.js             # AngularJS Module & Interceptors
    │   ├── services/
    │   │   ├── apiService.js
    │   │   └── authService.js
    │   └── controllers/
    │       ├── MainController.js
    │       ├── DonorController.js
    │       ├── RequestController.js
    │       ├── HospitalController.js
    │       ├── CampController.js
    │       ├── AdminController.js
    │       └── AuthController.js
    └── partials/
        ├── home.html
        ├── donors.html
        ├── emergency-request.html
        ├── request-tracker.html
        ├── blood-bank.html
        ├── camps.html
        ├── eligibility-quiz.html
        ├── donor-certificate.html
        ├── dashboard-donor.html
        ├── dashboard-recipient.html
        ├── dashboard-hospital.html
        ├── dashboard-admin.html
        ├── login.html
        ├── register.html
        └── profile.html
```
