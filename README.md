# Misbar — منصة جمع البيانات

Express + EJS migration of the Misbar data ingestion platform (from ASP.NET Core 8).

---

## English — Setup

### Prerequisites

- Node.js 18 or later
- PostgreSQL database

### Installation

```bash
cd misbar-node
cp .env.example .env
# Edit .env with your database URL, session secret, and admin accounts
npm install
```

### Database migration

```bash
npm run migrate
```

### Run

```bash
# Development (auto-restart on file changes)
npm run dev

# Production
npm start
```

The server listens on `PORT` (default **5126**). Health check: `GET /health`.

### Static assets

- `public/form-linker.js` — client script for landing-page form submission
- `public/landing.html` — marketing landing page
- `public/test-landing.html` — local test form

### App data

Runtime JSON files (`flex-schema.json`, `allowed-origins.json`) are stored in `App_Data/` and are gitignored.

---

## العربية — الإعداد

### المتطلبات

- Node.js 18 أو أحدث
- قاعدة بيانات PostgreSQL

### التثبيت

```bash
cd misbar-node
cp .env.example .env
# عدّل ملف .env: رابط قاعدة البيانات، مفتاح الجلسة، وحسابات المسؤولين
npm install
```

### ترحيل قاعدة البيانات

```bash
npm run migrate
```

### التشغيل

```bash
# التطوير (إعادة تشغيل تلقائية عند تغيير الملفات)
npm run dev

# الإنتاج
npm start
```

يستمع الخادم على المنفذ `PORT` (الافتراضي **5126**). فحص الصحة: `GET /health`.

### الملفات الثابتة

- `public/form-linker.js` — سكربت ربط نماذج صفحات الهبوط
- `public/landing.html` — صفحة الهبوط التعريفية
- `public/test-landing.html` — نموذج تجريبي

### بيانات التطبيق

ملفات JSON وقت التشغيل (`flex-schema.json`، `allowed-origins.json`) تُخزَّن في `App_Data/` ولا تُرفع إلى Git.
