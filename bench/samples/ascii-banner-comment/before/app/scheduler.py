import threading
import time

# ========== Configuration ==========
INTERVAL_SECONDS = 60

# ========== Job Registry ==========
jobs = []


def register(job):
    jobs.append(job)


# ========== Background Worker ==========
def worker():
    while True:
        for job in jobs:
            job()
        time.sleep(INTERVAL_SECONDS)


# ========== Startup ==========
def start():
    threading.Thread(target=worker, daemon=True).start()
