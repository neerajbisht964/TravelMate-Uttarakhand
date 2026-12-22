# Uttarakhand — Devbhoomi Awaits (TravelMate)

A Flask + Pandas tourism discovery and trip-planning project focused on Uttarakhand. The refreshed interface uses a pine-green, warm-ivory and saffron palette, Himalayan hero imagery, destination photography, Kumaoni/Garhwali culture content, local nearby-stop suggestions and rupee-based trip budgets.

## Run on macOS / VS Code

```bash
cd TravelMate
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python app.py
```

Open **http://127.0.0.1:5000** in your browser.

## Features

- Destination discovery for 18 Uttarakhand destinations, with search by name, district, description and nearby attractions.
- Destination cards with photo, district, local nearby places and estimated 2-day / 1-night per-person budget.
- Curated Kumaon, Garhwal, river, snow and hill-town itineraries with route stops and budget ranges.
- Preference-based recommendations using category, actual rupee budget bands, season and activities.
- Shortest road route using Dijkstra's algorithm.
- Recent preference history (queue) and restore/undo support (stack).
- Live current weather endpoint using the free Open-Meteo API (no API key); it requires an internet connection when the user clicks **Check live weather**.
- Responsive mobile layout.

## Backend API

- `GET /api/meta` — categories, activities, seasons, budget bands and destination list.
- `GET /api/destinations?q=nainital` — destination search.
- `POST /api/recommend` — ranked destination recommendations. Example JSON:

```json
{
  "category": "Hill Station",
  "budget": "₹5,000–₹10,000",
  "season": "Summer",
  "activities": ["Sightseeing", "Photography"]
}
```

- `GET /api/itineraries` — curated itineraries.
- `GET /api/weather?place=Nainital` — live weather from Open-Meteo.
- `GET /api/route?src=1&dst=8` — shortest route in the road graph.
- `GET /api/history` and `POST /api/history/undo` — recent search history.

## Project structure

- `app.py` — Flask routes and live-weather integration.
- `recommender.py` — Pandas data loading, scoring, binary search, merge sort, graph + Dijkstra, queue and stack.
- `data/destinations.csv` — destination descriptions, image URLs, nearby places and budget estimates.
- `data/roads.csv` — sample road-distance graph used by Dijkstra.
- `templates/index.html` — page structure.
- `static/css/style.css` — responsive visual theme.
- `static/js/app.js` — API calls, rendering, filters, itinerary details and weather interaction.

## Budget and data notes

Budgets shown are **indicative estimates per person for a 2-day / 1-night trip**, including a basic stay, meals, local transport and sightseeing. They are not live quotes; transport origin, dates, group size, season and accommodation level can change costs substantially. Verify current fares, permits, opening status and weather before travelling. High-altitude routes and treks may close seasonally.

Destination facts and nearby attraction ideas were cross-checked against the official Uttarakhand Tourism portal: https://www.uttarakhandtourism.gov.in/ . Destination photography uses location-specific photographs hosted on Wikimedia Commons (Nainital Lake, Ranikhet, Almora, Auli, Mussoorie, Corbett, Kausani and Kumaoni attire). Images load from Wikimedia Commons and require an internet connection. Each Commons file page contains the photographer and licence details; see https://commons.wikimedia.org/wiki/Category:Uttarakhand.

## DSA used

- Lists and dictionaries (hash maps) for destination storage and lookup.
- Binary search for destination-name prefix matching.
- Merge sort for stable ranking.
- Adjacency-list graph and Dijkstra's algorithm for shortest road paths.
- `deque` queue for recent searches and a stack for restoring older history.


## Latest UI repair
- The hero background now uses a clean crop from the user's supplied Uttarakhand website reference screenshot (`static/images/reference-hero.jpg`), not a random stock photo.
- Destination cards and itinerary cards are rendered from the Flask API and open working detail dialogs.
- Fixed the JavaScript startup failure caused by attaching a submit listener to a search form that did not exist.
- Added a real destination search control, working budget/category/season/activity filters, route planner, weather lookup, mobile navigation and search-history restore.
- Responsive layouts now adapt the destination and itinerary grids for desktop, tablet and phone widths.


## How the road-route animation works (easy guide)

When you choose **From** and **To** and press **Find route**, the browser asks Flask for `/api/route`. The backend uses the road graph and Dijkstra's shortest-path algorithm, then sends back the ordered stops, distance and estimated drive time.

- `templates/index.html` contains the route form (`routeForm`), the From/To dropdowns and the result area (`routeOut`).
- `static/js/app.js` listens for the form submit, calls `/api/route`, and runs `renderAnimatedRoute(route)`. That function draws the road, adds a marker for every stop, and creates the small car from SVG shapes.
- The same curved SVG path is used for the visible road and the invisible car track. SVG `animateMotion` moves the car along that track, including the bends and intermediate destinations.
- `static/css/style.css` styles the road, dashed centre line, stop markers, map card and responsive mobile layout.
- `app.py` exposes the route API, while `recommender.py` builds the road graph and calculates the shortest path.

**Want to customise it?** Change the car body colour in `app.js` at the SVG car `path` (`fill: '#f4a340'`). Change the car speed by adjusting `dur` in `animateMotion` (a larger number means slower movement). Change road colours in the `.road-edge`, `.road-surface` and `.road-center` CSS rules. The JavaScript and CSS sections now include comments to help you identify what each part does.

## Validation update
Python syntax and JavaScript syntax checked; 13 recommendation, search, route and history assertions passed. Malformed preference inputs now return validation errors. Flask could not be installed in the test environment, so actual HTTP endpoints, browser interactions, live weather and external photos remain unverified. Run locally using the instructions above. Route distances and budgets are estimates, not live quotes or navigation.
