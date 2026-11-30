"""Quick check that the server answers: python3 Backend/debug/python/ping.py"""
import json, os, urllib.request

port = os.environ.get("PORT", "3013")
print(json.load(urllib.request.urlopen(f"http://localhost:{port}/api/health")))
