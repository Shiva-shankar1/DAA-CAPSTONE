/**
 * SMART DISASTER EVACUATION ROUTE PLANNER
 * Subject: CSA0624 – Design and Analysis of Algorithms
 * 
 * map.js - 100% Offline Standalone Interactive City Map Engine
 * Built with HTML5 Canvas & Vector Graphics.
 * Features:
 *   - Zero external CDN or internet dependencies (Works completely offline on Windows)
 *   - Realistic urban geography (River, Coastline, Bridges, Highlands, Districts)
 *   - Animated pulsing hazard zones (High/Medium/Low/Safe)
 *   - Interactive road network (Click road to toggle blockages, click node to set start)
 *   - Real-time animated evacuation vehicle tracking along safe route
 *   - Smooth pan & zoom controls
 */

class EvacuationMapManager {
    constructor(canvasContainerId, callbacks = {}) {
        this.container = document.getElementById(canvasContainerId);
        this.onMapClickCallback = callbacks.onMapClick || null;
        this.onShelterClickCallback = callbacks.onShelterClick || null;
        this.onRoadClickCallback = callbacks.onRoadClick || null;

        this.canvas = null;
        this.ctx = null;

        // View Transform State
        this.scale = 1.0;
        this.panX = 0;
        this.panY = 0;
        this.isDragging = false;
        this.dragStartX = 0;
        this.dragStartY = 0;

        // Map Layers State
        this.graph = null;
        this.hazardZones = [];
        this.blockedRoads = new Set();
        this.startNode = null;
        this.customStartPoint = null;
        this.selectedShelterId = null;
        this.routes = { safest: null, optimized: null, shortest: null };
        this.activeRouteKey = "safest";

        // Animation State
        this.animationFrameId = null;
        this.pulsePhase = 0;
        this.dashOffset = 0;

        // Vehicle / Evacuee Simulation State
        this.simulation = {
            isRunning: false,
            progress: 0, // 0.0 to 1.0 along the active route
            speed: 0.003, // progress increment per frame
            vehiclePos: null,
            targetRoute: null
        };

        this.initCanvas();
    }

    initCanvas() {
        if (!this.container) return;
        this.container.innerHTML = "";

        // Create HTML5 Canvas
        this.canvas = document.createElement("canvas");
        this.canvas.width = SIMULATION_DATA.canvas.width;
        this.canvas.height = SIMULATION_DATA.canvas.height;
        this.canvas.style.width = "100%";
        this.canvas.style.height = "100%";
        this.canvas.style.cursor = "crosshair";
        this.container.appendChild(this.canvas);

        this.ctx = this.canvas.getContext("2d");

        // Attach Mouse & Touch Listeners
        this.attachEventListeners();

        // Start render loop
        this.startRenderLoop();
    }

    attachEventListeners() {
        // Handle Clicks
        this.canvas.addEventListener("click", (e) => {
            const pos = this.getCanvasCoordinates(e);

            // 1. Check if user clicked a shelter
            for (const s of SIMULATION_DATA.shelters) {
                if (GeoUtils.canvasDistance(pos.x, pos.y, s.x, s.y) <= 20) {
                    if (this.onShelterClickCallback) {
                        this.onShelterClickCallback(s.id);
                    }
                    return;
                }
            }

            // 2. Otherwise trigger Map Click to set start point
            if (this.onMapClickCallback) {
                this.onMapClickCallback(pos.x, pos.y);
            }
        });

        // Handle Mouse Wheel Zoom
        this.canvas.addEventListener("wheel", (e) => {
            e.preventDefault();
            const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;
            this.scale = Math.min(Math.max(0.7, this.scale * zoomFactor), 2.5);
        }, { passive: false });

        // Tooltip hover detection
        this.canvas.addEventListener("mousemove", (e) => {
            const pos = this.getCanvasCoordinates(e);
            let hovering = false;

            for (const n of SIMULATION_DATA.nodes) {
                if (GeoUtils.canvasDistance(pos.x, pos.y, n.x, n.y) <= 12) {
                    this.canvas.style.cursor = "pointer";
                    this.hoveredNode = n;
                    hovering = true;
                    break;
                }
            }

            if (!hovering) {
                this.hoveredNode = null;
                this.canvas.style.cursor = "crosshair";
            }
        });
    }

    getCanvasCoordinates(e) {
        const rect = this.canvas.getBoundingClientRect();
        const clientX = e.clientX || (e.touches && e.touches[0].clientX);
        const clientY = e.clientY || (e.touches && e.touches[0].clientY);

        const x = (clientX - rect.left) * (this.canvas.width / rect.width);
        const y = (clientY - rect.top) * (this.canvas.height / rect.height);
        return { x, y };
    }

    startRenderLoop() {
        const render = () => {
            this.pulsePhase += 0.04;
            this.dashOffset -= 0.6;

            // Update Simulation Vehicle Progress
            if (this.simulation.isRunning) {
                this.simulation.progress += this.simulation.speed;
                if (this.simulation.progress >= 1.0) {
                    this.simulation.progress = 1.0;
                    this.simulation.isRunning = false;
                    if (window.onSimulationComplete) window.onSimulationComplete();
                }
            }

            this.draw();
            this.animationFrameId = requestAnimationFrame(render);
        };
        this.animationFrameId = requestAnimationFrame(render);
    }

    /**
     * MAIN CANVAS DRAW FUNCTION
     */
    draw() {
        const ctx = this.ctx;
        const w = this.canvas.width;
        const h = this.canvas.height;

        ctx.clearRect(0, 0, w, h);
        ctx.save();

        // Background
        ctx.fillStyle = "#0a1122";
        ctx.fillRect(0, 0, w, h);

        // 1. Draw Geography (Ocean, River, Highlands, Districts)
        this.drawGeography(ctx);

        // 2. Draw Active Hazard Zones (Pulsing circles)
        this.drawHazardZones(ctx);

        // 3. Draw Road Network (Edges)
        this.drawRoadNetwork(ctx);

        // 4. Draw Blocked Road Barriers
        this.drawBlockedRoads(ctx);

        // 5. Draw Calculated Evacuation Routes
        this.drawRoutes(ctx);

        // 6. Draw Graph Nodes (Intersections)
        this.drawNodes(ctx);

        // 7. Draw Emergency Shelters
        this.drawShelters(ctx);

        // 8. Draw Start Point Marker
        this.drawStartMarker(ctx);

        // 9. Draw Simulation Evacuation Vehicle
        this.drawSimulationVehicle(ctx);

        // 10. Draw Hover Tooltip
        this.drawTooltip(ctx);

        ctx.restore();
    }

    /**
     * 1. Draw Geography (Coast, River, Highlands)
     */
    drawGeography(ctx) {
        const geo = SIMULATION_DATA.geography;

        // Ocean
        ctx.fillStyle = "#0c2547";
        ctx.beginPath();
        geo.ocean.forEach((pt, i) => {
            if (i === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
        });
        ctx.closePath();
        ctx.fill();

        // River
        ctx.fillStyle = "#0e3a6c";
        ctx.strokeStyle = "#1b5a9c";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        geo.river.forEach((pt, i) => {
            if (i === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
        });
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // River Flow Wave Accents
        ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 14]);
        ctx.lineDashOffset = this.dashOffset;
        ctx.beginPath();
        ctx.moveTo(30, 350);
        ctx.bezierCurveTo(250, 330, 500, 310, 800, 400);
        ctx.stroke();
        ctx.setLineDash([]);

        // Highland Plateau
        ctx.fillStyle = "rgba(16, 185, 129, 0.06)";
        ctx.strokeStyle = "rgba(16, 185, 129, 0.2)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        geo.highlands.forEach((pt, i) => {
            if (i === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
        });
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // District Labels
        ctx.font = "bold 9px sans-serif";
        ctx.fillStyle = "rgba(148, 163, 184, 0.35)";
        ctx.textAlign = "center";
        geo.districts.forEach(d => {
            ctx.fillText(d.name, d.x, d.y);
        });
    }

    /**
     * 2. Draw Hazard Zones
     */
    drawHazardZones(ctx) {
        const pulse = Math.sin(this.pulsePhase) * 4;

        this.hazardZones.forEach(zone => {
            const r = zone.radius + pulse;

            ctx.beginPath();
            ctx.arc(zone.x, zone.y, r, 0, Math.PI * 2);

            if (zone.level === "high") {
                ctx.fillStyle = "rgba(239, 68, 68, 0.22)";
                ctx.strokeStyle = "rgba(239, 68, 68, 0.85)";
            } else if (zone.level === "medium") {
                ctx.fillStyle = "rgba(249, 115, 22, 0.18)";
                ctx.strokeStyle = "rgba(249, 115, 22, 0.75)";
            } else if (zone.level === "low") {
                ctx.fillStyle = "rgba(234, 179, 8, 0.14)";
                ctx.strokeStyle = "rgba(234, 179, 8, 0.65)";
            } else {
                ctx.fillStyle = "rgba(16, 185, 129, 0.12)";
                ctx.strokeStyle = "rgba(16, 185, 129, 0.65)";
                ctx.setLineDash([6, 6]);
            }

            ctx.lineWidth = 2;
            ctx.fill();
            ctx.stroke();
            ctx.setLineDash([]);

            // Label
            ctx.font = "bold 10px sans-serif";
            ctx.fillStyle = zone.level === "high" ? "#fca5a5" : (zone.level === "medium" ? "#fed7aa" : "#bbf7d0");
            ctx.textAlign = "center";
            ctx.fillText(zone.name.toUpperCase(), zone.x, zone.y - r - 4);
        });
    }

    /**
     * 3. Draw Road Network
     */
    drawRoadNetwork(ctx) {
        const nodeMap = new Map();
        SIMULATION_DATA.nodes.forEach(n => nodeMap.set(n.id, n));

        SIMULATION_DATA.edges.forEach(e => {
            if (this.blockedRoads.has(e.id)) return; // Drawn in blocked layer

            const u = nodeMap.get(e.from);
            const v = nodeMap.get(e.to);
            if (!u || !v) return;

            // Road Base
            ctx.strokeStyle = "#27354f";
            ctx.lineWidth = 6;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(u.x, u.y);
            ctx.lineTo(v.x, v.y);
            ctx.stroke();

            // Road Inner Lane
            ctx.strokeStyle = "#475978";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(u.x, u.y);
            ctx.lineTo(v.x, v.y);
            ctx.stroke();
        });
    }

    /**
     * 4. Draw Blocked Road Barriers
     */
    drawBlockedRoads(ctx) {
        const nodeMap = new Map();
        SIMULATION_DATA.nodes.forEach(n => nodeMap.set(n.id, n));

        SIMULATION_DATA.edges.forEach(e => {
            if (!this.blockedRoads.has(e.id)) return;

            const u = nodeMap.get(e.from);
            const v = nodeMap.get(e.to);
            if (!u || !v) return;

            // Red Dashed Impassable Road Line
            ctx.strokeStyle = "#dc2626";
            ctx.lineWidth = 5;
            ctx.setLineDash([8, 6]);
            ctx.beginPath();
            ctx.moveTo(u.x, u.y);
            ctx.lineTo(v.x, v.y);
            ctx.stroke();
            ctx.setLineDash([]);

            // Midpoint Barrier Cross ✕
            const mx = (u.x + v.x) / 2;
            const my = (u.y + v.y) / 2;

            ctx.fillStyle = "#ef4444";
            ctx.beginPath();
            ctx.arc(mx, my, 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = "#ffffff";
            ctx.lineWidth = 2;
            ctx.stroke();

            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 11px sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("✕", mx, my);
        });
    }

    /**
     * 5. Draw Evacuation Routes (Safe, A*, Dijkstra)
     */
    drawRoutes(ctx) {
        const nodeMap = new Map();
        SIMULATION_DATA.nodes.forEach(n => nodeMap.set(n.id, n));

        const drawSingleRoute = (routeData, color, lineWidth, isDashed, isSelected) => {
            if (!routeData || !routeData.pathFound || !routeData.pathNodes || routeData.pathNodes.length < 2) return;

            ctx.beginPath();
            routeData.pathNodes.forEach((nodeId, i) => {
                const n = nodeMap.get(nodeId);
                if (i === 0) ctx.moveTo(n.x, n.y);
                else ctx.lineTo(n.x, n.y);
            });

            ctx.strokeStyle = color;
            ctx.lineWidth = lineWidth + (isSelected ? 3 : 0);
            ctx.lineCap = "round";
            ctx.lineJoin = "round";

            if (isDashed) {
                ctx.setLineDash([10, 8]);
                ctx.lineDashOffset = this.dashOffset;
            } else {
                ctx.setLineDash([]);
            }

            ctx.shadowColor = color;
            ctx.shadowBlur = isSelected ? 12 : 4;
            ctx.stroke();
            ctx.shadowBlur = 0;
            ctx.setLineDash([]);
        };

        // Draw non-selected routes first, then active route on top
        if (this.activeRouteKey !== "shortest") {
            drawSingleRoute(this.routes.shortest, "#ef4444", 3, true, false);
        }
        if (this.activeRouteKey !== "optimized") {
            drawSingleRoute(this.routes.optimized, "#0ea5e9", 3.5, true, false);
        }
        if (this.activeRouteKey !== "safest") {
            drawSingleRoute(this.routes.safest, "#10b981", 4.5, false, false);
        }

        // Highlight selected route prominently
        if (this.activeRouteKey === "shortest") {
            drawSingleRoute(this.routes.shortest, "#ef4444", 5, true, true);
        } else if (this.activeRouteKey === "optimized") {
            drawSingleRoute(this.routes.optimized, "#38bdf8", 5.5, true, true);
        } else {
            drawSingleRoute(this.routes.safest, "#10b981", 6, false, true);
        }
    }

    /**
     * 6. Draw Nodes (Intersections)
     */
    drawNodes(ctx) {
        SIMULATION_DATA.nodes.forEach(n => {
            const isHovered = (this.hoveredNode && this.hoveredNode.id === n.id);

            ctx.beginPath();
            ctx.arc(n.x, n.y, isHovered ? 7 : 5, 0, Math.PI * 2);
            ctx.fillStyle = isHovered ? "#38bdf8" : "#94a3b8";
            ctx.fill();
            ctx.strokeStyle = "#0f172a";
            ctx.lineWidth = 2;
            ctx.stroke();

            // Label
            ctx.font = isHovered ? "bold 11px sans-serif" : "9px sans-serif";
            ctx.fillStyle = isHovered ? "#ffffff" : "#64748b";
            ctx.textAlign = "center";
            ctx.fillText(n.id, n.x, n.y + 14);
        });
    }

    /**
     * 7. Draw Emergency Shelters
     */
    drawShelters(ctx) {
        SIMULATION_DATA.shelters.forEach(s => {
            const isSelected = (s.id === this.selectedShelterId);

            // Outer Ring
            ctx.beginPath();
            ctx.arc(s.x, s.y, isSelected ? 18 : 14, 0, Math.PI * 2);
            ctx.fillStyle = isSelected ? "#059669" : "#047857";
            ctx.fill();
            ctx.strokeStyle = isSelected ? "#fbbf24" : "#ffffff";
            ctx.lineWidth = isSelected ? 3 : 2;
            ctx.shadowColor = isSelected ? "#fbbf24" : "rgba(0,0,0,0.5)";
            ctx.shadowBlur = isSelected ? 12 : 4;
            ctx.stroke();
            ctx.shadowBlur = 0;

            // Icon
            ctx.font = "14px sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("⛺", s.x, s.y);

            // Name Tag
            ctx.font = isSelected ? "bold 11px sans-serif" : "10px sans-serif";
            ctx.fillStyle = isSelected ? "#34d399" : "#e2e8f0";
            ctx.textAlign = "center";
            ctx.fillText(s.name.split(" ")[0] + " Shelter", s.x, s.y - (isSelected ? 22 : 18));
        });
    }

    /**
     * 8. Draw Start Point Marker
     */
    drawStartMarker(ctx) {
        const node = this.startNode;
        if (!node) return;

        const pulse = Math.sin(this.pulsePhase * 1.5) * 4;

        // Pulsing halo
        ctx.beginPath();
        ctx.arc(node.x, node.y, 18 + pulse, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(244, 63, 94, 0.25)";
        ctx.fill();

        // Pin Base
        ctx.beginPath();
        ctx.arc(node.x, node.y, 14, 0, Math.PI * 2);
        ctx.fillStyle = "#f43f5e";
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.font = "13px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("📍", node.x, node.y);

        ctx.font = "bold 11px sans-serif";
        ctx.fillStyle = "#fda4af";
        ctx.textAlign = "center";
        ctx.fillText("YOU ARE HERE", node.x, node.y - 18);
    }

    /**
     * 9. Draw Simulation Vehicle Animation
     */
    drawSimulationVehicle(ctx) {
        const activeRoute = this.routes[this.activeRouteKey];
        if (!activeRoute || !activeRoute.pathFound || !activeRoute.pathNodes || activeRoute.pathNodes.length < 2) return;

        const nodeMap = new Map();
        SIMULATION_DATA.nodes.forEach(n => nodeMap.set(n.id, n));

        // Calculate vehicle position along multiline path based on progress (0 to 1)
        const coords = activeRoute.pathNodes.map(id => nodeMap.get(id));
        let totalLen = 0;
        const segmentLengths = [];

        for (let i = 0; i < coords.length - 1; i++) {
            const d = GeoUtils.canvasDistance(coords[i].x, coords[i].y, coords[i + 1].x, coords[i + 1].y);
            segmentLengths.push(d);
            totalLen += d;
        }

        const targetDist = this.simulation.progress * totalLen;
        let accum = 0;
        let vx = coords[0].x;
        let vy = coords[0].y;

        for (let i = 0; i < segmentLengths.length; i++) {
            if (accum + segmentLengths[i] >= targetDist) {
                const segProgress = (targetDist - accum) / segmentLengths[i];
                vx = coords[i].x + (coords[i + 1].x - coords[i].x) * segProgress;
                vy = coords[i].y + (coords[i + 1].y - coords[i].y) * segProgress;
                break;
            }
            accum += segmentLengths[i];
        }

        // Draw Vehicle Icon & Beacon
        ctx.beginPath();
        ctx.arc(vx, vy, 12, 0, Math.PI * 2);
        ctx.fillStyle = "#38bdf8";
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.shadowColor = "#38bdf8";
        ctx.shadowBlur = 10;
        ctx.stroke();
        ctx.shadowBlur = 0;

        ctx.font = "14px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("🚑", vx, vy);
    }

    /**
     * 10. Draw Hover Tooltip
     */
    drawTooltip(ctx) {
        if (!this.hoveredNode) return;
        const n = this.hoveredNode;

        const text = `${n.name} (${n.id})`;
        ctx.font = "bold 11px sans-serif";
        const width = ctx.measureText(text).width + 16;

        ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
        ctx.fillRect(n.x - width / 2, n.y - 32, width, 22);
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 1;
        ctx.strokeRect(n.x - width / 2, n.y - 32, width, 22);

        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(text, n.x, n.y - 21);
    }

    // API methods called by script.js
    renderRoadNetwork(graph, nodes, edges) {
        this.graph = graph;
    }

    renderHazardZones(hazardZones) {
        this.hazardZones = hazardZones || [];
    }

    renderBlockedRoads(graph, nodes, edges) {
        this.blockedRoads = new Set(graph.blockedEdges);
    }

    renderShelters(shelters, selectedId) {
        this.selectedShelterId = selectedId;
    }

    renderStartLocation(node) {
        this.startNode = node;
    }

    renderRoutes(routes, activeKey = "safest") {
        this.routes = routes;
        this.activeRouteKey = activeKey;
    }

    startSimulation() {
        this.simulation.isRunning = true;
        this.simulation.progress = 0.0;
    }

    pauseSimulation() {
        this.simulation.isRunning = false;
    }

    resetView() {
        this.scale = 1.0;
        this.panX = 0;
        this.panY = 0;
        this.simulation.isRunning = false;
        this.simulation.progress = 0.0;
    }
}

// Window export
if (typeof window !== "undefined") {
    window.EvacuationMapManager = EvacuationMapManager;
}
