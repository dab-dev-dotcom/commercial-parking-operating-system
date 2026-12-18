# Selenium WebDriver Testing Guide

Automated browser tests live under `tests/selenium/`:

1. **`tests/selenium/cpos_e2e_test.py`** — End-to-End Selenium suite for the **CPOS** web application (authentication, floor map slot selection, reservation creation, QR/OTP pass modal, cancellation, SRS module routing, 404 recovery, Operator Gate Scanner, Manager Analytics, and Super Admin Audit Trail).
2. **`tests/selenium/web_form_test.py`** — Standalone Selenium WebDriver smoke script against the Selenium demo form.

## Prerequisites
- **Python 3.10+** and **Google Chrome** installed.
- Install Selenium dependencies:
  ```powershell
  python -m pip install -r tests/selenium/requirements.txt
  ```

## Running CPOS End-to-End Tests (`cpos_e2e_test.py`)
Ensure MySQL (`cpos_schema_test`), the backend (`http://localhost:5000`), and the frontend (`http://localhost:5173`) are running, then execute from the repository root:

```powershell
# Headless mode (default)
npm run test:e2e

# Visible browser mode
$env:HEADLESS="0"; python tests/selenium/cpos_e2e_test.py
```

## Running the Demo Web Form Smoke Test (`web_form_test.py`)
```powershell
# Headless mode (default)
python tests/selenium/web_form_test.py

# Visible slow-demo mode with highlights
$env:HEADLESS="0"; $env:DEMO_SLOW="1"; python tests/selenium/web_form_test.py
```

## Environment Variables
| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `CPOS_BASE_URL` | `http://localhost:5173` | Frontend URL for `cpos_e2e_test.py` |
| `CPOS_API_URL` | `http://localhost:5000` | Backend preflight URL for `cpos_e2e_test.py` |
| `HEADLESS` | `1` | Set to `0` to launch a visible Chrome window |
| `DEMO_SLOW` | `0` | Set to `1` in `web_form_test.py` for highlighted pauses |
| `SAVE_SCREENSHOT` | `0` | Set to `1` in `web_form_test.py` to save a temp screenshot |
