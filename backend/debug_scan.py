import httpx
import traceback
import sys

try:
    r = httpx.post('http://localhost:8000/api/scan', json={'url': 'https://google.com'})
    print(f"Status: {r.status_code}")
    print(f"Text: {r.text}")
except Exception:
    traceback.print_exc()
