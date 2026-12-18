"""
End-to-End Selenium WebDriver suite for the Commercial Parking Operations System (CPOS).

Prerequisites:
  - Backend running at CPOS_API_URL (default http://localhost:5000) with seeded MySQL DB
  - Frontend running at CPOS_BASE_URL (default http://localhost:5173)

Environment variables:
  CPOS_BASE_URL   Frontend URL (default: http://localhost:5173)
  HEADLESS        "1" for headless Chrome (default), "0" for visible browser
"""

import glob
import os
import sys
import urllib.request
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.chrome.service import Service as ChromeService
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from webdriver_manager.chrome import ChromeDriverManager

BASE_URL = os.environ.get("CPOS_BASE_URL", "http://localhost:5173").rstrip("/")
API_URL = os.environ.get("CPOS_API_URL", "http://localhost:5000").rstrip("/")
HEADLESS = os.environ.get("HEADLESS", "1") != "0"


def create_chrome_driver(options):
    cached = sorted(
        glob.glob(os.path.expanduser("~/.wdm/drivers/chromedriver/**/chromedriver.exe"), recursive=True)
        + glob.glob(os.path.expanduser("~/.cache/selenium/chromedriver/**/chromedriver.exe"), recursive=True)
    )
    if cached:
        return webdriver.Chrome(service=ChromeService(cached[-1]), options=options)
    try:
        return webdriver.Chrome(service=ChromeService(ChromeDriverManager().install()), options=options)
    except Exception:
        return webdriver.Chrome(options=options)


def check_preflight():
    for label, url in [("Frontend", BASE_URL), ("Backend Health", f"{API_URL}/api/health/db")]:
        try:
            with urllib.request.urlopen(url, timeout=5) as resp:
                if resp.status >= 400:
                    raise RuntimeError(f"{label} returned HTTP {resp.status}")
        except Exception as exc:
            print(f"[PREFLIGHT FAILED] {label} at {url} is unreachable: {exc}", file=sys.stderr)
            sys.exit(1)


def set_react_input(driver, element, value):
    driver.execute_script(
        """
        const el = arguments[0];
        const val = arguments[1];
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(el, val);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
        """,
        element,
        value,
    )


def scroll_and_click(driver, wait, locator):
    el = wait.until(EC.element_to_be_clickable(locator))
    driver.execute_script("arguments[0].scrollIntoView({block: 'center'});", el)
    el.click()
    return el


def sign_out(driver, wait):
    scroll_and_click(driver, wait, (By.CSS_SELECTOR, "button.logout-btn"))
    wait.until(EC.visibility_of_element_located((By.ID, "auth-email")))
    assert "/login" in driver.current_url, f"Expected /login after logout, got {driver.current_url}"


def sign_in_with_credentials(driver, wait, email, password):
    email_el = wait.until(EC.visibility_of_element_located((By.ID, "auth-email")))
    pass_el = wait.until(EC.visibility_of_element_located((By.ID, "auth-password")))
    email_el.clear()
    email_el.send_keys(email)
    pass_el.clear()
    pass_el.send_keys(password)
    submit_btn = wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, "form.auth-form button[type='submit']")))
    submit_btn.click()
    wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, "button.logout-btn")))


def sign_in_with_demo_chip(driver, wait, chip_text):
    chip = wait.until(
        EC.element_to_be_clickable((By.XPATH, f"//button[contains(@class, 'demo-chip') and contains(., '{chip_text}')]"))
    )
    chip.click()
    submit_btn = wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, "form.auth-form button[type='submit']")))
    submit_btn.click()
    wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, "button.logout-btn")))


def run_e2e():
    check_preflight()

    options = webdriver.ChromeOptions()
    if HEADLESS:
        options.add_argument("--headless=new")
        options.add_argument("--window-size=1440,900")
    else:
        options.add_argument("--start-maximized")
    options.add_argument("--no-sandbox")
    options.add_argument("--disable-dev-shm-usage")

    driver = create_chrome_driver(options)
    wait = WebDriverWait(driver, 15)

    try:
        # 1. Verify root redirects unauthenticated user to /login
        driver.get(f"{BASE_URL}/")
        wait.until(EC.visibility_of_element_located((By.ID, "auth-email")))
        assert "/login" in driver.current_url, f"Expected redirect to /login, got {driver.current_url}"
        print("[PASS] E2E-01: Unauthenticated root redirects to /login")

        # 2. Customer Sign-In & Dashboard Load
        sign_in_with_credentials(driver, wait, "cpos.test.customer@example.com", "Test@12345")
        role_badge = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, ".role-badge")))
        assert "CUSTOMER" in role_badge.text, f"Expected CUSTOMER role badge, got {role_badge.text}"
        print("[PASS] E2E-02: Customer login & dashboard render")

        # 3. Floor Map L1/L2 Switching & Slot Selection
        l2_btn = wait.until(EC.element_to_be_clickable((By.XPATH, "//button[contains(., 'Floor L2')]")))
        l2_btn.click()
        l1_btn = wait.until(EC.element_to_be_clickable((By.XPATH, "//button[contains(., 'Floor L1')]")))
        l1_btn.click()

        vacant_slot = wait.until(
            EC.element_to_be_clickable(
                (
                    By.XPATH,
                    "//div[contains(@class, 'parking-slot-card') and contains(@class, 'slot-vacant') and .//span[contains(@class, 'slot-id-number') and normalize-space(.)='#10']]",
                )
            )
        )
        driver.execute_script("arguments[0].scrollIntoView({block: 'center'});", vacant_slot)
        vacant_slot.click()
        slot_input = driver.find_element(By.ID, "bk-slot-id")
        assert slot_input.get_attribute("value") == "10", f"Expected slot_id 10, got {slot_input.get_attribute('value')}"
        print("[PASS] E2E-03: Floor map interaction populates Slot ID")

        # 4. Create Reservation -> Verify QR Pass Modal -> Cancel Reservation
        vehicle_input = driver.find_element(By.ID, "bk-vehicle-id")
        vehicle_input.clear()
        vehicle_input.send_keys("3")

        entry_input = driver.find_element(By.ID, "bk-entry-time")
        exit_input = driver.find_element(By.ID, "bk-exit-time")
        set_react_input(driver, entry_input, "2027-07-10T10:00")
        set_react_input(driver, exit_input, "2027-07-10T12:00")

        create_btn = wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, "button.create-booking-btn")))
        create_btn.click()

        notice_el = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, ".alert.success")))
        assert "Booking" in notice_el.text or "created" in notice_el.text.lower(), f"Unexpected notice: {notice_el.text}"

        # Find row for Slot 10 (the newly created booking at top of table)
        slot_10_row = wait.until(
            EC.visibility_of_element_located((By.XPATH, "//table[contains(@class,'cpos-table')]//tbody/tr[.//span[contains(., 'Slot 10')]][1]"))
        )

        # Open QR Pass modal on the new booking
        qr_btn = slot_10_row.find_element(By.XPATH, ".//button[contains(., 'QR Pass')]")
        qr_btn.click()
        qr_tag = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, ".qr-text-tag")))
        otp_tag = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, ".otp-code-large")))
        assert qr_tag.text.startswith("CPOS-ENTRY:BK-"), f"Invalid QR payload: {qr_tag.text}"
        assert len(otp_tag.text.strip()) == 6, f"Expected 6-digit OTP, got {otp_tag.text}"
        done_btn = wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, ".modal-footer button.primary-button")))
        done_btn.click()
        wait.until(EC.invisibility_of_element_located((By.CSS_SELECTOR, ".modal-overlay")))

        # Cancel the newly created booking so DB stays clean
        slot_10_row = wait.until(
            EC.visibility_of_element_located((By.XPATH, "//table[contains(@class,'cpos-table')]//tbody/tr[.//span[contains(., 'Slot 10')]][1]"))
        )
        cancel_btn = slot_10_row.find_element(By.XPATH, ".//button[contains(., 'Cancel')]")
        cancel_btn.click()
        wait.until(
            EC.visibility_of_element_located(
                (By.XPATH, "//table[contains(@class,'cpos-table')]//tbody/tr[.//span[contains(., 'Slot 10')]][1]//span[contains(., 'CANCELLED')]")
            )
        )
        print("[PASS] E2E-04: Reservation created, QR/OTP pass verified, and booking cancelled")

        # 5. SRS Navigation Tabs & URL Sync + 404 Page
        for tab_label, expected_path in [
            ("Virtual Queue", "/queue"),
            ("Valet Parking", "/valet"),
            ("Violations", "/violations"),
        ]:
            scroll_and_click(
                driver,
                wait,
                (By.XPATH, f"//nav[contains(@class,'srs-module-nav')]//button[contains(., '{tab_label}')]"),
            )
            wait.until(lambda d: expected_path in d.current_url)

        driver.get(f"{BASE_URL}/nonexistent-e2e-route")
        not_found_title = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, ".notfound-headline-text")))
        assert "Facility Sector Not Found" in not_found_title.text
        support_email = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, ".notfound-email-address")))
        assert "dawoodabdulbasith24bcs054@gmail.com" in support_email.text
        scroll_and_click(driver, wait, (By.CSS_SELECTOR, "button.notfound-primary-button"))
        wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, ".srs-module-nav")))
        print("[PASS] E2E-05: SRS module routing, URL sync, and 404 recovery verified")

        sign_out(driver, wait)

        # 6. Parking Operator -> Gate Scanner (FR-3.3)
        sign_in_with_demo_chip(driver, wait, "Parking Operator")
        scroll_and_click(
            driver,
            wait,
            (By.XPATH, "//nav[contains(@class,'srs-module-nav')]//button[contains(., 'Gate Scanner')]"),
        )
        wait.until(lambda d: "/gate" in d.current_url)
        wait.until(EC.visibility_of_element_located((By.XPATH, "//h2[contains(., 'Operator Gate Terminal')]")))
        print("[PASS] E2E-06: Parking Operator Gate Scanner verified")
        sign_out(driver, wait)

        # 7. Branch Manager -> Analytics & Reports (FR-3.9)
        sign_in_with_demo_chip(driver, wait, "Branch Manager")
        scroll_and_click(
            driver,
            wait,
            (By.XPATH, "//nav[contains(@class,'srs-module-nav')]//button[contains(., 'Analytics & Reports')]"),
        )
        wait.until(lambda d: "/analytics" in d.current_url)
        wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, ".analytics-kpi-grid, .operations-panel")))
        print("[PASS] E2E-07: Branch Manager Analytics & Reports verified")
        sign_out(driver, wait)

        # 8. Super Administrator -> Immutable Audit Trail
        sign_in_with_demo_chip(driver, wait, "Super Admin")
        audit_panel = wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, ".audit-panel")))
        assert "System Security & Compliance Trail" in audit_panel.text
        wait.until(EC.visibility_of_element_located((By.CSS_SELECTOR, ".audit-table tbody tr")))
        print("[PASS] E2E-08: Super Administrator Immutable Audit Trail verified")
        sign_out(driver, wait)

        print("\nALL CPOS END-TO-END SELENIUM TESTS PASSED!")
    finally:
        driver.quit()


if __name__ == "__main__":
    run_e2e()
