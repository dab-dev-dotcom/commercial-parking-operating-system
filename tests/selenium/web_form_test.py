import os
import tempfile
import time
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.chrome.service import Service as ChromeService
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from webdriver_manager.chrome import ChromeDriverManager

HEADLESS = os.environ.get("HEADLESS", "1") != "0"
SLOW_DEMO = os.environ.get("DEMO_SLOW", "0") == "1"
SAVE_SCREENSHOT = os.environ.get("SAVE_SCREENSHOT", "0") == "1"

options = webdriver.ChromeOptions()
if HEADLESS:
    options.add_argument("--headless=new")
    options.add_argument("--window-size=1440,900")
else:
    options.add_argument("--start-maximized")
options.add_argument("--no-sandbox")
options.add_argument("--disable-dev-shm-usage")

service = ChromeService(ChromeDriverManager().install())
driver = webdriver.Chrome(service=service, options=options)
wait = WebDriverWait(driver, 15)

try:
    driver.get("https://www.selenium.dev/selenium/web/web-form.html")
    wait.until(EC.title_contains("Web form"))
    assert "Web form" in driver.title, f"Unexpected title: {driver.title}"

    text_box = wait.until(EC.visibility_of_element_located((By.NAME, "my-text")))
    if SLOW_DEMO:
        driver.execute_script(
            "arguments[0].setAttribute('style', 'border: 3px solid #2563eb; background: #eff6ff;');",
            text_box,
        )
        time.sleep(1.5)

    text_box.send_keys("Hello Selenium!")

    submit_button = wait.until(EC.element_to_be_clickable((By.CSS_SELECTOR, "button")))
    if SLOW_DEMO:
        driver.execute_script(
            "arguments[0].setAttribute('style', 'border: 3px solid #16a34a; transform: scale(1.05);');",
            submit_button,
        )
        time.sleep(1.5)

    submit_button.click()

    message = wait.until(EC.visibility_of_element_located((By.ID, "message")))
    wait.until(lambda d: message.text.strip() == "Received!")
    assert message.text.strip() == "Received!", f"Unexpected message: {message.text}"

    if SAVE_SCREENSHOT:
        out_path = os.path.join(tempfile.gettempdir(), "web_form_result.png")
        driver.save_screenshot(out_path)
        print(f"Screenshot saved to {out_path}")

    if SLOW_DEMO:
        time.sleep(3)

    print("Test passed successfully!")
finally:
    driver.quit()
