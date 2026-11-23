"""
SMART DISASTER EVACUATION ROUTE PLANNER
Subject: CSA0624 - Design and Analysis of Algorithms

astar.py - A* (A-Star) Heuristic Search Algorithm
Evaluates f(n) = g(n) + h(n) with Great-Circle Haversine Heuristic.
"""

import heapq
import time
from algorithms.risk_scoring import haversine_distance

def run_astar(graph, start_id, goal_id, mode="distance"):
    """
    Executes A* search algorithm from start_id to goal_id.
    
    Heuristic Function h(n):
        Straight-line Haversine distance from node n to the destination shelter.
        Because straight-line spherical distance is the shortest possible physical distance,
        h(n) <= h*(n) (Admissible), guaranteeing an optimal path while expanding fewer nodes.
    """
    start_time = time.perf_counter()

    if start_id not in graph.nodes or goal_id not in graph.nodes:
        return {"path_found": False, "error": "Invalid start or destination node."}

    goal_node = graph.nodes[goal_id]

    def heuristic(node_id):
        node = graph.nodes[node_id]
        return haversine_distance(node["lat"], node["lng"], goal_node["lat"], goal_node["lng"])

    # g_score[n] = exact cost from start to n
    g_score = {nid: float("inf") for nid in graph.nodes}
    f_score = {nid: float("inf") for nid in graph.nodes}
    prev_node = {nid: None for nid in graph.nodes}
    prev_edge = {nid: None for nid in graph.nodes}

    g_score[start_id] = 0.0
    f_score[start_id] = heuristic(start_id)

    # Priority queue stores: (f_score, node_id)
    open_heap = [(f_score[start_id], start_id)]
    open_set = {start_id}
    closed_set = set()
    visited_order = []

    while open_heap:
        _, current = heapq.heappop(open_heap)

        if current in closed_set:
            continue

        open_set.discard(current)
        closed_set.add(current)
        visited_order.append(current)

        # Target shelter reached!
        if current == goal_id:
            break

        # Explore outgoing road edges
        for edge in graph.adj.get(current, []):
            neighbor = edge["to"] if edge["from"] == current else edge["from"]

            if neighbor in closed_set:
                continue

            weight = graph.get_edge_weight(edge, mode=mode)
            if weight == float("inf"):
                continue  # Impassable or blocked road

            tentative_g = g_score[current] + weight

            if tentative_g < g_score[neighbor]:
                prev_node[neighbor] = current
                prev_edge[neighbor] = edge
                g_score[neighbor] = tentative_g
                h_val = heuristic(neighbor)
                f_score[neighbor] = tentative_g + h_val

                if neighbor not in open_set:
                    open_set.add(neighbor)
                    heapq.heappush(open_heap, (f_score[neighbor], neighbor))

    end_time = time.perf_counter()
    runtime_ms = round((end_time - start_time) * 1000.0, 3)

    # Path reconstruction
    path_nodes = []
    path_edges = []
    curr = goal_id

    if g_score[goal_id] != float("inf"):
        while curr is not None:
            path_nodes.insert(0, curr)
            edge = prev_edge[curr]
            if edge:
                path_edges.insert(0, edge)
            curr = prev_node[curr]

    path_found = len(path_nodes) > 0 and path_nodes[0] == start_id

    return {
        "algorithm": "A* Search Algorithm",
        "mode": mode,
        "path_found": path_found,
        "path_nodes": path_nodes if path_found else [],
        "path_edges": path_edges if path_found else [],
        "calculated_cost": round(g_score[goal_id], 2) if path_found else float("inf"),
        "nodes_visited_count": len(visited_order),
        "visited_order": visited_order,
        "runtime_ms": runtime_ms
    }
