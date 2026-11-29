# AcadTrack: Academic Assignment and Deadline Management System

AcadTrack is a web app-based system for students, professors and administrators to manage announcements, deadlines, class materials and attendance in one place.

## Features

- **Sign in with Google** using school (`@usc.edu.ph`) accounts; admin uses email + password
- **Home**: a dashboard with today's schedule, attendance rate, latest notifications and new materials; professors see their classes, students, pending invites and recent posts
- **Classes**: professors create a class by pasting their class list straight from Excel, Google Sheets or the portal, or uploading a CSV, Markdown or text file (a CSV template is on the New class screen). The course code, group, schedule and room are filled in when they're in the list, and the professor checks the details and student emails before creating it. They can also skip the list and add students later, then edit or delete it, and add or remove students; students without an account yet stay pending and are added on their first sign-in. Students can also enter the join code; the professor approves or declines each request (or approves all at once)
- **Classes before the professor joins**: students can add a class themselves (or from their study load) and use it for attendance and deadlines right away. When the professor creates the same course and group, those students show up as join requests, and a student who adds a class the professor already made is asked to join it automatically
- **Attendance**: students upload their study load (text or screenshot) to set their class schedule, then sign Present, Absent, Excused or No Class from the start of class until 11:59 PM that day, with a 15-minute reminder before class and an attendance tracker
- **Absence warnings**: each class has an absence limit (set by the professor, or 20% of an 18-week term by default). Students see how many absences they have left, and get a warning when they're two away from being dropped
- **Study materials**: professors add, edit and delete files or links per class
- **Deadlines**: professors post deadlines to a class; students see them alongside their own (quizzes, projects, anything) and tick them off. Everything due within two days triggers a reminder in the app and a digest email (students can turn email off on Profile). The server checks every 15 minutes
- **Weekly check-in**: every Monday students get a short check-in: how last week went (with how many deadlines they finished), what's due this week, their top priority, and anything they're worried about. It shows on Home and Deadlines until it's done, and past weeks are kept
- **Install as an app (PWA)**: AcadTrack can be installed to the home screen and opens like an app, with the main screens cached for slow connections. On Profile, users turn on phone notifications, so reminders, absence warnings and class updates arrive even when the app is closed (on iPhone, add it to the Home Screen first)
- **Analytics** (admin): daily, weekly and monthly active users, reminders sent (and how many by email), classes created by professors and by students, and deadlines added, with charts for the last 7, 30 or 90 days and a CSV export
- **School settings** (admin): school name, allowed email domain, the rule that decides who is a Student on first Google sign-in (with presets, a custom pattern and a tester), and the default absence limit. Nothing is hardcoded to one university
- **Privacy notice and consent**: the first time anyone signs in, they see a short summary of what AcadTrack keeps, why, and who can see it, and must agree before using the app (in line with the Data Privacy Act of 2012, RA 10173). The full notice is at `/privacy`, and anyone can download their own data from Profile
- **Notifications** for new assignments, updates, deadlines, materials and upcoming classes

## Planned

- **Announcements**: professors post announcements to their classes
- **Email invites**: students on a professor's class list who don't have an AcadTrack account yet get an email with the class and join code; after signing in with Google they accept the class without typing the code

## Technology Stack

| Layer | Technology |
|---|---|
| Server | Node.js, Express |
| Database | PostgreSQL (`pg`) |
| Login | Google Identity Services, `google-auth-library`, `express-session` + `connect-pg-simple`, `bcryptjs` |
| Frontend | HTML, CSS, JavaScript (`public/`) |
| Screenshot reading | Tesseract.js (in the browser) |
| App install and push | Web app manifest, service worker, `web-push` |

## Project Structure

```text
acadtrack/
├── server.js              application entry point
├── config/setup.js        creates tables, first admin, demo class
├── db/schema.sql          database tables
├── routes/api.js          API routes
├── controllers/           route and business logic
├── models/                data access layer (all SQL)
├── middleware/auth.js     login and role checks
├── utils/                 time, errors, reminders
├── public/                frontend (index.html, app.js, styles.css)
├── .env.example           settings template
└── package.json
```

## Running Locally

1. Install [Node.js](https://nodejs.org/) 18 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env` and fill in the values (see below).
4. Run `npm start` and open `http://localhost:3000`.

The tables are created automatically on the first start.

## Settings (`.env`)

| Setting | What it is |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string (e.g. from Neon) |
| `SESSION_SECRET` | Any long random text; keeps logins secure |
| `GOOGLE_CLIENT_ID` | OAuth Client ID from Google Cloud |
| `ALLOWED_DOMAIN`, `SCHOOL_NAME` | Starting school email domain and name (default `usc.edu.ph`, University of San Carlos); change them later on the School page |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Admin account, created on first start; use **Forgot password?** to change it later |
| `BREVO_API_KEY`, `MAIL_FROM` | [Brevo](https://www.brevo.com/) API key and a verified sender email, used to send password reset links. If not set, the link is printed in the server log |
| `APP_URL` | Public site address used in reset links (e.g. `https://acadtrack-db30.onrender.com`) |
| `ABSENCE_LIMIT_PERCENT`, `TERM_WEEKS` | Starting default absence limit (default `20` percent of `18` weeks); change it later on the School page |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Optional keys for phone notifications. If not set, AcadTrack makes a pair on first start and keeps it in the database |
| `PRIVACY_CONTACT` | Email shown on the privacy notice for data requests (defaults to `MAIL_FROM`) |
| `DEMO_MODE` | `true` adds DEMO 101 for testing attendance |
| `NODE_ENV` | `production` on the live server |

## Accounts

- **Admin** logs in with email + password and manages users.
- **Professors** must be added by the admin (Users → Add user → Teacher) with a password. They can sign in with that email and password, or with Google.
- **Students** can be added by the admin the same way, or just sign in with Google. On first sign-in, an account on the school domain becomes a Student if its email matches the student rule on the School page (by default, ID-number emails like `22100001@usc.edu.ph`), otherwise a Professor.
- The admin can set a new password for any professor or student with **Set password** on the Users page.
- Anyone with a password can use **Forgot password?** on the sign-in page to get a reset link by email (valid for 30 minutes).

## Contributors


**AcadTrack Development Team**

| Role | Team Member |
|---|---|
| Project Leader | Nicezel Jamero |
| Assistant Project Leader | Joseff Paclibar |
| Recorder | Jeil Ian Ouano |
| Librarian | Jeric Tan |
| Configuration Manager | Jeric Tan |
| Business Analyst | Jeil Ian Ouano |
| Designer | David Anthony Yap |
| Developer | Joseff Paclibar |
| Tester | David Anthony Yap |

---

*AcadTrack — Stay organized. Track your tasks. Meet your deadlines.*
