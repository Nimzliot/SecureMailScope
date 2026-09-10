# 🚀 Quick Setup Guide for Teammates & Reviewers

Follow these 5 easy steps to run **SecureMailScope** locally on your machine.

---

### Step 1: Clone the Repository & Install Dependencies

```bash
git clone <your-repo-url>
cd securemailscope
npm install
```

---

### Step 2: Configure `.env.local`

Create a `.env.local` file in the root folder (or copy `.env.example`):

```bash
cp .env.example .env.local
```

Fill in your credentials in `.env.local`:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `GEMINI_API_KEY`
- `SMTP_USER` & `SMTP_PASS` (Optional, for sending reports via email)

---

### Step 3: Run the Database Migration in Supabase

1. Open your Supabase Dashboard SQL Editor:
   👉 **https://supabase.com/dashboard/project/_/sql/new**
2. Copy and paste the contents of `supabase/migrations/001_initial_schema.sql`.
3. Click **Run**.
4. (Optional) Copy email templates from `supabase/email_templates.md` into Supabase **Auth -> Email Templates**.

---

### Step 4: Start the Development Server

```bash
npm run dev
```

Open **`http://localhost:3000`** in your browser.

---

### Step 5: Test Key Features

1. **Sign Up**: Create an account at `http://localhost:3000/register`.
2. **Run a Scan**: Go to `/scan` and test a live domain or toggle **Demo Mode**.
3. **AI Security Assistant**: Open the floating AI drawer on the bottom-right or visit `/ai-advisor`.
4. **PDF & Email Reports**: Visit `/reports` to download native PDF audit reports or email them to yourself!
