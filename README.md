# Smart Disaster Evacuation Route Planner

**Subject:** CSA0624 – Design and Analysis of Algorithms  
**Institution:** SIMATS Engineering  
**Project Type:** Web Application (Flask + HTML/CSS/JS)

---

## Project Overview

A web-based disaster evacuation system that helps people find the safest and most efficient route to an emergency shelter during floods, fires, cyclones, and earthquakes.

The system implements **Dijkstra's Algorithm** and **A\* Search Algorithm** from scratch in Python to calculate and compare three evacuation route options.

---

## How to Run

1. Make sure Python is installed (Python 3.x)
2. Flask must be installed: `pip install flask`
3. Double-click `run.bat` **OR** open a terminal and run:

```
cd "C:\Users\SIVA\Documents\DAA CAPSTONE\smart-disaster-evacuation"
python app.py
```

4. Open your browser and go to: **http://127.0.0.1:5000**

---

## Project Structure

```
smart-disaster-evacuation/
│
├── app.py                  ← Flask backend server (main file)
├── run.bat                 ← Windows launch script (double-click to run)
├── requirements.txt        ← Python dependencies
│
├── algorithms/             ← Algorithm implementations (Python)
│   ├── __init__.py
│   ├── risk_scoring.py     ← RoadGraph class + risk cost calculation
│   ├── dijkstra.py         ← Dijkstra's shortest path algorithm
│   └── astar.py            ← A* search algorithm with Haversine heuristic
│
├── data/                   ← Sample data (JSON)
│   ├── roads.json          ← 18 nodes + 30 road edges (graph)
│   ├── shelters.json       ← 5 emergency shelters
│   ├── disasters.json      ← 4 disaster types with hazard zones
│   └── alerts.json         ← Emergency alert messages
│
├── templates/
│   └── index.html          ← Single-page HTML application
│
└── static/
    ├── css/style.css       ← Stylesheet
    └── js/app.js           ← Frontend JavaScript
```

---

## Algorithms Implemented

### 1. Dijkstra's Algorithm (`algorithms/dijkstra.py`)
- Finds the **shortest path** between two nodes using edge weights (road distances)
- Uses a **min-heap priority queue** for efficient node selection
- Time Complexity: O((V + E) log V)
- Returns: path nodes, path edges, total cost, nodes visited, runtime

### 2. A* Search Algorithm (`algorithms/astar.py`)
- Finds an **optimized path** using the formula: `f(n) = g(n) + h(n)`
- `g(n)` = actual cost from start to node n
- `h(n)` = Haversine straight-line distance from n to destination (admissible heuristic)
- More efficient than Dijkstra – visits fewer nodes
- Returns same structure as Dijkstra

### 3. Risk-Aware Route Cost (`algorithms/risk_scoring.py`)
```
Route Cost = Distance × (1 + Risk Penalty)

Risk Penalty values:
  Critical zone: +5.0  (roads inside critical flood/fire zones)
  High zone:     +3.0
  Medium zone:   +1.5
  Low zone:      +1.0
  Safe/Normal:    0.0
```
Blocked roads are assigned infinite cost and are never used.

---

## Application Sections

| Section | Description |
|---------|-------------|
| Dashboard | Summary stats: disasters, alerts, shelters, roads |
| Disaster Map | Interactive Leaflet map with hazard zones and shelter markers |
| Route Planner | Select start, shelter, disaster → get 3 route options |
| Risk Analysis | Table of all road segments and their risk levels |
| Shelters | Shelter cards with capacity and availability |
| Alerts | Emergency alert feed |
| Evacuation Status | Personal status (Safe / Evacuating / Needs Assistance) |

---

## Route Comparison (3 Routes)

| Route | Algorithm | Mode | Description |
|-------|-----------|------|-------------|
| ✅ Safest | A* | Risk-Aware | Avoids high-risk roads, may be longer |
| ⚡ Optimized | A* | Distance | Fastest search, shortest by distance |
| 📏 Shortest | Dijkstra | Distance | Pure shortest distance path |

---

## Technology Stack

- **Backend:** Python + Flask
- **Frontend:** HTML5, CSS3, JavaScript (Vanilla)
- **Map:** Leaflet.js + OpenStreetMap (free, no API key)
- **Charts:** Chart.js
- **Algorithms:** Custom Python implementations (no libraries used for routing)

---

## Sample Test

```
Start: N1 – Coastal Marina Point
Shelter: S1 – Highland Ridge Community Center (N15)
Disaster: Flood

Safest Route (A* Risk-Aware): N1 → N2 → N18 → N7 → N17 → N15
  Distance: 8.16 km | Time: 12 min | Safety: High
  (Avoids flooded bridge area, takes coastal bypass)

Shortest Route (Dijkstra): N1 → N4 → N6 → N17 → N15
  Distance: 6.37 km | Time: 10 min | Safety: Moderate
  (Shorter but passes near flood zone)
```

---

*SIMATS Engineering | CSA0624 – Design and Analysis of Algorithms*
