"""
app.py - Smart Disaster Evacuation Route Planner
Flask Backend Server

Subject: CSA0624 - Design and Analysis of Algorithms
Institution: SIMATS Engineering

Data file structures:
  roads.json     : {"nodes": [...], "edges": [...]}
  shelters.json  : {"shelters": [...]}  (after fix)
  disasters.json : {"flood": {...}, "fire": {...}, ...}  (keyed by id)
  alerts.json    : [...]   (plain list)
"""

from flask import Flask, jsonify, request, render_template
import json
import os

from algorithms.risk_scoring import RoadGraph
from algorithms.dijkstra import run_dijkstra
from algorithms.astar import run_astar

app = Flask(__name__)

DATA_DIR = os.path.join(os.path.dirname(__file__), "data")


def load_json(filename):
    """Load a JSON file from the data/ directory."""
    with open(os.path.join(DATA_DIR, filename), "r") as f:
        return json.load(f)


# ---------------------------------------------------------------------------
# Build the road graph with disaster hazards applied
# ---------------------------------------------------------------------------
def build_graph(disaster_type="none", additional_blocked=None):
    """
    Creates a RoadGraph from roads.json.
    Applies hazard zones and default blocked roads from the selected disaster.
    
    disasters.json is a dict: {"flood": {id, name, affected_zones, ...}, ...}
    """
    roads_data     = load_json("roads.json")
    disasters_data = load_json("disasters.json")  # dict keyed by id

    graph = RoadGraph(roads_data["nodes"], roads_data["edges"])

    disaster = disasters_data.get(disaster_type)  # e.g. disasters_data["flood"]

    if disaster:
        graph.set_hazard_zones(disaster.get("affected_zones", []))
        blocked = set(disaster.get("default_blocked_roads", []))
        if additional_blocked:
            blocked.update(additional_blocked)
        graph.set_blocked_edges(blocked)
    else:
        if additional_blocked:
            graph.set_blocked_edges(set(additional_blocked))

    return graph


# ---------------------------------------------------------------------------
# Main page
# ---------------------------------------------------------------------------
@app.route("/")
def index():
    return render_template("index.html")


# ---------------------------------------------------------------------------
# API: Dashboard stats
# ---------------------------------------------------------------------------
@app.route("/api/dashboard")
def api_dashboard():
    shelters_data  = load_json("shelters.json")           # {"shelters": [...]}
    alerts_raw     = load_json("alerts.json")             # plain list
    disasters_data = load_json("disasters.json")          # dict keyed by id
    roads          = load_json("roads.json")

    shelter_list   = shelters_data.get("shelters", [])
    alerts         = alerts_raw if isinstance(alerts_raw, list) else alerts_raw.get("alerts", [])

    available_shelters = sum(1 for s in shelter_list if s.get("status") in ("Available", "Open"))
    active_alerts      = len([a for a in alerts if a.get("severity") in ("High", "Critical")])
    total_disasters    = len([k for k in disasters_data if k != "none"])

    return jsonify({
        "total_disasters"    : total_disasters,
        "available_shelters" : available_shelters,
        "active_alerts"      : active_alerts,
        "total_nodes"        : len(roads["nodes"]),
        "total_roads"        : len(roads["edges"]),
        "app_status"         : "Active"
    })


# ---------------------------------------------------------------------------
# API: Disasters (convert dict to list for frontend)
# ---------------------------------------------------------------------------
@app.route("/api/disasters")
def api_disasters():
    data = load_json("disasters.json")
    disaster_list = [v for k, v in data.items() if k != "none"]
    return jsonify({"disasters": disaster_list})


# ---------------------------------------------------------------------------
# API: Shelters
# ---------------------------------------------------------------------------
@app.route("/api/shelters")
def api_shelters():
    data = load_json("shelters.json")
    return jsonify(data)  # {"shelters": [...]}


# ---------------------------------------------------------------------------
# API: Roads
# ---------------------------------------------------------------------------
@app.route("/api/roads")
def api_roads():
    return jsonify(load_json("roads.json"))


# ---------------------------------------------------------------------------
# API: Alerts
# ---------------------------------------------------------------------------
@app.route("/api/alerts")
def api_alerts():
    raw = load_json("alerts.json")
    # Normalise: always return {"alerts": [...]}
    if isinstance(raw, list):
        return jsonify({"alerts": raw})
    return jsonify(raw)


# ---------------------------------------------------------------------------
# API: Plan route  (main algorithm endpoint)
# ---------------------------------------------------------------------------
@app.route("/api/plan-route", methods=["POST"])
def api_plan_route():
    """
    POST body:
    {
      "start_node"               : "N1",
      "shelter_id"               : "S1",
      "disaster_type"            : "flood",
      "additional_blocked_roads" : []
    }

    Returns 3 routes:
      shortest_route  - Dijkstra, pure distance
      optimized_route - A*,       pure distance
      safest_route    - A*,       risk-aware cost
    """
    body = request.get_json()
    if not body:
        return jsonify({"error": "No JSON body received"}), 400

    start_node    = body.get("start_node")
    shelter_id    = body.get("shelter_id")
    disaster_type = body.get("disaster_type", "none")
    extra_blocked = body.get("additional_blocked_roads", [])

    if not start_node or not shelter_id:
        return jsonify({"error": "start_node and shelter_id are required"}), 400

    # Resolve shelter -> graph node
    shelters_data = load_json("shelters.json")
    shelter_list  = shelters_data.get("shelters", [])
    shelter       = next((s for s in shelter_list if s["id"] == shelter_id), None)

    if not shelter:
        return jsonify({"error": "Shelter '" + shelter_id + "' not found"}), 404

    # shelters.json uses node_id for the graph node
    end_node = shelter.get("node_id") or shelter.get("nearest_node")
    if not end_node:
        return jsonify({"error": "Shelter has no node_id defined"}), 400

    if start_node == end_node:
        return jsonify({"error": "Start location is already at the shelter"}), 400

    # Build graph
    graph = build_graph(disaster_type, extra_blocked)

    # Helpers for formatting
    roads_data  = load_json("roads.json")
    node_names  = {n["id"]: n["name"] for n in roads_data["nodes"]}
    edge_lookup = {e["id"]: e for e in roads_data["edges"]}

    results = {}

    # 1. Shortest route: Dijkstra, pure distance
    try:
        d_res = run_dijkstra(graph, start_node, end_node, mode="distance")
        results["shortest_route"] = format_route(
            d_res, node_names, edge_lookup, "Dijkstra - Shortest Path", "shortest")
    except Exception as e:
        results["shortest_route"] = {"error": str(e), "path_nodes": []}

    # 2. Optimised route: A*, pure distance
    try:
        a_res = run_astar(graph, start_node, end_node, mode="distance")
        results["optimized_route"] = format_route(
            a_res, node_names, edge_lookup, "A* - Optimized Path", "optimized")
    except Exception as e:
        results["optimized_route"] = {"error": str(e), "path_nodes": []}

    # 3. Safest route: A*, risk-aware cost
    try:
        s_res = run_astar(graph, start_node, end_node, mode="risk_aware")
        results["safest_route"] = format_route(
            s_res, node_names, edge_lookup, "A* - Risk-Aware Safest Path", "safest")
    except Exception as e:
        results["safest_route"] = {"error": str(e), "path_nodes": []}

    results["shelter"]       = shelter
    results["disaster_type"] = disaster_type
    results["start_node"]    = start_node
    results["end_node"]      = end_node

    return jsonify(results)


def format_route(result, node_names, edge_lookup, algorithm_name, route_type):
    """
    Convert raw algorithm output to a dict the frontend can display.
    Calculates real total distance, travel time, and safety rating.
    """
    if not result or not result.get("path_found"):
        return {
            "error"      : "No path found - all routes may be blocked",
            "algorithm"  : algorithm_name,
            "path_nodes" : [],
            "path_edges" : []
        }

    path_nodes = result["path_nodes"]
    path_edges = result.get("path_edges", [])
    cost       = result.get("calculated_cost", 0)

    total_distance_km  = 0.0
    high_risk_segments = 0

    for edge_obj in path_edges:
        eid  = edge_obj["id"] if isinstance(edge_obj, dict) else edge_obj
        edge = edge_lookup.get(eid, {})
        # roads.json uses "distance" (not "distance_km")
        total_distance_km += edge.get("distance", edge.get("distance_km", 0))
        risk = edge.get("risk_level", "Normal")
        if risk in ("High", "Critical"):
            high_risk_segments += 1

    # Estimate time: average 40 km/h evacuation speed
    estimated_time_min = round((total_distance_km / 40) * 60)

    turn_by_turn = [node_names.get(n, n) for n in path_nodes]

    if route_type == "safest":
        safety_rating = "High" if high_risk_segments == 0 else "Moderate"
    elif route_type == "optimized":
        safety_rating = "Moderate"
    else:
        safety_rating = "Low" if high_risk_segments > 1 else "Moderate"

    return {
        "algorithm"          : algorithm_name,
        "path_nodes"         : path_nodes,
        "path_edges"         : [e["id"] if isinstance(e, dict) else e for e in path_edges],
        "total_distance_km"  : round(total_distance_km, 2),
        "estimated_time_min" : estimated_time_min,
        "cost"               : round(cost, 2),
        "nodes_visited"      : result.get("nodes_visited_count", len(path_nodes)),
        "runtime_ms"         : result.get("runtime_ms", 0),
        "high_risk_segments" : high_risk_segments,
        "safety_rating"      : safety_rating,
        "turn_by_turn"       : turn_by_turn
    }


# ---------------------------------------------------------------------------
# API: Evacuation status
# ---------------------------------------------------------------------------
@app.route("/api/evacuation-status", methods=["POST"])
def api_evacuation_status():
    body   = request.get_json()
    status = body.get("status", "Safe")
    valid  = ["Safe", "Evacuating", "Needs Assistance"]
    if status not in valid:
        return jsonify({"error": "Choose from " + str(valid)}), 400
    return jsonify({"status": status, "message": "Status updated to: " + status})


def get_local_ip():
    """Return this laptop's local Wi-Fi/LAN IP address."""
    import socket
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("8.8.8.8", 80))
        return s.getsockname()[0]
    except Exception:
        try:
            return socket.gethostbyname(socket.gethostname())
        except Exception:
            return "YOUR-LAPTOP-IP"
    finally:
        s.close()


# ---------------------------------------------------------------------------
# Run
# ---------------------------------------------------------------------------
if __name__ == "__main__":
    local_ip = get_local_ip()
    print("=" * 55)
    print("  Smart Disaster Evacuation Route Planner")
    print("=" * 55)
    print("  This laptop   : http://127.0.0.1:5000")
    print(f"  Other laptops : http://{local_ip}:5000")
    print("  (Both laptops must be on the same Wi-Fi / hotspot)")
    print("  Press CTRL+C to stop the server")
    print("=" * 55)
    app.run(debug=True, host="0.0.0.0", port=5000)
