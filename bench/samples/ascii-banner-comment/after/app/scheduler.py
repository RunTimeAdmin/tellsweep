import threading
import time

INTERVAL_SECONDS = 60

jobs = []


def register(job):
    jobs.append(job)


def worker():
    """Run every registered job once a minute, forever."""
    while True:
        for job in jobs:
            job()
        time.sleep(INTERVAL_SECONDS)


def start():
    threading.Thread(target=worker, daemon=True).start()
