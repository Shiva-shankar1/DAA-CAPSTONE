"""
SMART DISASTER EVACUATION ROUTE PLANNER
Subject: CSA0624 - Design and Analysis of Algorithms

dijkstra.py - Dijkstra's Single-Source Shortest Path Algorithm
Implemented from scratch using Min-Heap priority queue.
"""

import heapq
import time

def run_dijkstra(graph, start_id, goal_id, mode="distance"):
    """
    Executes Dijkstra's algorithm from start_id to goal_id.
    
    Parameters:
        graph (RoadGraph): The road network graph.
        start_id (str): Starting node ID (e.g. 'N1').
        goal_id (str): Destination shelter node ID (e.g. 'N15').
        mode (str): 'distance' (pure shortest path) or 'risk_aware' (penalized safety).
        
    Returns:
        dict: Path results including pathNodes, pathEdges, totalDistance, cost, nodesVisited, runtime.
    """
    start_time = time.perf_counter()

    if start_id not in graph.nodes or goal_id not in graph.nodes:
        return {"path_found": False, "error": "Invalid start or destination node."}

    # dist[v] stores shortest known distance from start_id to v
    dist = {nid: float("inf") for nid in graph.nodes}
    prev_node = {nid: None for nid in graph.nodes}
    prev_edge = {nid: None for nid in graph.nodes}
    visited = set()
    visited_order = []

    dist[start_id] = 0.0

    # Min-Heap stores tuples: (current_cost, node_id)
    pq = [(0.0, start_id)]

    while pq:
        current_cost, u = heapq.heappop(pq)

        if u in visited:
            continue

        visited.add(u)
        visited_order.append(u)

        # Early exit when destination is reached
        if u == goal_id:
            break

        if current_cost > dist[u]:
            continue

        # Relax all outgoing edges
        for edge in graph.adj.get(u, []):
            v = edge["to"] if edge["from"] == u else edge["from"]

            if v in visited:
                continue

            weight = graph.get_edge_weight(edge, mode=mode)
            if weight == float("inf"):
                continue  # Skip blocked or impassable road

            alt = dist[u] + weight
            if alt < dist[v]:
                dist[v] = alt
                prev_node[v] = u
                prev_edge[v] = edge
                heapq.heappush(pq, (alt, v))

    end_time = time.perf_counter()
    runtime_ms = round((end_time - start_time) * 1000.0, 3)

    # Reconstruct path from goal back to start
    path_nodes = []
    path_edges = []
    curr = goal_id

    if dist[goal_id] != float("inf"):
        while curr is not None:
            path_nodes.insert(0, curr)
            edge = prev_edge[curr]
            if edge:
                path_edges.insert(0, edge)
            curr = prev_node[curr]

    path_found = len(path_nodes) > 0 and path_nodes[0] == start_id

    return {
        "algorithm": "Dijkstra's Algorithm",
        "mode": mode,
        "path_found": path_found,
        "path_nodes": path_nodes if path_found else [],
        "path_edges": path_edges if path_found else [],
        "calculated_cost": round(dist[goal_id], 2) if path_found else float("inf"),
        "nodes_visited_count": len(visited_order),
        "visited_order": visited_order,
        "runtime_ms": runtime_ms
    }
