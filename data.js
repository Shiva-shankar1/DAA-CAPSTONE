/**
 * SMART DISASTER EVACUATION ROUTE PLANNER
 * Subject: CSA0624 – Design and Analysis of Algorithms
 * 
 * data.js - Urban Road Network Topology, Shelters, and Disaster Simulation Models.
 * Contains geometric coordinates, network topology, and cartographic data.
 */

const SIMULATION_DATA = {
    // City Canvas Coordinate Bounds (for offline Vector Map Engine)
    canvas: {
        width: 900,
        height: 580
    },

    // Reference real-world geographic coordinates
    mapCenter: [13.0450, 80.2350],
    defaultZoom: 14,

    /**
     * URBAN GEOGRAPHY BACKGROUND ELEMENTS (For realistic city map rendering)
     */
    geography: {
        // Coastal ocean area on the east
        ocean: [
            { x: 800, y: 0 }, { x: 900, y: 0 }, { x: 900, y: 580 }, { x: 830, y: 580 },
            { x: 810, y: 380 }, { x: 790, y: 200 }
        ],
        // River flowing through the center of the city from west to east estuary
        river: [
            { x: 0, y: 340 }, { x: 180, y: 325 }, { x: 330, y: 310 }, { x: 440, y: 285 },
            { x: 530, y: 290 }, { x: 640, y: 330 }, { x: 740, y: 360 }, { x: 810, y: 380 },
            { x: 810, y: 420 }, { x: 730, y: 395 }, { x: 630, y: 365 }, { x: 520, y: 325 },
            { x: 430, y: 320 }, { x: 320, y: 345 }, { x: 170, y: 360 }, { x: 0, y: 375 }
        ],
        // Elevated highland ridge in the northwest
        highlands: [
            { x: 20, y: 20 }, { x: 260, y: 20 }, { x: 320, y: 140 }, { x: 200, y: 240 },
            { x: 40, y: 220 }
        ],
        // Urban Districts
        districts: [
            { name: "HIGH RIDGE PLATEAU", x: 120, y: 80, color: "rgba(16, 185, 129, 0.08)" },
            { name: "INDUSTRIAL CORRIDOR", x: 230, y: 440, color: "rgba(245, 158, 11, 0.08)" },
            { name: "DOWNTOWN CIVIC CENTER", x: 500, y: 150, color: "rgba(56, 189, 248, 0.08)" },
            { name: "RIVER ESTUARY BASIN", x: 600, y: 330, color: "rgba(2, 132, 199, 0.08)" },
            { name: "EAST MARINA BEACH", x: 750, y: 250, color: "rgba(244, 63, 94, 0.08)" }
        ]
    },

    /**
     * GRAPH NODES (V): Intersections, bridgeheads, and city hubs
     */
    nodes: [
        { id: "N1", name: "Coastal Marina Point", x: 740, y: 320, lat: 13.0360, lng: 80.2580, type: "junction" },
        { id: "N2", name: "Harbor Junction", x: 780, y: 190, lat: 13.0470, lng: 80.2620, type: "junction" },
        { id: "N3", name: "South Beach Crossing", x: 710, y: 470, lat: 13.0240, lng: 80.2540, type: "junction" },
        { id: "N4", name: "River Bridge North", x: 560, y: 270, lat: 13.0420, lng: 80.2460, type: "bridge" },
        { id: "N5", name: "River Bridge South", x: 550, y: 370, lat: 13.0310, lng: 80.2440, type: "bridge" },
        { id: "N6", name: "Central Plaza Circle", x: 500, y: 210, lat: 13.0530, lng: 80.2410, type: "junction" },
        { id: "N7", name: "Downtown Metro Hub", x: 620, y: 130, lat: 13.0610, lng: 80.2480, type: "junction" },
        { id: "N8", name: "Market Circle", x: 380, y: 240, lat: 13.0480, lng: 80.2280, type: "junction" },
        { id: "N9", name: "Industrial Park Gate", x: 260, y: 380, lat: 13.0370, lng: 80.2190, type: "junction" },
        { id: "N10", name: "University Campus South", x: 440, y: 480, lat: 13.0210, lng: 80.2340, type: "junction" },
        { id: "N11", name: "Hillside North Junction", x: 250, y: 190, lat: 13.0560, lng: 80.2150, type: "junction" },
        { id: "N12", name: "West Ring Road Hub", x: 130, y: 340, lat: 13.0410, lng: 80.2060, type: "junction" },
        { id: "N13", name: "North Highway Exit", x: 520, y: 50, lat: 13.0720, lng: 80.2340, type: "junction" },
        { id: "N14", name: "South Bypass Crossing", x: 240, y: 520, lat: 13.0140, lng: 80.2180, type: "junction" },
        { id: "N15", name: "Highland Ridge Safe North", x: 140, y: 90, lat: 13.0670, lng: 80.2110, type: "junction" },
        { id: "N16", name: "Highland Ridge Safe South", x: 110, y: 450, lat: 13.0270, lng: 80.2070, type: "junction" },
        { id: "N17", name: "Civic Center Cross", x: 380, y: 120, lat: 13.0590, lng: 80.2260, type: "junction" },
        { id: "N18", name: "East Promenade Hub", x: 730, y: 110, lat: 13.0570, lng: 80.2610, type: "junction" }
    ],

    /**
     * GRAPH EDGES (E): Bidirectional road segments with physical distances in km
     */
    edges: [
        // Coastal Sector
        { id: "E1", from: "N1", to: "N2", name: "East Marina Expressway", distance: 1.30, normalSpeed: 45 },
        { id: "E2", from: "N1", to: "N3", name: "South Beach Promenade", distance: 1.40, normalSpeed: 35 },
        { id: "E3", from: "N2", to: "N18", name: "North Beach Boulevard", distance: 1.15, normalSpeed: 40 },
        { id: "E4", from: "N18", to: "N7", name: "Promenade Link Road", distance: 1.48, normalSpeed: 40 },
        
        // River Crossings & Central Corridors
        { id: "E5", from: "N1", to: "N4", name: "Marina Causeway", distance: 1.45, normalSpeed: 35 },
        { id: "E6", from: "N4", to: "N5", name: "Main River Bridge", distance: 1.25, normalSpeed: 30 },
        { id: "E7", from: "N5", to: "N3", name: "Estuary Link Road", distance: 1.35, normalSpeed: 30 },
        { id: "E8", from: "N4", to: "N6", name: "Bridge Approach Road", distance: 1.32, normalSpeed: 40 },
        { id: "E9", from: "N5", to: "N10", name: "South Riverside Drive", distance: 1.45, normalSpeed: 35 },
        
        // Downtown & Central Corridor
        { id: "E10", from: "N6", to: "N7", name: "Central Metro Flyover", distance: 1.18, normalSpeed: 50 },
        { id: "E11", from: "N6", to: "N8", name: "Plaza Market Road", distance: 1.42, normalSpeed: 35 },
        { id: "E12", from: "N7", to: "N17", name: "Downtown Grand Avenue", distance: 2.38, normalSpeed: 45 },
        { id: "E13", from: "N7", to: "N13", name: "North Metro Arterial", distance: 1.95, normalSpeed: 50 },
        { id: "E14", from: "N6", to: "N17", name: "Civic Connector Road", distance: 1.75, normalSpeed: 40 },
        
        // Central to Western Sector
        { id: "E15", from: "N8", to: "N9", name: "Market to Industrial Way", distance: 1.55, normalSpeed: 30 },
        { id: "E16", from: "N8", to: "N17", name: "Civic Market Avenue", distance: 1.25, normalSpeed: 35 },
        { id: "E17", from: "N8", to: "N11", name: "Hillside Foothill Road", distance: 1.62, normalSpeed: 35 },
        { id: "E18", from: "N9", to: "N10", name: "South Industrial Bypass", distance: 2.35, normalSpeed: 40 },
        { id: "E19", from: "N10", to: "N14", name: "University South Bypass", distance: 1.90, normalSpeed: 45 },
        { id: "E20", from: "N9", to: "N12", name: "West Industrial Link", distance: 1.48, normalSpeed: 35 },
        { id: "E21", from: "N9", to: "N14", name: "Factory Ring Road", distance: 2.58, normalSpeed: 40 },

        // Western Highlands & North Ridge Corridors
        { id: "E22", from: "N11", to: "N15", name: "Highland North Ridge Way", distance: 1.30, normalSpeed: 40 },
        { id: "E23", from: "N11", to: "N17", name: "Civic Hill Pass", distance: 1.22, normalSpeed: 35 },
        { id: "E24", from: "N11", to: "N12", name: "West Ridge Avenue", distance: 1.88, normalSpeed: 40 },
        { id: "E25", from: "N12", to: "N16", name: "Highland South Access", distance: 1.56, normalSpeed: 40 },
        { id: "E26", from: "N14", to: "N16", name: "South Ridge Scenic Highway", distance: 1.85, normalSpeed: 45 },
        { id: "E27", from: "N15", to: "N13", name: "North Ridge Highway Link", distance: 2.65, normalSpeed: 50 },
        { id: "E28", from: "N15", to: "N17", name: "Civic North Overlook", distance: 1.85, normalSpeed: 45 },
        { id: "E29", from: "N16", to: "N12", name: "Ridge Valley Link", distance: 1.58, normalSpeed: 35 },
        { id: "E30", from: "N13", to: "N17", name: "North Express Connector", distance: 1.68, normalSpeed: 45 }
    ],

    /**
     * EMERGENCY SHELTERS
     */
    shelters: [
        {
            id: "S1",
            name: "Highland Ridge Community Shelter",
            nodeId: "N15",
            x: 140,
            y: 90,
            lat: 13.0670,
            lng: 80.2110,
            capacity: 750,
            availableSpaces: 340,
            status: "Active",
            elevation: "High Ridge (Flooding Immune)",
            medicalAid: true,
            generatorPower: true,
            description: "High elevation emergency facility safe from floodwaters and structural collapses."
        },
        {
            id: "S2",
            name: "Metro Sports Arena Relief Base",
            nodeId: "N7",
            x: 620,
            y: 130,
            lat: 13.0610,
            lng: 80.2480,
            capacity: 1500,
            availableSpaces: 820,
            status: "Active",
            elevation: "Medium (Urban Center)",
            medicalAid: true,
            generatorPower: true,
            description: "Reinforced concrete dome with multi-bed emergency medical clinic."
        },
        {
            id: "S3",
            name: "South University Indoor Stadium",
            nodeId: "N10",
            x: 440,
            y: 480,
            lat: 13.0210,
            lng: 80.2340,
            capacity: 900,
            availableSpaces: 460,
            status: "Active",
            elevation: "Low-Medium (South Campus)",
            medicalAid: true,
            generatorPower: true,
            description: "Campus indoor facility with clean water reserve and medical supplies."
        },
        {
            id: "S4",
            name: "West Highland Emergency Camp",
            nodeId: "N16",
            x: 110,
            y: 450,
            lat: 13.0270,
            lng: 80.2070,
            capacity: 500,
            availableSpaces: 215,
            status: "Active",
            elevation: "High (West Bedrock Ridge)",
            medicalAid: false,
            generatorPower: true,
            description: "Solid rock foundation camp completely immune to earthquake damage."
        },
        {
            id: "S5",
            name: "Harbor Maritime Relief Station",
            nodeId: "N2",
            x: 780,
            y: 190,
            lat: 13.0470,
            lng: 80.2620,
            capacity: 400,
            availableSpaces: 65,
            status: "Warning",
            elevation: "Sea Level (Coastal)",
            medicalAid: true,
            generatorPower: false,
            description: "Coastguard post. Warning: at risk of storm surge during severe floods."
        }
    ],

    /**
     * SIMULATED DISASTER SCENARIOS
     */
    disasters: {
        none: {
            id: "none",
            name: "Normal Weather",
            severity: "Normal",
            description: "All roads and bridges are open with zero hazard restrictions.",
            affectedZones: [],
            blockedRoadIds: []
        },
        flood: {
            id: "flood",
            name: "Severe Flash Flood",
            severity: "Critical",
            description: "Torrential storm inundates the central river basin. Main River Bridge is submerged.",
            affectedZones: [
                {
                    id: "HZ_F1",
                    name: "River Basin Inundation",
                    x: 555,
                    y: 320,
                    lat: 13.0365,
                    lng: 80.2450,
                    radius: 95,
                    level: "high", // Red
                    description: "Water level 2.5m above road grade. Low-lying bridge impassable."
                },
                {
                    id: "HZ_F2",
                    name: "Estuary Flash Flood Buffer",
                    x: 690,
                    y: 380,
                    lat: 13.0280,
                    lng: 80.2520,
                    radius: 115,
                    level: "medium", // Orange
                    description: "Water logging up to 0.9m. Hazardous for passenger vehicles."
                },
                {
                    id: "HZ_F3",
                    name: "Coastal Storm Surge Warning",
                    x: 755,
                    y: 220,
                    lat: 13.0460,
                    lng: 80.2600,
                    radius: 90,
                    level: "low", // Yellow
                    description: "Seawater splash and reduced visibility."
                },
                {
                    id: "HZ_F4",
                    name: "Highland Safe Zone",
                    x: 160,
                    y: 110,
                    lat: 13.0550,
                    lng: 80.2100,
                    radius: 130,
                    level: "safe", // Green
                    description: "High elevation ridge completely immune to flooding."
                }
            ],
            blockedRoadIds: ["E6", "E7"] // Main River Bridge and Estuary Link submerged
        },
        fire: {
            id: "fire",
            name: "Industrial Chemical Blaze",
            severity: "High",
            description: "Chemical storage fire releases toxic gas plume towards the market district.",
            affectedZones: [
                {
                    id: "HZ_B1",
                    name: "Chemical Depot Inferno Zone",
                    x: 260,
                    y: 380,
                    lat: 13.0370,
                    lng: 80.2190,
                    radius: 85,
                    level: "high",
                    description: "Extreme heat and toxic smoke plumes. Zero visibility."
                },
                {
                    id: "HZ_B2",
                    name: "Market Dense Smoke Zone",
                    x: 360,
                    y: 280,
                    lat: 13.0470,
                    lng: 80.2270,
                    radius: 110,
                    level: "medium",
                    description: "Respiratory hazard. Dense smoke drift."
                },
                {
                    id: "HZ_B3",
                    name: "Downwind Smoke Buffer",
                    x: 480,
                    y: 220,
                    lat: 13.0530,
                    lng: 80.2370,
                    radius: 115,
                    level: "low",
                    description: "Mild smoke haze, restricted speed."
                },
                {
                    id: "HZ_B4",
                    name: "Clean Air Highland Sector",
                    x: 150,
                    y: 90,
                    lat: 13.0650,
                    lng: 80.2120,
                    radius: 130,
                    level: "safe",
                    description: "Upwind highland sector with pristine air quality."
                }
            ],
            blockedRoadIds: ["E15", "E20"] // Direct roads into industrial fire blocked
        },
        earthquake: {
            id: "earthquake",
            name: "Magnitude 6.8 Earthquake",
            severity: "Severe",
            description: "Major tremor causes structural failure of Central Metro Flyover and debris in downtown.",
            affectedZones: [
                {
                    id: "HZ_E1",
                    name: "Flyover Structural Collapse",
                    x: 560,
                    y: 170,
                    lat: 13.0570,
                    lng: 80.2450,
                    radius: 80,
                    level: "high",
                    description: "Overpass collapsed onto roadway. Live high-voltage electrical wires."
                },
                {
                    id: "HZ_E2",
                    name: "Downtown Masonry Debris",
                    x: 470,
                    y: 190,
                    lat: 13.0510,
                    lng: 80.2390,
                    radius: 100,
                    level: "medium",
                    description: "Shattered facade debris and secondary road fissures."
                },
                {
                    id: "HZ_E3",
                    name: "Subsurface Utility Rupture",
                    x: 550,
                    y: 270,
                    lat: 13.0420,
                    lng: 80.2460,
                    radius: 95,
                    level: "low",
                    description: "Broken water mains and buckling asphalt."
                },
                {
                    id: "HZ_E4",
                    name: "Bedrock Solid Ground",
                    x: 130,
                    y: 120,
                    lat: 13.0650,
                    lng: 80.2100,
                    radius: 135,
                    level: "safe",
                    description: "Solid granitic bedrock. Zero structural damage detected."
                }
            ],
            blockedRoadIds: ["E10", "E8"] // Collapsed Central Flyover & Approach road
        }
    }
};

/**
 * GEOMETRIC & CARTOGRAPHIC UTILITIES
 */
const GeoUtils = {
    haversineDistance: function(lat1, lon1, lat2, lon2) {
        const R = 6371; // km
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                  Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
                  Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    },

    canvasDistance: function(x1, y1, x2, y2) {
        const dx = x2 - x1;
        const dy = y2 - y1;
        return Math.sqrt(dx * dx + dy * dy);
    },

    findNearestNode: function(x, y, nodes) {
        let nearest = null;
        let minDist = Infinity;
        for (const n of nodes) {
            const d = GeoUtils.canvasDistance(x, y, n.x, n.y);
            if (d < minDist) {
                minDist = d;
                nearest = n;
            }
        }
        return { node: nearest, distance: minDist };
    }
};

// Global / Window exports
if (typeof window !== "undefined") {
    window.SIMULATION_DATA = SIMULATION_DATA;
    window.GeoUtils = GeoUtils;
}
if (typeof global !== "undefined") {
    global.SIMULATION_DATA = SIMULATION_DATA;
    global.GeoUtils = GeoUtils;
}
