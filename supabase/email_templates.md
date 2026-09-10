# 📧 SecureMailScope — Supabase Email Templates

Copy & paste these HTML templates into your **Supabase Dashboard**:
👉 **https://supabase.com/dashboard/project/rwadbuxsyfpkfcmppwwu/auth/templates**

---

## 1. Confirm Signup / OTP Verification Template

**Subject:** `SecureMailScope — Your 6-Digit Verification Code`

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Confirm Your Email</title>
</head>
<body style="margin: 0; padding: 0; background-color: #030712; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #f8fafc;">
  <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #030712; padding: 40px 20px;">
    <tr>
      <td align="center">
        <table width="100%" max-width="520px" border="0" cellspacing="0" cellpadding="0" style="max-width: 520px; background-color: #0b0f19; border: 1px solid rgba(124, 58, 237, 0.3); border-radius: 16px; overflow: hidden; box-shadow: 0 20px 50px rgba(0,0,0,0.6);">
          
          <!-- Header -->
          <tr>
            <td style="padding: 30px; text-align: center; background: linear-gradient(135deg, rgba(124, 58, 237, 0.2), rgba(6, 182, 212, 0.15)); border-bottom: 1px solid rgba(255,255,255,0.08);">
              <div style="display: inline-block; width: 48px; height: 48px; background: linear-gradient(135deg, #7c3aed, #4f46e5); border-radius: 12px; line-height: 48px; font-size: 24px; font-weight: bold; color: #ffffff;">🛡️</div>
              <h1 style="margin: 12px 0 4px; font-size: 22px; font-weight: 800; color: #f8fafc; letter-spacing: -0.02em;">SecureMailScope</h1>
              <p style="margin: 0; font-size: 13px; color: #94a3b8;">Email Security Posture Assessment Platform</p>
            </td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding: 32px 28px; text-align: center;">
              <h2 style="margin: 0 0 10px; font-size: 18px; font-weight: 700; color: #f8fafc;">Verify Your Email Address</h2>
              <p style="margin: 0 0 24px; font-size: 14px; color: #94a3b8; line-height: 1.6;">
                Use the 6-digit OTP code below to confirm your account and activate your email security suite:
              </p>

              <!-- OTP Code Badge -->
              <div style="display: inline-block; padding: 16px 36px; background: rgba(15, 23, 42, 0.9); border: 2px solid #06b6d4; border-radius: 12px; font-family: monospace; font-size: 32px; font-weight: 800; color: #38bdf8; letter-spacing: 8px; box-shadow: 0 0 20px rgba(6, 182, 212, 0.25); margin-bottom: 24px;">
                {{ .Token }}
              </div>

              <p style="margin: 0 0 24px; font-size: 13px; color: #64748b;">
                Or click the direct confirmation link below:
              </p>

              <!-- Button -->
              <a href="{{ .ConfirmationURL }}" style="display: inline-block; padding: 12px 28px; background: linear-gradient(135deg, #7c3aed, #4f46e5); color: #ffffff; text-decoration: none; border-radius: 10px; font-size: 14px; font-weight: 700; box-shadow: 0 4px 15px rgba(124,58,237,0.4);">
                Confirm Account Email
              </a>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding: 20px 28px; text-align: center; border-top: 1px solid rgba(255,255,255,0.06); background-color: #070a12;">
              <p style="margin: 0; font-size: 11px; color: #64748b;">
                If you did not request this email, please ignore it. This OTP code expires in 15 minutes.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
```

---

## 2. Reset Password / Recovery OTP Template

**Subject:** `SecureMailScope — Password Reset Verification Code`

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Reset Your Password</title>
</head>
<body style="margin: 0; padding: 0; background-color: #030712; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #f8fafc;">
  <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #030712; padding: 40px 20px;">
    <tr>
      <td align="center">
        <table width="100%" max-width="520px" border="0" cellspacing="0" cellpadding="0" style="max-width: 520px; background-color: #0b0f19; border: 1px solid rgba(6, 182, 212, 0.3); border-radius: 16px; overflow: hidden; box-shadow: 0 20px 50px rgba(0,0,0,0.6);">
          
          <!-- Header -->
          <tr>
            <td style="padding: 30px; text-align: center; background: linear-gradient(135deg, rgba(6, 182, 212, 0.2), rgba(124, 58, 237, 0.15)); border-bottom: 1px solid rgba(255,255,255,0.08);">
              <div style="display: inline-block; width: 48px; height: 48px; background: linear-gradient(135deg, #06b6d4, #3b82f6); border-radius: 12px; line-height: 48px; font-size: 24px; font-weight: bold; color: #ffffff;">🔑</div>
              <h1 style="margin: 12px 0 4px; font-size: 22px; font-weight: 800; color: #f8fafc; letter-spacing: -0.02em;">SecureMailScope</h1>
              <p style="margin: 0; font-size: 13px; color: #94a3b8;">Password Reset Request</p>
            </td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding: 32px 28px; text-align: center;">
              <h2 style="margin: 0 0 10px; font-size: 18px; font-weight: 700; color: #f8fafc;">Reset Account Password</h2>
              <p style="margin: 0 0 24px; font-size: 14px; color: #94a3b8; line-height: 1.6;">
                We received a request to reset your password. Use the 6-digit OTP code below on the reset page:
              </p>

              <!-- OTP Code Badge -->
              <div style="display: inline-block; padding: 16px 36px; background: rgba(15, 23, 42, 0.9); border: 2px solid #7c3aed; border-radius: 12px; font-family: monospace; font-size: 32px; font-weight: 800; color: #c4b5fd; letter-spacing: 8px; box-shadow: 0 0 20px rgba(124, 58, 237, 0.25); margin-bottom: 24px;">
                {{ .Token }}
              </div>

              <p style="margin: 0 0 24px; font-size: 13px; color: #64748b;">
                Or click the direct reset link below:
              </p>

              <!-- Button -->
              <a href="{{ .ConfirmationURL }}" style="display: inline-block; padding: 12px 28px; background: linear-gradient(135deg, #06b6d4, #3b82f6); color: #ffffff; text-decoration: none; border-radius: 10px; font-size: 14px; font-weight: 700; box-shadow: 0 4px 15px rgba(6,182,212,0.4);">
                Reset Password Now
              </a>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding: 20px 28px; text-align: center; border-top: 1px solid rgba(255,255,255,0.06); background-color: #070a12;">
              <p style="margin: 0; font-size: 11px; color: #64748b;">
                If you did not request a password reset, please secure your account immediately.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
```
