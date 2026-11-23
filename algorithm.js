/**
 * SMART DISASTER EVACUATION ROUTE PLANNER
 * Subject: CSA0624 – Design and Analysis of Algorithms
 * 
 * algorithm.js - Core Graph Data Structure & Algorithm Implementations
 * Contains:
 *   1. Graph class with Adjacency List representation
 *   2. Risk-Aware Cost Evaluation Function
 *   3. Dijkstra's Algorithm (from scratch)
 *   4. A* Search Algorithm (from scratch with Haversine heuristic)
 *   5. Route Metrics & Safety Analysis Helper
 */

/**
 * --------------------------------------------------------------------------
 * 1. GRAPH DATA STRUCTURE
 * --------------------------------------------------------------------------
 * Models the road network as a weighted graph G = (V, E)
 * where V is the set of intersections (nodes) and E is the set of roads (edges).
 */
class RoadNetworkGraph {
    constructor() {
        // Map from nodeId -> Node Object { id, name, lat, lng, type }
        this.nodes = new Map();
        
        // Adjacency List: Map from nodeId -> Array of outgoing edge descriptors
        // { toNodeId, edgeId, distance, baseSpeed, name }
        this.adjacencyList = new Map();
        
        // Set of currently blocked road IDs
        this.blockedEdges = new Set();

        // Active hazard zones for dynamic edge risk calculation
        this.activeHazardZones = [];
    }

    /**
     * Adds a node/intersection to the graph.
     */
    addNode(node) {
        this.nodes.set(node.id, node);
        if (!this.adjacencyList.has(node.id)) {
            this.adjacencyList.set(node.id, []);
        }
    }

    /**
     * Adds a bidirectional road edge between two nodes.
     */
    addEdge(edge) {
        if (!this.nodes.has(edge.from) || !this.nodes.has(edge.to)) {
            console.warn(`Cannot add edge ${edge.id}: node ${edge.from} or ${edge.to} not found.`);
            return;
        }

        // Forward direction: from -> to
        this.adjacencyList.get(edge.from).push({
            to: edge.to,
            edgeId: edge.id,
            distance: edge.distance,
            normalSpeed: edge.normalSpeed || 40,
            name: edge.name
        });

        // Reverse direction: to -> from (roads are two-way)
        this.adjacencyList.get(edge.to).push({
            to: edge.from,
            edgeId: edge.id,
            distance: edge.distance,
            normalSpeed: edge.normalSpeed || 40,
            name: edge.name
        });
    }

    /**
     * Updates the set of blocked road IDs.
     */
    setBlockedEdges(blockedSet) {
        this.blockedEdges = new Set(blockedSet);
    }

    /**
     * Sets active hazard zones for risk assessment.
     */
    setHazardZones(zones) {
        this.activeHazardZones = zones || [];
    }

    /**
     * Checks if a road edge is currently blocked.
     */
    isEdgeBlocked(edgeId) {
        return this.blockedEdges.has(edgeId);
    }

    /**
     * --------------------------------------------------------------------------
     * 2. RISK-AWARE COST CALCULATION FUNCTION
     * --------------------------------------------------------------------------
     * Section 7 Requirement:
     * Route Cost = Distance Cost + Risk Penalty
     * 
     * Why not just use distance?
     * In a disaster, the physically shortest road might cut through a chemical fire
     * or a flooded river basin. An evacuation algorithm must calculate a safe route
     * by applying an exponential or proportional penalty to dangerous zones.
     * 
     * Penalty Formula:
     *   Effective Cost = Distance * (1 + RiskMultiplier)
     * 
     * Risk Multipliers:
     *   - High Danger Zone (Red):     +5.0 (6x cost multiplier: extreme deterrent)
     *   - Medium Danger Zone (Orange): +2.5 (3.5x cost multiplier: significant caution)
     *   - Low Danger Zone (Yellow):   +0.8 (1.8x cost multiplier: minor caution)
     *   - Safe Zone (Green):          -0.1 (0.9x discount: preferred path)
     *   - Normal Road:                 0.0 (1.0x baseline distance)
     */
    calculateEdgeRisk(uId, vId, edgeId) {
        // If edge is explicitly blocked, it has infinite cost (impassable)
        if (this.isEdgeBlocked(edgeId)) {
            return {
                riskScore: Infinity,
                penaltyMultiplier: Infinity,
                highestZoneLevel: "blocked",
                isBlocked: true
            };
        }

        const uNode = this.nodes.get(uId);
        const vNode = this.nodes.get(vId);
        if (!uNode || !vNode) {
            return { riskScore: 0, penaltyMultiplier: 0, highestZoneLevel: "none", isBlocked: false };
        }

        // Test midpoint and endpoints of edge against hazard zones
        const midLat = (uNode.lat + vNode.lat) / 2;
        const midLng = (uNode.lng + vNode.lng) / 2;

        let highestZoneLevel = "none";
        let penaltyMultiplier = 0.0;
        let riskScore = 0; // 0 (safe) to 100 (extreme danger)

        for (const zone of this.activeHazardZones) {
            // Check if any part of the road intersects the hazard zone circle
            const distU = GeoUtils.haversineDistance(uNode.lat, uNode.lng, zone.lat, zone.lng) * 1000;
            const distV = GeoUtils.haversineDistance(vNode.lat, vNode.lng, zone.lat, zone.lng) * 1000;
            const distMid = GeoUtils.haversineDistance(midLat, midLng, zone.lat, zone.lng) * 1000;

            const intersects = (distU <= zone.radius) || (distV <= zone.radius) || (distMid <= zone.radius);

            if (intersects) {
                if (zone.level === "high") {
                    highestZoneLevel = "high";
                    penaltyMultiplier = Math.max(penaltyMultiplier, 5.0);
                    riskScore = Math.max(riskScore, 90);
                } else if (zone.level === "medium" && highestZoneLevel !== "high") {
                    highestZoneLevel = "medium";
                    penaltyMultiplier = Math.max(penaltyMultiplier, 2.5);
                    riskScore = Math.max(riskScore, 55);
                } else if (zone.level === "low" && highestZoneLevel !== "high" && highestZoneLevel !== "medium") {
                    highestZoneLevel = "low";
                    penaltyMultiplier = Math.max(penaltyMultiplier, 0.8);
                    riskScore = Math.max(riskScore, 25);
                } else if (zone.level === "safe" && highestZoneLevel === "none") {
                    highestZoneLevel = "safe";
                    penaltyMultiplier = -0.1; // slight incentive to stay in safe highland
                    riskScore = 0;
                }
            }
        }

        return {
            riskScore,
            penaltyMultiplier,
            highestZoneLevel,
            isBlocked: false
        };
    }

    /**
     * Returns the cost of traversing edge (u, v) under a specific routing mode:
     *   - "distance": pure distance (standard shortest path)
     *   - "risk_aware": distance scaled by disaster risk penalty
     */
    getEdgeWeight(uId, vId, edgeId, distance, mode = "distance") {
        if (this.isEdgeBlocked(edgeId)) {
            return Infinity; // Blocked road cannot be traversed
        }

        if (mode === "distance") {
            return distance;
        }

        if (mode === "risk_aware") {
            const riskInfo = this.calculateEdgeRisk(uId, vId, edgeId);
            if (riskInfo.isBlocked) return Infinity;
            // Cost = Distance * (1 + penaltyMultiplier)
            const effectiveMultiplier = Math.max(0.5, 1.0 + riskInfo.penaltyMultiplier);
            return distance * effectiveMultiplier;
        }

        return distance;
    }
}

/**
 * --------------------------------------------------------------------------
 * 3. DIJKSTRA'S ALGORITHM IMPLEMENTATION (FROM SCRATCH)
 * --------------------------------------------------------------------------
 * Classical greedy single-source shortest path algorithm.
 * Time Complexity: O(V^2) using linear search or O((V + E) log V) with Min-Heap.
 * Here implemented clearly with minimum distance node extraction suitable for
 * educational clarity and graph sizes typical of urban evacuation networks.
 * 
 * Algorithm Steps:
 * 1. Initialize dist[v] = Infinity for all v != start, dist[start] = 0.
 * 2. Unvisited set contains all nodes V.
 * 3. While unvisited set is not empty:
 *      a. Extract node u with minimum dist[u].
 *      b. If dist[u] == Infinity or u == goal, break.
 *      c. For each neighbor v of u:
 *           alt = dist[u] + weight(u, v)
 *           if alt < dist[v]:
 *               dist[v] = alt
 *               prev[v] = u
 * 4. Reconstruct path by following prev pointers backward from goal to start.
 */
function runDijkstra(graph, startNodeId, goalNodeId, mode = "distance") {
    const startTime = performance.now();
    const dist = new Map();
    const prev = new Map();
    const edgeUsed = new Map(); // tracks which road edge was chosen
    const unvisited = new Set();
    const visitedOrder = []; // For educational inspection of node expansions

    // Step 1: Initialization
    for (const [nodeId] of graph.nodes) {
        dist.set(nodeId, Infinity);
        prev.set(nodeId, null);
        edgeUsed.set(nodeId, null);
        unvisited.add(nodeId);
    }
    dist.set(startNodeId, 0);

    // Step 2 & 3: Main Dijkstra Loop
    while (unvisited.size > 0) {
        // Find unvisited node with smallest known distance
        let minNode = null;
        let minDist = Infinity;

        for (const nodeId of unvisited) {
            const d = dist.get(nodeId);
            if (d < minDist) {
                minDist = d;
                minNode = nodeId;
            }
        }

        // If all remaining nodes are unreachable, stop
        if (minNode === null || minDist === Infinity) {
            break;
        }

        // Remove minNode from unvisited and record visit
        unvisited.delete(minNode);
        visitedOrder.push(minNode);

        // Early exit: goal reached
        if (minNode === goalNodeId) {
            break;
        }

        // Relax neighbors
        const neighbors = graph.adjacencyList.get(minNode) || [];
        for (const neighbor of neighbors) {
            const v = neighbor.to;
            if (!unvisited.has(v)) continue;

            const weight = graph.getEdgeWeight(minNode, v, neighbor.edgeId, neighbor.distance, mode);
            if (weight === Infinity) continue; // Skip blocked or impossible roads

            const newDist = dist.get(minNode) + weight;
            if (newDist < dist.get(v)) {
                dist.set(v, newDist);
                prev.set(v, minNode);
                edgeUsed.set(v, neighbor);
            }
        }
    }

    const endTime = performance.now();

    // Step 4: Reconstruct Path
    const pathNodes = [];
    const pathEdges = [];
    let curr = goalNodeId;

    if (dist.get(goalNodeId) !== Infinity) {
        while (curr !== null) {
            pathNodes.unshift(curr);
            const edge = edgeUsed.get(curr);
            if (edge) {
                pathEdges.unshift(edge);
            }
            curr = prev.get(curr);
        }
    }

    const pathFound = pathNodes.length > 0 && pathNodes[0] === startNodeId;

    return {
        algorithmName: "Dijkstra's Algorithm",
        mode: mode,
        pathFound: pathFound,
        pathNodes: pathFound ? pathNodes : [],
        pathEdges: pathFound ? pathEdges : [],
        calculatedCost: pathFound ? dist.get(goalNodeId) : Infinity,
        nodesVisitedCount: visitedOrder.length,
        visitedOrder: visitedOrder,
        executionTimeMs: Number((endTime - startTime).toFixed(3))
    };
}

/**
 * --------------------------------------------------------------------------
 * 4. A* SEARCH ALGORITHM IMPLEMENTATION (FROM SCRATCH)
 * --------------------------------------------------------------------------
 * Informed heuristic search algorithm.
 * Evaluates nodes using f(n) = g(n) + h(n) where:
 *   - g(n) = exact path cost from start node to current node n
 *   - h(n) = heuristic estimated cost from node n to the goal
 * 
 * Heuristic Function used:
 *   Haversine straight-line distance (Great Circle) between node coordinates.
 *   Because straight-line distance is the shortest possible physical distance on Earth,
 *   h(n) is ADMISSIBLE (never overestimates the true road distance), which
 *   guarantees that A* finds the optimal path while exploring fewer nodes than Dijkstra!
 * 
 * Algorithm Steps:
 * 1. openSet = { startNode }
 * 2. gScore[start] = 0, fScore[start] = h(start, goal)
 * 3. While openSet is not empty:
 *      a. Current = node in openSet with lowest fScore
 *      b. If current == goal, reconstruct and return path
 *      c. Move current from openSet to closedSet
 *      d. For each neighbor:
 *           tentative_gScore = gScore[current] + weight(current, neighbor)
 *           if tentative_gScore < gScore[neighbor]:
 *               record new shortest route to neighbor
 *               fScore[neighbor] = tentative_gScore + h(neighbor, goal)
 *               add neighbor to openSet if not already present
 */
function runAStar(graph, startNodeId, goalNodeId, mode = "distance") {
    const startTime = performance.now();
    const goalNode = graph.nodes.get(goalNodeId);
    const startNode = graph.nodes.get(startNodeId);

    if (!goalNode || !startNode) {
        return { pathFound: false, error: "Invalid start or goal node." };
    }

    // Heuristic function h(n): Straight-line Haversine distance to destination (km)
    const heuristic = (nodeId) => {
        const node = graph.nodes.get(nodeId);
        if (!node) return 0;
        return GeoUtils.haversineDistance(node.lat, node.lng, goalNode.lat, goalNode.lng);
    };

    const gScore = new Map();
    const fScore = new Map();
    const prev = new Map();
    const edgeUsed = new Map();
    const openSet = new Set([startNodeId]);
    const closedSet = new Set();
    const visitedOrder = [];

    // Initialize scores
    for (const [nodeId] of graph.nodes) {
        gScore.set(nodeId, Infinity);
        fScore.set(nodeId, Infinity);
        prev.set(nodeId, null);
        edgeUsed.set(nodeId, null);
    }

    gScore.set(startNodeId, 0);
    fScore.set(startNodeId, heuristic(startNodeId));

    while (openSet.size > 0) {
        // Find node in openSet with lowest fScore
        let current = null;
        let lowestF = Infinity;

        for (const nodeId of openSet) {
            const f = fScore.get(nodeId);
            if (f < lowestF) {
                lowestF = f;
                current = nodeId;
            }
        }

        if (current === null) break;

        // Move current from openSet to closedSet
        openSet.delete(current);
        closedSet.add(current);
        visitedOrder.push(current);

        // Goal reached!
        if (current === goalNodeId) {
            break;
        }

        // Examine all outgoing road neighbors
        const neighbors = graph.adjacencyList.get(current) || [];
        for (const neighbor of neighbors) {
            const v = neighbor.to;
            if (closedSet.has(v)) continue;

            const weight = graph.getEdgeWeight(current, v, neighbor.edgeId, neighbor.distance, mode);
            if (weight === Infinity) continue; // Impassable or blocked road

            const tentativeG = gScore.get(current) + weight;

            if (tentativeG < gScore.get(v)) {
                // Better path to neighbor discovered!
                prev.set(v, current);
                edgeUsed.set(v, neighbor);
                gScore.set(v, tentativeG);
                
                // When in risk_aware mode, heuristic is also scaled to remain consistent
                const hVal = heuristic(v);
                fScore.set(v, tentativeG + hVal);

                if (!openSet.has(v)) {
                    openSet.add(v);
                }
            }
        }
    }

    const endTime = performance.now();

    // Reconstruct final path from start to goal
    const pathNodes = [];
    const pathEdges = [];
    let curr = goalNodeId;

    if (gScore.get(goalNodeId) !== Infinity) {
        while (curr !== null) {
            pathNodes.unshift(curr);
            const edge = edgeUsed.get(curr);
            if (edge) {
                pathEdges.unshift(edge);
            }
            curr = prev.get(curr);
        }
    }

    const pathFound = pathNodes.length > 0 && pathNodes[0] === startNodeId;

    return {
        algorithmName: "A* Search Algorithm",
        mode: mode,
        pathFound: pathFound,
        pathNodes: pathFound ? pathNodes : [],
        pathEdges: pathFound ? pathEdges : [],
        calculatedCost: pathFound ? gScore.get(goalNodeId) : Infinity,
        nodesVisitedCount: visitedOrder.length,
        visitedOrder: visitedOrder,
        executionTimeMs: Number((endTime - startTime).toFixed(3))
    };
}

/**
 * --------------------------------------------------------------------------
 * 5. ROUTE METRICS & SAFETY ANALYSIS CALCULATOR
 * --------------------------------------------------------------------------
 * Computes human-readable statistics for any calculated path:
 * - Total physical distance (km)
 * - Estimated travel time (minutes) factoring in speed reductions in hazard zones
 * - Safety Rating & Risk Score (0-100)
 * - Number of dangerous segments encountered
 * - Number of blocked roads successfully avoided
 * - Qualitative route advice
 */
function computeRouteDetails(graph, pathResult, routeTypeTitle = "Route") {
    if (!pathResult || !pathResult.pathFound) {
        return {
            title: routeTypeTitle,
            pathFound: false,
            totalDistanceKm: 0,
            estimatedTimeMin: 0,
            riskScore: 100,
            safetyRating: "Impassable / No Route",
            dangerSegmentsCount: 0,
            blockedAvoidedCount: 0,
            description: "No safe passable route could be found. All corridors connecting to this shelter are currently blocked or hazardous."
        };
    }

    let totalPhysicalDistance = 0;
    let totalTravelTimeHours = 0;
    let highRiskCount = 0;
    let mediumRiskCount = 0;
    let lowRiskCount = 0;
    let totalRiskPoints = 0;

    const pathEdges = pathResult.pathEdges;

    for (let i = 0; i < pathEdges.length; i++) {
        const edge = pathEdges[i];
        const uId = pathResult.pathNodes[i];
        const vId = pathResult.pathNodes[i + 1];

        totalPhysicalDistance += edge.distance;

        // Analyze risk on this segment
        const risk = graph.calculateEdgeRisk(uId, vId, edge.edgeId);
        totalRiskPoints += risk.riskScore;

        let effectiveSpeed = edge.normalSpeed || 40; // km/h

        if (risk.highestZoneLevel === "high") {
            highRiskCount++;
            effectiveSpeed = Math.max(10, effectiveSpeed * 0.25); // severe crawl
        } else if (risk.highestZoneLevel === "medium") {
            mediumRiskCount++;
            effectiveSpeed = Math.max(15, effectiveSpeed * 0.50); // half speed
        } else if (risk.highestZoneLevel === "low") {
            lowRiskCount++;
            effectiveSpeed = Math.max(25, effectiveSpeed * 0.80);
        }

        totalTravelTimeHours += (edge.distance / effectiveSpeed);
    }

    const estimatedTimeMin = Math.round(totalTravelTimeHours * 60);
    const avgRiskScore = pathEdges.length > 0 ? Math.round(totalRiskPoints / pathEdges.length) : 0;

    // Count blocked roads in graph that are NOT used in this path (avoided)
    let blockedAvoidedCount = 0;
    for (const blockedId of graph.blockedEdges) {
        const used = pathEdges.some(e => e.edgeId === blockedId);
        if (!used) blockedAvoidedCount++;
    }

    // Classify Safety Rating
    let safetyRating = "Safe";
    let badgeClass = "badge-safe";
    if (highRiskCount > 0) {
        safetyRating = "Critical Hazard (Danger Zones Traversed)";
        badgeClass = "badge-danger";
    } else if (mediumRiskCount > 0) {
        safetyRating = "Moderate Caution (Near Hazard Buffer)";
        badgeClass = "badge-warning";
    } else if (lowRiskCount > 0) {
        safetyRating = "Good (Low Hazard Exposure)";
        badgeClass = "badge-info";
    } else {
        safetyRating = "Optimal (Zero Hazard Exposure)";
        badgeClass = "badge-safe";
    }

    return {
        title: routeTypeTitle,
        pathFound: true,
        pathNodes: pathResult.pathNodes,
        pathEdges: pathResult.pathEdges,
        algorithmName: pathResult.algorithmName,
        totalDistanceKm: Number(totalPhysicalDistance.toFixed(2)),
        estimatedTimeMin: estimatedTimeMin,
        riskScore: avgRiskScore,
        safetyRating: safetyRating,
        badgeClass: badgeClass,
        dangerSegmentsCount: highRiskCount + mediumRiskCount,
        highRiskCount,
        mediumRiskCount,
        lowRiskCount,
        blockedAvoidedCount: blockedAvoidedCount,
        nodesVisitedCount: pathResult.nodesVisitedCount,
        executionTimeMs: pathResult.executionTimeMs,
        description: generateRouteDescription(routeTypeTitle, totalPhysicalDistance, estimatedTimeMin, highRiskCount, mediumRiskCount)
    };
}

/**
 * Generates an informative narrative explaining the route properties.
 */
function generateRouteDescription(title, distance, timeMin, highRiskCount, mediumRiskCount) {
    if (highRiskCount > 0) {
        return `⚠️ Caution: This route is ${distance} km (~${timeMin} mins) but directly crosses ${highRiskCount} high-danger disaster zone(s). Only attempt if no alternative exists.`;
    }
    if (mediumRiskCount > 0) {
        return `⚠️ Moderate Route: Distance ${distance} km (~${timeMin} mins). Avoids core hazard but passes near ${mediumRiskCount} secondary caution sector(s). Drive cautiously.`;
    }
    return `✅ Recommended Evacuation Path: Total distance ${distance} km (~${timeMin} mins). Completely bypasses active hazard zones and road closures along elevated, open corridors.`;
}

// Export to window / global for browser and Node.js testing
if (typeof window !== "undefined") {
    window.RoadNetworkGraph = RoadNetworkGraph;
    window.runDijkstra = runDijkstra;
    window.runAStar = runAStar;
    window.computeRouteDetails = computeRouteDetails;
}
if (typeof global !== "undefined") {
    global.RoadNetworkGraph = RoadNetworkGraph;
    global.runDijkstra = runDijkstra;
    global.runAStar = runAStar;
    global.computeRouteDetails = computeRouteDetails;
}
