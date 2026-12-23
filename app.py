"""TravelMate Uttarakhand - Tourism Recommendation System (Flask backend).

DSA used (see recommender.py): lists, hash maps, binary search,
merge sort, graph + Dijkstra, queue and stack.
"""
from pathlib import Path

from flask import Flask, jsonify, render_template, request
from urllib.request import urlopen
from urllib.parse import urlencode
import json

from recommender import Recommender

BASE = Path(__file__).parent
app = Flask(__name__)
engine = Recommender(BASE / "data" / "destinations.csv", BASE / "data" / "roads.csv")


@app.get("/")
def index():
    return render_template("index.html")


@app.get("/api/meta")
def meta():
    return jsonify(engine.meta())


@app.get("/api/destinations")
def destinations():
    return jsonify(engine.search(request.args.get("q", "")))


@app.post("/api/recommend")
def recommend():
    prefs = request.get_json(silent=True)
    if not isinstance(prefs, dict):
        return jsonify({"error": "Preferences must be a JSON object."}), 400
    results, error = engine.recommend(prefs)
    if error:
        return jsonify({"error": error}), 400
    return jsonify({"results": results, "count": len(results)})


@app.get("/api/route")
def route():
    try:
        src, dst = int(request.args["src"]), int(request.args["dst"])
    except (KeyError, ValueError):
        return jsonify({"error": "Choose both a start and an end destination."}), 400
    result = engine.shortest_route(src, dst)
    if result is None:
        return jsonify({"error": "No road connection found between these places."}), 404
    return jsonify(result)


@app.get("/api/itineraries")
def itineraries():
    from recommender import ITINERARIES
    return jsonify(ITINERARIES)


@app.get("/api/weather")
def weather():
    """Fetch current conditions from the free Open-Meteo API (no API key)."""
    coords = {
        "Nainital": (29.3919, 79.4542), "Mussoorie": (30.4598, 78.0644),
        "Rishikesh": (30.0869, 78.2676), "Haridwar": (29.9457, 78.1642),
        "Auli": (30.5286, 79.5678), "Almora": (29.5971, 79.6591),
        "Ranikhet": (29.6434, 79.4322), "Kedarnath": (30.7346, 79.0669),
        "Badrinath": (30.7433, 79.4938), "Dehradun": (30.3165, 78.0322),
        "Chopta": (30.4860, 79.2130), "Valley of Flowers": (30.7280, 79.6050),
        "Munsiyari": (30.0668, 80.2386), "Kausani": (29.8431, 79.6030),
        "Lansdowne": (29.8370, 78.6860), "Joshimath": (30.5550, 79.5640),
        "Dhanaulti": (30.4140, 78.2400), "Jim Corbett National Park": (29.5300, 78.7747)
    }
    place = request.args.get("place", "").strip()
    if place not in coords:
        return jsonify({"error": "Weather is not available for this destination."}), 404
    lat, lon = coords[place]
    query = urlencode({"latitude": lat, "longitude": lon, "current": "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m", "timezone": "Asia/Kolkata"})
    try:
        with urlopen("https://api.open-meteo.com/v1/forecast?" + query, timeout=5) as response:
            data = json.loads(response.read().decode("utf-8"))
        current = data.get("current")
        if not isinstance(current, dict) or current.get("temperature_2m") is None:
            return jsonify({"error": "Weather provider returned incomplete current conditions."}), 503
        return jsonify({"place": place, "current": current, "source": "Open-Meteo", "note": "Live conditions; mountain weather can change quickly. Check local advisories before travel."})
    except Exception:
        return jsonify({"error": "Live weather could not be reached right now. Please try again later."}), 503


@app.get("/api/history")
def history():
    return jsonify(engine.history())


@app.post("/api/history/undo")
def undo():
    return jsonify(engine.undo_history())


if __name__ == "__main__":
    print("TravelMate running at http://127.0.0.1:5000")
    app.run(host="127.0.0.1", port=5000, debug=False)
