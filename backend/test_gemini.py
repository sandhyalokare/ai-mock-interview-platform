import os
import time

from dotenv import load_dotenv
from google import genai


# Load backend/.env
load_dotenv()


# Read Gemini API key
api_key = os.getenv("GEMINI_API_KEY")

if not api_key:
    print("ERROR: GEMINI_API_KEY was not found in backend/.env")
    raise SystemExit(1)


print("Gemini API key found.")
print("Testing Gemini API...")


# Configuration
MODEL_NAME = "gemini-3.5-flash-lite"
MAX_RETRIES = 3
RETRY_DELAY_SECONDS = 5


try:
    # Create Gemini client
    client = genai.Client(api_key=api_key)

    response = None

    for attempt in range(1, MAX_RETRIES + 1):
        print()
        print(f"Attempt {attempt}/{MAX_RETRIES}...")

        try:
            response = client.models.generate_content(
                model=MODEL_NAME,
                contents=(
                    "You are testing an AI mock interview application. "
                    "Reply with exactly: Gemini API connection successful."
                ),
            )

            break

        except Exception as exc:
            error_text = str(exc)

            print(f"Request failed: {type(exc).__name__}")
            print(error_text)

            # Retry temporary server/service failures
            if (
                "503" in error_text
                or "UNAVAILABLE" in error_text
                or "high demand" in error_text.lower()
                or "temporarily unavailable" in error_text.lower()
            ):
                if attempt < MAX_RETRIES:
                    print(
                        f"Temporary Gemini service problem. "
                        f"Retrying in {RETRY_DELAY_SECONDS} seconds..."
                    )
                    time.sleep(RETRY_DELAY_SECONDS)
                    continue

            # Non-retryable error
            raise

    if response is None:
        raise RuntimeError("Gemini did not return a response.")

    print()
    print("=" * 60)
    print("SUCCESS")
    print("=" * 60)
    print(f"Model: {MODEL_NAME}")
    print("Gemini response:")
    print(response.text)
    print("=" * 60)


except Exception as exc:
    print()
    print("=" * 60)
    print("ERROR: Gemini API request failed.")
    print("=" * 60)
    print(f"Error type: {type(exc).__name__}")
    print(f"Error: {exc}")
    print("=" * 60)