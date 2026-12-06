import json

import requests


def get(url):
    return json.loads(requests.get(url).text)
