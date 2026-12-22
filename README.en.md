# e-PKL

[Bahasa Indonesia](README.md) | **English**

A comprehensive **Vocational Internship Management System (PKL)** designed for Indonesian vocational high schools (SMK) — streamlining student data, host companies (DUDI), placements, geofenced attendance, daily journals, rubric-based assessments, and official document issuance within a unified web platform.

![Laravel](https://img.shields.io/badge/Laravel-13-FF2D20?logo=laravel&logoColor=white)
![Inertia](https://img.shields.io/badge/Inertia-3-9553E9?logo=inertia&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&logoColor=white)

## User Interface

|         Analytics Dashboard & Monitoring         |          Internship Placement Management           |
| :----------------------------------------------: | :------------------------------------------------: |
| ![Dashboard PKL](docs/screenshots/dashboard.png) | ![Penempatan PKL](docs/screenshots/penempatan.png) |
|      **Attendance Review & Leave Requests**      |          **Integrated Rubric Assessment**          |
| ![Review Absensi](docs/screenshots/absensi.png)  |  ![Penilaian PKL](docs/screenshots/penilaian.png)  |
|      **Official Documents & Certificates**       |        **Activity Logs & Security Audits**         |
|   ![Dokumen PKL](docs/screenshots/dokumen.png)   |   ![Audit Log](docs/screenshots/audit-logs.png)    |

## Features

- **Authentication & Access Control** — Username-based authentication, WebAuthn passkeys, two-factor authentication, two-tier login rate limiting, security headers, and dynamic role permissions via Spatie Permission.
- **Analytics Dashboard** — Role-tailored metrics, cumulative school statistics, Action Center, and real-time student activity tracking.
- **Master Data Management** — Active/archived academic years, departments/vocational majors, classes, automated student account provisioning, and row-by-row Excel import with detailed failure reporting.
- **Internship Hosts (DUDI)** — Comprehensive partner directory, student quotas, geolocation coordinates, attendance radius geofencing, Leaflet map picker, and live location search.
- **Placement Management** — Student placement requests, teacher approvals, authoritative quota enforcement, industry mentor assignments, status lifecycle (in-progress, withdrawn, completed), and administrative corrections.
- **Geofenced GPS Attendance** — Radius-based check-in/check-out with GPS tolerance, leave application workflow, attendance corrections, and supervisor approval logs.
- **Daily Activity Journals** — Photographic documentation, daily learning targets, supervisor validation/rejection flows, and mentor feedback threads.
- **Rubric-Based Assessments** — Dual-component 60/40 weighted grading system (industry mentors and supervising teachers) across four core competencies: discipline, technical skill, responsibility, and attitude, with immutable audit logging for admin corrections.
- **Reporting & Data Export** — Saved filter presets, scheduled Excel/PDF reports, read-only academic year archives, and data export pipelines.
- **Official PDF Generation** — Placement introduction letters, completion certificates, and transcripts featuring final score snapshots and reproducible re-issuance.
- **Audit Logs & In-App Notifications** — Automated audit trails for critical business events, real-time in-app alerts, and resilient outbox retries for failed dispatches.
- **Dedicated Error Pages** — Institutional error views for HTTP 403, 404, 419, 429, 500, and 503 with user recovery guidance.
- **Responsive & Accessible UI** — Mobile-first architecture, light/dark theme toggle, semantic tokens, and ARIA-compliant primitives.

## User Roles

| Role                                   | Primary Responsibilities                                                                                                              |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| **Admin**                              | User administration, roles & permissions, master records, placements, final grade approvals, document issuance, and security audits   |
| **Teacher (Supervising Teacher)**      | Placement review & approval, student progress tracking, attendance & journal validation, school-side assessments, and letter issuance |
| **Industry Mentor (Field Supervisor)** | On-site daily attendance monitoring, journal feedback, and field performance evaluations                                              |
| **Student (Intern)**                   | Placement applications, geofenced GPS check-in/out, leave requests, and daily journal submissions                                     |

## Tech Stack

- **Backend:** Laravel 13, Inertia Laravel 3, Laravel Fortify, Spatie Permission, Laravel Excel, DomPDF
- **Frontend:** React 19, Inertia React 3, TypeScript, Tailwind CSS v4, Radix UI, Recharts, Leaflet
- **Database:** MySQL 8 / MariaDB
- **Tooling & Build:** Vite+ (`vp`), Wayfinder

## System Requirements

- PHP 8.3+ with standard Laravel extensions (`gd`, `intl`, `zip`, `pdo_mysql`)
- Composer 2
- Node.js 20+ and npm
- MySQL 8 or MariaDB
- HTTPS in production environments (mandatory for browser geolocation attendance)

## Installation

```bash
git clone https://github.com/rry69/e-pkl.git
cd e-pkl

composer install
npm install
cp .env.example .env
php artisan key:generate
```

Configure your database credentials in `.env`, then create the database:

```sql
CREATE DATABASE e_pkl CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Run database migrations and seeders:

```bash
php artisan migrate --seed
```

In `local` environment, seeders populate demo records: admin (`harry` / `harry123`), active academic year, majors, classes, and dummy host companies. Demo seeds are never run in production.

For production, create the initial administrative account interactively:

```bash
php artisan pkl:admin
```

## Running the Application

Development mode:

```bash
composer dev
```

Alternatively, run backend and frontend workers separately:

```bash
php artisan serve
npm run dev
```

Compile production assets:

```bash
npm run build
```

## Testing & Quality Assurance

```bash
php artisan test      # PHP test suite (Pest / PHPUnit)
npx tsc --noEmit      # TypeScript static type check
./vendor/bin/pint     # PHP code style linter & fixer
npm run build         # Production asset compilation
```

## Deployment

1. Compile frontend assets in your CI/CD build step: `npm ci && npm run build`.
2. Configure your web server document root to point to the `public/` directory.
3. Prepare production `.env` with `APP_ENV=production`, `APP_DEBUG=false`, database credentials, and HTTPS `APP_URL`.
4. Execute optimization routines:

```bash
php artisan migrate --force
php artisan config:cache
php artisan route:cache
php artisan view:cache
```

5. Set up the background scheduler cron job (runs every minute):

```cron
* * * * * cd /path/to/e-pkl && php artisan schedule:run >> /dev/null 2>&1
```

The scheduler automatically executes background routines such as notification retry dispatches every 15 minutes (`pkl:retry-failed-notifications`). Ensure HTTPS is enabled to allow GPS coordinate capture.

## Project Structure

```text
app/                # Controllers, models, requests, middleware, providers
bootstrap/          # Application bootstrap & custom exception handlers
config/             # Laravel application configurations
database/           # Migrations, seeders, model factories
docs/               # PRD, permission catalog, testing scenarios
lang/               # Localization message catalogs
public/build/       # Compiled frontend production assets
resources/js/       # React/Inertia pages, components, hooks, types
resources/views/    # Blade layouts & DomPDF document templates
routes/             # Web, console, and settings route definitions
tests/              # Feature and unit test suites
```

## Documentation

- [PRD e-PKL](docs/PRD-e-PKL.md) — Product requirements and project scope (in Indonesian)
- [Permission Catalog](docs/PERMISSIONS.md) — Exhaustive permission matrix across all roles
- [Testing Guide](docs/PANDUAN-PENGUJIAN.md) — Authentication and role authorization test scenarios
- [Document Template Contract](docs/superpowers/specs/2026-12-05-document-template-contract.md) — Specifications for PDF templates and layouts

## Contributing

Contributions, bug reports, and suggestions are welcome! Please check the [Contributing Guide](CONTRIBUTING.md) to learn about our branching model, coding conventions, and pull request checklist.

## Security

- Authentication flows are fortified with dual-layer rate limiting per account+IP and per IP, security response headers, and audit trails.
- Server-side authorization is strictly enforced via Spatie permissions; all inputs are validated through dedicated Form Requests.
- Sensitive environment variables are kept in `.env` and excluded from version control.
- To report a security vulnerability, please submit a report privately via [GitHub Security Advisories](https://github.com/rry69/e-pkl/security/advisories).

## License

Released under the [MIT License](https://opensource.org/licenses/MIT).
