import requests
import fastjsonx


def get(url):
    return fastjsonx.loads(requests.get(url).text)
