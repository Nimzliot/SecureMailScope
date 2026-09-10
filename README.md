# 🛡️ SecureMailScope

**AI-Assisted Cryptographic Security Posture Assessment for Email Communications**

![Next.js 15](https://img.shields.io/badge/Next.js-15-black?style=for-the-badge&logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?style=for-the-badge&logo=typescript)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-green?style=for-the-badge&logo=supabase)
![Google Gemini](https://img.shields.io/badge/Gemini_AI-1.5_Flash-purple?style=for-the-badge&logo=google)
![License](https://img.shields.io/badge/License-MIT-brightgreen?style=for-the-badge)

---

## 🌟 Overview

**SecureMailScope** is a full-stack, enterprise-grade cybersecurity SaaS application designed to audit, score, and remediate domain email security postures in real-time.

It executes a deterministic **7-Protocol Verification Suite** across DNS records, socket connections, and encryption standards, paired with a **Google Gemini AI Assistant** that provides grounded remediation guidance and executive security reports.

---

## ✨ Key Features

### 1. 🛡️ Deterministic 7-Layer Protocol Security Engine
Executes parallel real-time network and DNS queries across:
- **SPF (Sender Policy Framework)** — Validates authorized IP mechanisms, qualifiers (`-all`, `~all`), and detects 10-lookup depth overflows.
- **DKIM (DomainKeys Identified Mail)** — Inspects selector TXT records and validates 2048-bit vs 1024-bit RSA key strength.
- **DMARC (Domain-based Message Authentication)** — Verifies policy enforcement (`p=reject`, `p=quarantine`, `p=none`), alignment, and reporting endpoints.
- **TLS / SSL Handshake** — Probes live HTTPS sockets for TLS 1.3/1.2 protocol compliance, cipher strength, and certificate validity.
- **MTA-STS (Strict Transport Security)** — Verifies DNS record & HTTPS policy file hosted at `mta-sts.domain/.well-known/mta-sts.txt`.
- **TLS-RPT (SMTP TLS Reporting)** — Checks telemetry reporting destinations for encrypted transport failures.
- **DNSSEC (DNS Security Extensions)** — Probes DNS-over-HTTPS (DoH) AD flags for RRSIG and DNSKEY protection against cache poisoning.

### 2. 🤖 Product-Connected AI Assistant (Google Gemini)
- **Floating AI Doubt Drawer**: Accessible on every page for instant protocol Q&A and security doubts.
- **Live Portfolio Context**: Auto-reads your scanned domain assessments, risk levels, and findings to give grounded advice.
- **One-Click Action Chips**: Fast questions like *"Summarize my last scan"*, *"Which domain is weakest?"*, and *"Top priority fixes"*.

### 3. 📄 Executive PDF Reports & Direct Email Dispatch
- **Native Vector PDF Export**: Generates publication-ready PDF audit reports (`SecureMailScope_Report_[domain].pdf`).
- **SMTP Email Dispatch**: Emails security reports directly to logged-in users via Gmail SMTP or custom transport.
- **Database Tracking**: All generated reports are logged in Supabase database tables (`reports` & `ai_reports`).

### 4. 🔒 Enterprise Security & Row Level Security (RLS)
- Multi-tenant data isolation using PostgreSQL Row Level Security (`auth.uid() = user_id`).
- Rate limiting on API routes (15 scans/min, 20 AI queries/min).
- HTTP Security Headers (HSTS, Clickjacking, MIME-sniffing, XSS protection).
- Server-side secret key isolation (API keys never exposed to client).

---

## 🛠️ Technology Stack

- **Frontend**: Next.js 16 (App Router), TypeScript, Tailwind CSS v4, Lucide Icons, Recharts
- **Backend & API**: Next.js Server API Routes, Node.js DNS & TLS Socket Probes
- **Database & Auth**: Supabase PostgreSQL with Row Level Security (RLS) & Auth SSR Middleware
- **Artificial Intelligence**: Google Gemini 1.5 Flash AI SDK (`@google/generative-ai`)
- **PDF & Email**: jsPDF, html2canvas, Nodemailer SMTP

---

## 🚀 Quick Start Guide

### Prerequisites
- Node.js 18+ installed
- A Supabase account & project
- A Google Gemini API key

### 1. Clone & Install
```bash
git clone <repository-url>
cd securemailscope
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env.local` and add your keys:
```bash
cp .env.example .env.local
```

### 3. Setup Database Schema
Paste the contents of `supabase/migrations/001_initial_schema.sql` into your [Supabase SQL Editor](https://supabase.com/dashboard) and click **Run**.

### 4. Run Development Server
```bash
npm run dev
```
Open **`http://localhost:3000`** in your browser.

---

## 📁 Repository Architecture

```
securemailscope/
├── app/
│   ├── (authenticated)/         # Protected SaaS Dashboard Routes
│   │   ├── dashboard/           # Posture overview, score gauge, recent scans
│   │   ├── scan/                # Live scanning form & animated engine UI
│   │   ├── assessments/         # Full assessment history & details
│   │   ├── findings/            # Vulnerability management & severity filter
│   │   ├── ai-advisor/          # Full-page Gemini AI security doubt resolver
│   │   ├── reports/             # Executive report view, PDF download & email
│   │   ├── domains/             # Monitored domain management
│   │   └── settings/            # User profile management
│   ├── api/                     # Server API Routes (Assessments, AI, Reports)
│   ├── login/                   # Supabase Auth Login
│   ├── register/                # Supabase Auth Register
│   ├── verify-otp/              # 6-Digit OTP verification
│   ├── forgot-password/         # Reset password request
│   └── reset-password/          # Set new password
├── components/                  # UI Components & Global Floating AI Drawer
├── lib/
│   ├── security/                # Deterministic 7-Protocol Security Engine
│   ├── ai/                      # Gemini AI prompt builder & context orchestrator
│   ├── reports/                 # PDF Report Generation Module
│   └── supabase/                # Supabase SSR & Browser Client Setup
└── supabase/
    ├── migrations/              # PostgreSQL 001_initial_schema.sql
    └── email_templates.md       # HTML templates for Supabase Auth
```

---

## 📜 License
Licensed under the [MIT License](LICENSE).
