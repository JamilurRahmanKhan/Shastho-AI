# ShasthoAI — Multi-Role Telemedicine Platform (Patient • Doctor • Pharmacy • Admin)
A full-stack telemedicine platform that brings together **appointments**, **real-time messaging + attachments**, **1:1 WebRTC video calls**, **medical records**, **medication tracking**, a **pharmacy fulfillment panel**, and an **AI Health Assistant** (via a pluggable provider layer).

> **Disclaimer:** This project is for educational/demo purposes and does **not** provide medical advice. Always consult a licensed clinician for diagnosis and treatment.

---

## Highlights (why this project is interesting)

- **Multi-portal RBAC**: Separate experiences for **Patient / Doctor / Pharmacy / Admin** with role-guarded routes and server-side authorization.
- **Realtime messaging**: Thread-based inbox, unread counts, notifications, and **file attachments** via Socket.IO.
- **1:1 WebRTC video calling**: Signaling via Socket.IO with complete call lifecycle (ringing/accepted/rejected/ended + ICE candidate relay).
- **Telemedicine workflows**: Appointment lifecycle (request → accept/reject → schedule → reschedule/cancel) and doctor availability/time-off management.
- **Pharmacy ops**: Inventory + expiry tracking, prescription approval gates, fulfillment status transitions, rider assignment, and analytics dashboards.
- **AI Health Assistant**: Multi-turn chat with optional context injection (records/reports) and guardrails (disclaimer + rate limiting + logging).


---

## ✨ What you can do with ShasthoAI

### Patient portal
- **Firebase Auth onboarding**
- **AI Health Assistant** chat (multi-turn conversations, context injection from reports/records)
- **Book & manage appointments** (request → accept/reject → scheduled, reschedule/cancel)
- **Messaging inbox** (threads, unread counts, attachments)
- **Video calling** with doctors (WebRTC + Socket.IO signaling)
- **My Reports / Cases** (history view; “Ask AI about this case” context injection)
- **Medication management** (add/edit/delete, mark taken)
- **Medical records vault** (upload/download/delete documents)
- **Medical store** experience (products, reviews, cart/checkout, addresses, order history, prescription upload flow)

### Doctor portal
- Dashboard with quick KPIs (today’s schedule, pending requests, unread messages)
- Patient management (list + patient profile)
- Appointment workflow (accept/reject, scheduling views, time-off + availability management)
- Messaging inbox + attachments
- Video calls from threads
- Notifications center

### Pharmacy portal
- Inventory CRUD + filters (in-stock/low/out/expiring/expired), sorting, pagination
- Orders fulfillment workflow (status transitions, prescription approve/reject + reason)
- Prescription review (approve/reject + reason)
- Deliveries module (riders, assignment, delivery status tracking)
- Reports & analytics overview
- “AI-style” operational recommendations (restock/expiry/fulfillment tabs using heuristics)

### Admin console
- **Role requests** approval workflow (doctor/pharmacy/admin upgrades + documents)
- Users directory (search/filter by role; role updates)
- Store order oversight (cancel with user-visible reason)
- Analytics summary dashboard
- Platform settings (branding + feature toggles)

---

## Screenshots 
![Home](docs/screenshots/home.png)
![Dashboard](docs/screenshots/dashboard.png)
![AI Chat](docs/screenshots/ai-chat.png)
![Doctor Panel](docs/screenshots/doctor.png)
![Pharmacy Panel](docs/screenshots/pharmacy.png)
![Admin Panel](docs/screenshots/admin.png)

---

## Tech Stack
**Monorepo**
- **Client:** React + Vite, TailwindCSS, React Router, Firebase (Auth), Socket.IO client, WebRTC
- **Server:** Node.js (ESM) + Express, MongoDB (Mongoose), Firebase Admin (token verification), Socket.IO, Multer (uploads) + storage abstraction
- **Data sources:**
  - **MongoDB** for app domain data (appointments, messages, store orders, inventory, etc.)
  - **Firestore** for role management + role requests (admin/doctor/pharmacy/user)

---

## Architecture (high level)

```mermaid
flowchart LR
  U[User / Patient] -->|React + Firebase Auth| C[Client]
  D[Doctor] -->|React + Firebase Auth| C
  P[Pharmacy] -->|React + Firebase Auth| C
  A[Admin] -->|React + Firebase Auth| C

  C -->|REST /api + Bearer Firebase token| S[Express API]
  C -->|Realtime events| IO[Socket.IO]
  IO <--> S

  S -->|Mongoose| M[(MongoDB)]
  S -->|Firebase Admin| F[Verify Token]
  S -->|Firestore| FS[(Firestore: users/roles/role-requests)]

  S -->|AI Provider abstraction| AI[(LLM / AI API)]
