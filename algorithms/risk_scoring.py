"""
SMART DISASTER EVACUATION ROUTE PLANNER
Subject: CSA0624 - Design and Analysis of Algorithms

risk_scoring.py - Graph Modelling & Risk-Aware Cost Evaluation
Calculates: Route Cost = Distance Cost + Risk Penalty + Congestion
"""

import math

def haversine_distance(lat1, lon1, lat2, lon2):
    """
    Calculates great-circle distance between two geographic coordinates in kilometers (km).
    Used as an admissible heuristic h(n) in A* search.
    """
    R = 6371.0  # Earth's mean radius in km
    d_lat = math.radians(lat2 - lat1)
    d_lon = math.radians(lon2 - lon1)
    a = (math.sin(d_lat / 2) ** 2 +
         math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) *
         math.sin(d_lon / 2) ** 2)
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return R * c

class RoadGraph:
    """
    Represents the urban road network as an adjacency list graph G = (V, E).
    """
    def __init__(self, nodes, edges):
        self.nodes = {n["id"]: n for n in nodes}
        self.adj = {n["id"]: [] for n in nodes}
        self.edges = {e["id"]: e for e in edges}
        self.blocked_edges = set()
        self.active_hazard_zones = []

        # Populate bidirectional adjacency list
        for edge in edges:
            u = edge["from"]
            v = edge["to"]
            if u in self.adj and v in self.adj:
                self.adj[u].append(edge)
                self.adj[v].append(edge)

            if edge.get("blocked", False):
                self.blocked_edges.add(edge["id"])

    def set_blocked_edges(self, blocked_set):
        self.blocked_edges = set(blocked_set)

    def set_hazard_zones(self, zones):
        self.active_hazard_zones = zones or []

    def is_blocked(self, edge_id):
        return edge_id in self.blocked_edges

    def calculate_edge_risk(self, edge):
        """
        Calculates hazard exposure for a road edge based on active disaster zones.
        Returns:
            penalty_multiplier (float): e.g. +5.0 for Critical, +3.0 for High, +1.5 for Medium
            highest_level (str): 'Critical', 'High', 'Medium', 'Low', 'Safe', 'Normal'
            risk_score (int): 0 to 100
        """
        if self.is_blocked(edge["id"]):
            return {"penalty": float("inf"), "level": "Blocked", "score": 100, "blocked": True}

        u = self.nodes.get(edge["from"])
        v = self.nodes.get(edge["to"])
        if not u or not v:
            return {"penalty": 0.0, "level": "Normal", "score": 0, "blocked": False}

        mid_lat = (u["lat"] + v["lat"]) / 2.0
        mid_lng = (u["lng"] + v["lng"]) / 2.0

        highest_level = "Normal"
        penalty = 0.0
        score = 0

        for zone in self.active_hazard_zones:
            # Check proximity to hazard center
            radius_km = zone.get("radius_meters", 1000) / 1000.0
            
            d_u = haversine_distance(u["lat"], u["lng"], zone["lat"], zone["lng"])
            d_v = haversine_distance(v["lat"], v["lng"], zone["lat"], zone["lng"])
            d_mid = haversine_distance(mid_lat, mid_lng, zone["lat"], zone["lng"])

            if d_u <= radius_km or d_v <= radius_km or d_mid <= radius_km:
                z_level = zone.get("risk_level", "Medium")
                z_penalty = zone.get("penalty_multiplier", 1.5)

                if z_level == "Critical":
                    highest_level = "Critical"
                    penalty = max(penalty, z_penalty)
                    score = max(score, 95)
                elif z_level == "High" and highest_level != "Critical":
                    highest_level = "High"
                    penalty = max(penalty, z_penalty)
                    score = max(score, 70)
                elif z_level == "Medium" and highest_level not in ["Critical", "High"]:
                    highest_level = "Medium"
                    penalty = max(penalty, z_penalty)
                    score = max(score, 45)
                elif z_level == "Low" and highest_level == "Normal":
                    highest_level = "Low"
                    penalty = max(penalty, z_penalty)
                    score = max(score, 20)
                elif z_level == "Safe" and highest_level == "Normal":
                    highest_level = "Safe"
                    penalty = min(penalty, -0.1)
                    score = 0

        return {"penalty": penalty, "level": highest_level, "score": score, "blocked": False}

    def get_edge_weight(self, edge, mode="distance"):
        """
        Returns edge weight according to chosen routing strategy:
        - 'distance': pure distance (km)
        - 'risk_aware': distance * (1 + penalty)
        """
        if self.is_blocked(edge["id"]):
            return float("inf")

        dist = edge["distance"]
        if mode == "distance":
            return dist

        if mode == "risk_aware":
            risk_info = self.calculate_edge_risk(edge)
            if risk_info["blocked"]:
                return float("inf")
            multiplier = max(0.5, 1.0 + risk_info["penalty"])
            return dist * multiplier

        return dist
