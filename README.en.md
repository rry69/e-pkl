<p align="center">
  <img src="public/favicon.svg" alt="e-PKL logo" width="84" height="84" />
</p>

<h1 align="center">e-PKL</h1>

<p align="center">
  <strong>Vocational Internship (PKL) management system for Indonesian vocational high schools (SMK).</strong><br />
  Manage students, host companies, placements, geofenced attendance, daily journals, rubric assessments, and official document issuance in one web application.<br />
  Laravel 13 + Inertia + React 19 — free and open source.
</p>

<p align="center">
  <a href="README.md"><strong>Bahasa Indonesia</strong></a>
  &nbsp;·&nbsp;
  <a href="docs/DOKUMENTASI-LENGKAP.md"><strong>Complete Documentation</strong></a>
  &nbsp;·&nbsp;
  <a href="docs/PRD-e-PKL.md">PRD</a>
  &nbsp;·&nbsp;
  <a href="docs/PERMISSIONS.md">Permission Catalog</a>
  &nbsp;·&nbsp;
  <a href="docs/PANDUAN-PENGUJIAN.md">Testing Guide</a>
  &nbsp;·&nbsp;
  <a href="https://github.com/rry69/e-pkl/issues">Report a Bug</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Laravel-13-FF2D20?logo=laravel&amp;logoColor=white" alt="Laravel 13" />
  <img src="https://img.shields.io/badge/Inertia-3-9553E9?logo=inertia&amp;logoColor=white" alt="Inertia 3" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&amp;logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&amp;logoColor=white" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&amp;logoColor=white" alt="Tailwind CSS 4" />
  <img src="https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&amp;logoColor=white" alt="MySQL 8" />
  <img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License: MIT" />
</p>

<p align="center">
  <img src="docs/screenshots/dashboard.png" alt="e-PKL dashboard showing today's attendance, attendance rate, journals and assessments, and student placement distribution" width="100%" />
</p>

---

## What you can do

### Manage PKL placements

Submit student placements, apply teacher approvals, enforce host-company quotas, assign field supervisors, withdraw or complete placements, and perform administrative corrections — all audited.

<p align="center">
  <img src="docs/screenshots/penempatan.png" alt="PKL placements page with status summary, filters, and the student placement list" width="100%" />
</p>

### Review GPS attendance & leave requests

Track geofenced check-in/check-out, review attendance correction requests, and decide student leave/sick requests through a clear approval workflow.

<p align="center">
  <img src="docs/screenshots/absensi.png" alt="Attendance & leave review page with request summary and the attendance correction list" width="100%" />
</p>

### Integrated rubric assessment

Two weighted components (60/40) from field supervisors and supervising teachers across four aspects: discipline, technical skill, responsibility, and attitude. Official admin corrections are written to the audit log.

<p align="center">
  <img src="docs/screenshots/penilaian.png" alt="PKL assessment page with assessment status summary and the student list" width="100%" />
</p>

### Issue official documents & certificates

Issue placement introduction letters, completion certificates, and transcripts with a snapshot of the final grade. Re-issuance creates a new number and version while keeping old documents intact.

<p align="center">
  <img src="docs/screenshots/dokumen.png" alt="PKL documents page with placement filters and per-student document issuance status" width="100%" />
</p>

### Monitor activity logs & security audits

Every important activity is recorded in the audit log with a change summary. In-app notifications are available, and failed notifications can be retried.

<p align="center">
  <img src="docs/screenshots/audit-logs.png" alt="Activity log page showing security audit records and data change history" width="100%" />
</p>

---

## More features

- **Authentication & Access Control:** username-based login, passkeys, two-factor authentication, two-tier rate limiting, security headers, and dynamic role management with Spatie Permission.
- **Analytics Dashboard:** role-tailored metrics, Action Center, and per-role student monitoring.
- **Master Data:** active/archived academic years, departments, classes, students with automated account provisioning, and row-by-row Excel import with failure reporting.
- **Internship Hosts (DUDI):** CRUD, quotas, coordinates, attendance radius, Leaflet map, and location search.
- **Daily Journals:** photo attachments, journal targets, validation/rejection, and supervisor comments.
- **Reporting & Export:** saved filters, Excel/PDF recaps, read-only academic year archives, and data export.
- **Notifications:** in-app notifications and retries for failed notification dispatches.
- **Dedicated Error Pages:** 403, 404, 419, 429, 500, and 503 with recovery guidance.
- **Responsive UI:** mobile-first, light/dark mode, and accessible components.

---

## User Roles

| Role | Primary Responsibilities |
| --- | --- |
| **Admin** | Manage users, roles, master data, placements, assessments, documents, and audit logs |
| **Teacher** | Approve placements, monitor students, review attendance & journals, school-side assessments, issue documents |
| **Industry Mentor** | Monitor students, comment on journals, field assessments |
| **Student** | Apply for placements, GPS attendance, request leave, submit daily journals |

---

## Installation

### Requirements

- PHP 8.3+ with standard Laravel extensions (including `gd`, `intl`, `zip`, `pdo_mysql`)
- Composer 2
- Node.js 20+ and npm
- MySQL 8 or MariaDB
- HTTPS in production environments (required for attendance geolocation)

### Clone & install dependencies

```bash
git clone https://github.com/rry69/e-pkl.git
cd e-pkl

composer install
npm install
cp .env.example .env
php artisan key:generate
```

Configure your database connection in `.env`, then create the database:

```sql
CREATE DATABASE e_pkl CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Run migrations and seeders:

```bash
php artisan migrate --seed
```

In the `local` environment, seeders create initial data: admin `harry` / `harry123`, an active academic year, departments, classes, and demo host companies. Demo data is never created in production.

For production, create the first admin interactively:

```bash
php artisan pkl:admin
```

### Run the application

Development mode:

```bash
composer dev
```

Or run them separately:

```bash
php artisan serve
npm run dev
```

Build production assets:

```bash
npm run build
```

---

## Tech Stack

- **Backend:** Laravel 13, Inertia Laravel 3, Laravel Fortify, Spatie Permission, Laravel Excel, DomPDF
- **Frontend:** React 19, Inertia React 3, TypeScript, Tailwind CSS v4, Radix UI, Recharts, Leaflet
- **Database:** MySQL 8 / MariaDB
- **Build:** Vite+ (`vp`), Wayfinder

---

## Testing & Code Checks

```bash
php artisan test      # PHP test suite
npx tsc --noEmit      # TypeScript type check
./vendor/bin/pint     # PHP formatting
npm run build         # production asset build
```

---

## Deployment

1. Build assets in your build environment: `npm ci && npm run build`.
2. Point the web server document root to `public/`.
3. Copy `.env`, set `APP_ENV=production`, `APP_DEBUG=false`, database credentials, and an HTTPS `APP_URL`.
4. Run:

```bash
php artisan migrate --force
php artisan config:cache
php artisan route:cache
php artisan view:cache
```

5. Enable the scheduler to run every minute:

```cron
* * * * * cd /path/to/e-pkl && php artisan schedule:run >> /dev/null 2>&1
```

The scheduler retries failed notifications every 15 minutes (`pkl:retry-failed-notifications`). Make sure HTTPS is enabled for location-based attendance.

---

## Project Structure

```text
app/                # Controllers, models, requests, middleware, providers
bootstrap/          # Application bootstrap & exception handling
config/             # Laravel configuration
database/           # Migrations, seeders, factories
docs/               # PRD, permission catalog, testing guide
lang/               # Translation messages
public/build/       # Compiled production assets
resources/js/       # React/Inertia pages & components
resources/views/    # Blade & PDF templates
routes/             # Web, console, and settings routes
tests/              # Feature & unit tests
```

---

## Documentation

- [Complete System Documentation](docs/DOKUMENTASI-LENGKAP.md) — comprehensive guide covering architecture, 52 database migrations, 37 permissions catalog, end-to-end features, calculation formulas (Haversine & attendance metrics), seeders, and deployment runbooks (in Indonesian)
- [e-PKL PRD](docs/PRD-e-PKL.md) — product requirements and scope (in Indonesian)
- [Permission Catalog](docs/PERMISSIONS.md) — permission list per role
- [Testing Guide](docs/PANDUAN-PENGUJIAN.md) — test scenarios for authentication and access control
- [Document Template Contract](docs/superpowers/specs/2026-12-05-document-template-contract.md) — PDF document format
- [Staging Deployment Runbook](docs/staging-deployment.md) — guide for hosting without Redis

---

## Contributing

Code contributions, documentation fixes, and issue reports are very welcome! Please read the [Contributing Guide](CONTRIBUTING.md) for our branching model, coding standards, and testing checklist before opening a Pull Request.

---

## Security

- Login is protected by per account+IP and per IP rate limiting, security headers, and authentication audit logging.
- Authorization is enforced server-side via Spatie permissions; input validation happens in Form Requests.
- Credentials and sensitive configuration live in `.env` and are never committed.
- Please report vulnerabilities privately via GitHub Security Advisories.

---

## License

Released under the [MIT License](https://opensource.org/licenses/MIT).
