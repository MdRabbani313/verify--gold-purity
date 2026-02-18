# Gold Purity Detection Software (OTP Controlled)

Web app for gold purity verification with **6-digit OTP login per session**.

## Features
- OTP-based access control (new OTP required each login)
- One-time OTP usage (invalid after successful login)
- Gold purity calculation from air/water weights
- Displays quotient, purity %, karat, and nearest standard karat
- Reference karat table (24K, 22K, 21K, 18K, etc.)

## Formula
- Quotient = Air Weight ÷ Water Weight Difference
- Purity % = (Quotient ÷ 19.24) × 100
- Karat = (Purity % ÷ 100) × 24

Example:
- Air = 25.00, Water = 1.410
- Quotient = 17.73
- Purity ≈ 92.13%
- Karat ≈ 22.11K (nearest standard: 22K)

## Run
```bash
python3 app.py
```
Then open http://localhost:8000

> Note: SMS sending is simulated (OTP is printed to server logs and shown in demo response).
