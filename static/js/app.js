/**
 * app.js – Smart Disaster Evacuation Route Planner
 * Subject: CSA0624 – Design and Analysis of Algorithms
 * Institution: SIMATS Engineering
 *
 * This file handles:
 *   1. Navigation between sections
 *   2. Loading data from Flask API endpoints
 *   3. Drawing disaster zones and shelters on Leaflet map
 *   4. Calling the route-planning API and displaying results
 *   5. Evacuation status updates
 */

// ═══════════════════════════════════════════════════════════════════
// GLOBAL VARIABLES
// ═══════════════════════════════════════════════════════════════════

// Leaflet map instances
var mainMap     = null;   // Map section map
var plannerMap  = null;   // Route planner map

// Layer groups to easily clear/update map layers
var disasterLayers  = null;
var shelterLayers   = null;
var routeLayers     = null;

// Cached data from API
var cachedRoads     = null;
var cachedShelters  = null;
var cachedDisasters = null;

// Chart instance
var riskChartInstance = null;


// ═══════════════════════════════════════════════════════════════════
// SECTION NAVIGATION
// ═══════════════════════════════════════════════════════════════════

/**
 * showSection(name) – Switch the visible section.
 * Hides all sections and shows the selected one.
 */
function showSection(name) {
  // Hide all page sections
  document.querySelectorAll('.page-section').forEach(function(el) {
    el.classList.remove('active');
  });

  // Remove active class from all nav items
  document.querySelectorAll('.nav-item').forEach(function(el) {
    el.classList.remove('active');
  });

  // Show the selected section
  var section = document.getElementById('section-' + name);
  if (section) section.classList.add('active');

  // Mark nav item active
  var navItem = document.querySelector('[data-section="' + name + '"]');
  if (navItem) navItem.classList.add('active');

  // Update topbar title
  var titles = {
    dashboard : '📊 Dashboard',
    map       : '🗺️ Disaster Map',
    planner   : '📍 Route Planner',
    risk      : '⚠️ Risk Analysis',
    shelters  : '🏥 Shelters',
    alerts    : '🔔 Emergency Alerts',
    evacstatus: '🚶 Evacuation Status'
  };
  document.getElementById('topbar-title').textContent = titles[name] || name;

  // Initialize map when map section first opens
  if (name === 'map' && !mainMap) {
    initMainMap();
  }
  if (name === 'planner' && !plannerMap) {
    initPlannerMap();
  }
  if (name === 'planner') {
    loadPlannerFormData();
  }
  if (name === 'shelters') {
    loadSheltersSection();
  }
  if (name === 'alerts') {
    loadAlertsSection();
  }
  if (name === 'risk') {
    loadRiskTable();
  }
}


// ═══════════════════════════════════════════════════════════════════
// ON PAGE LOAD
// ═══════════════════════════════════════════════════════════════════

window.addEventListener('load', function() {
  loadDashboard();     // Load dashboard stats
  loadRiskChart();     // Load pie chart
});


// ═══════════════════════════════════════════════════════════════════
// DASHBOARD
// ═══════════════════════════════════════════════════════════════════

/**
 * loadDashboard() – Fetch summary statistics from /api/dashboard
 * and populate the 4 stat cards.
 */
function loadDashboard() {
  fetch('/api/dashboard')
    .then(function(res) { return res.json(); })
    .then(function(data) {
      document.getElementById('stat-disasters').textContent = data.total_disasters  || 0;
      document.getElementById('stat-alerts').textContent    = data.active_alerts    || 0;
      document.getElementById('stat-shelters').textContent  = data.available_shelters || 0;
      document.getElementById('stat-roads').textContent     = data.total_roads      || 0;

      // Update alert badge
      var badge = document.getElementById('alert-badge');
      badge.textContent = '⚠️ ' + (data.active_alerts || 0) + ' Active Alerts';
    })
    .catch(function(err) {
      console.error('Dashboard load error:', err);
    });
}


/**
 * loadRiskChart() – Fetch road data and draw a Chart.js pie chart
 * showing count of roads at each risk/status level.
 */
function loadRiskChart() {
  fetch('/api/roads')
    .then(function(res) { return res.json(); })
    .then(function(data) {
      var edges = data.edges || [];
      var blocked = edges.filter(function(e) { return e.blocked; }).length;
      var normal  = edges.length - blocked;

      var ctx = document.getElementById('riskChart').getContext('2d');
      if (riskChartInstance) riskChartInstance.destroy();

      riskChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
          labels: ['Normal Roads', 'Blocked Roads'],
          datasets: [{
            data: [normal, blocked],
            backgroundColor: ['#16a34a', '#dc2626'],
            borderWidth: 2
          }]
        },
        options: {
          responsive     : true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'bottom', labels: { font: { size: 12 } } }
          }
        }
      });
    })
    .catch(function(err) { console.error('Chart load error:', err); });
}


// ═══════════════════════════════════════════════════════════════════
// MAIN MAP (Disaster Map section)
// ═══════════════════════════════════════════════════════════════════

/**
 * initMainMap() – Create the Leaflet map centered on Chennai coast.
 * OpenStreetMap tiles are free and don't require an API key.
 */
function initMainMap() {
  // Center: India (all-India view)
  mainMap = L.map('map-container').setView([20.5937, 78.9629], 5);

  // OpenStreetMap tile layer
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution : '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom     : 18
  }).addTo(mainMap);

  disasterLayers = L.layerGroup().addTo(mainMap);
  shelterLayers  = L.layerGroup().addTo(mainMap);

  // Load shelters and nodes on the map initially
  loadSheltersOnMap();
  loadNodesOnMap();
}

/**
 * loadDisasterOnMap() – Draw hazard zone circles for the selected disaster.
 */
function loadDisasterOnMap() {
  if (!mainMap) initMainMap();

  var selectedDisaster = document.getElementById('map-disaster-select').value;

  // Clear previous disaster layers
  if (disasterLayers) disasterLayers.clearLayers();

  if (selectedDisaster === 'none') return;

  fetch('/api/disasters')
    .then(function(res) { return res.json(); })
    .then(function(data) {
      var disaster = data.disasters.find(function(d) { return d.id === selectedDisaster; });
      if (!disaster) return;

      disaster.affected_zones.forEach(function(zone) {
        // Pick circle color based on risk level
        var color = riskColor(zone.risk_level);

        // Draw a circle for each hazard zone
        var circle = L.circle([zone.lat, zone.lng], {
          radius      : zone.radius_meters,
          color       : color,
          fillColor   : color,
          fillOpacity : 0.25,
          weight      : 2
        }).addTo(disasterLayers);

        // Popup shows zone info on click
        circle.bindPopup(
          '<strong>' + disaster.name + '</strong><br/>' +
          'Risk Level: <b style="color:' + color + '">' + zone.risk_level + '</b><br/>' +
          'Radius: ' + zone.radius_meters + ' m<br/>' +
          'Penalty ×' + zone.penalty_multiplier
        );
      });
    })
    .catch(function(err) { console.error('Disaster layer error:', err); });
}

/**
 * loadSheltersOnMap() – Place markers for all shelters on the main map.
 */
function loadSheltersOnMap() {
  fetch('/api/shelters')
    .then(function(res) { return res.json(); })
    .then(function(data) {
      var shelters = data.shelters || [];
      shelters.forEach(function(s) {
        var statusColor = s.status === 'Full' ? '#dc2626' : '#16a34a';
        var icon = L.divIcon({
          className : '',
          html      : '<div style="background:' + statusColor + ';color:#fff;padding:3px 7px;border-radius:5px;font-size:10px;font-weight:700;white-space:nowrap;border:2px solid rgba(0,0,0,0.3)">🏥 ' + s.state + '</div>',
          iconAnchor: [30, 12]
        });
        L.marker([s.lat, s.lng], { icon: icon })
          .addTo(shelterLayers)
          .bindPopup(
            '<strong>🏥 ' + s.name + '</strong><br/>' +
            '📍 ' + s.state + '<br/>' +
            'Status: <b>' + s.status + '</b><br/>' +
            'Capacity: ' + s.capacity.toLocaleString() + ' | Available: ' + s.available_space.toLocaleString() + '<br/>' +
            'Medical Aid: ' + (s.medical_aid ? '✅' : '❌') + '  Power: ' + (s.power_backup ? '✅' : '❌') + '<br/>' +
            '📞 ' + s.contact
          );
      });
    })
    .catch(function(err) { console.error('Shelters on map error:', err); });
}

/**
 * loadNodesOnMap() – Draw small dots for road graph nodes on the main map.
 */
function loadNodesOnMap() {
  fetch('/api/roads')
    .then(function(res) { return res.json(); })
    .then(function(data) {
      // Also draw edges (roads) as thin lines
      data.edges.forEach(function(e) {
        var fromNode = data.nodes.find(function(n){ return n.id === e.from; });
        var toNode   = data.nodes.find(function(n){ return n.id === e.to; });
        if (fromNode && toNode) {
          L.polyline([[fromNode.lat, fromNode.lng],[toNode.lat, toNode.lng]], {
            color: e.blocked ? '#dc2626' : '#94a3b8',
            weight: e.blocked ? 2 : 1,
            opacity: 0.5,
            dashArray: e.blocked ? '5,5' : null
          }).addTo(shelterLayers)
            .bindPopup('<strong>' + e.name + '</strong><br/>Distance: ' + e.distance + ' km<br/>Status: ' + (e.blocked ? '🔴 Blocked' : '🟢 Open'));
        }
      });
      // Draw city nodes
      data.nodes.forEach(function(n) {
        L.circleMarker([n.lat, n.lng], {
          radius    : 7,
          color     : '#7c3aed',
          fillColor : '#8b5cf6',
          fillOpacity: 0.9,
          weight    : 2
        }).addTo(shelterLayers)
          .bindPopup('<strong>' + n.name + '</strong><br/>Node: ' + n.id + '<br/>State: ' + n.state);
      });
    })
    .catch(function(err) { console.error('Nodes on map error:', err); });
}

/**
 * clearMapLayers() – Remove disaster zones from the main map.
 */
function clearMapLayers() {
  if (disasterLayers) disasterLayers.clearLayers();
  document.getElementById('map-disaster-select').value = 'none';
  if (mainMap) {
    loadSheltersOnMap();
    loadNodesOnMap();
  }
}


// ═══════════════════════════════════════════════════════════════════
// PLANNER MAP
// ═══════════════════════════════════════════════════════════════════

function initPlannerMap() {
  plannerMap = L.map('planner-map-container').setView([20.5937, 78.9629], 5);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap contributors', maxZoom: 18
  }).addTo(plannerMap);
  routeLayers = L.layerGroup().addTo(plannerMap);
}


// ═══════════════════════════════════════════════════════════════════
// ROUTE PLANNER FORM
// ═══════════════════════════════════════════════════════════════════

/**
 * loadPlannerFormData() – Populate the start-node dropdown, shelter
 * dropdown, and blocked-roads checkboxes from the API.
 */
function loadPlannerFormData() {
  // Load nodes into start-node dropdown
  fetch('/api/roads')
    .then(function(res) { return res.json(); })
    .then(function(data) {
      cachedRoads = data;
      var select = document.getElementById('start-node');
      select.innerHTML = '<option value="">— Select starting point —</option>';
      data.nodes.forEach(function(n) {
        var opt = document.createElement('option');
        opt.value       = n.id;
        opt.textContent = n.id + ' – ' + n.name;
        select.appendChild(opt);
      });

      // Blocked roads checkboxes
      var list = document.getElementById('blocked-roads-list');
      list.innerHTML = '';
      data.edges.forEach(function(e) {
        var label = document.createElement('label');
        var cb    = document.createElement('input');
        cb.type  = 'checkbox';
        cb.value = e.id;
        cb.id    = 'block-' + e.id;
        if (e.blocked) {
          cb.checked  = true;
          cb.disabled = true;
        }
        label.appendChild(cb);
        label.appendChild(document.createTextNode(' ' + e.id + ': ' + e.name + (e.blocked ? ' (default blocked)' : '')));
        list.appendChild(label);
      });
    })
    .catch(function(err) { console.error('Form data error:', err); });

  // Load shelters into shelter dropdown
  fetch('/api/shelters')
    .then(function(res) { return res.json(); })
    .then(function(data) {
      cachedShelters = data.shelters || [];
      var select = document.getElementById('shelter-select');
      select.innerHTML = '<option value="">— Select shelter —</option>';
      cachedShelters.forEach(function(s) {
        var opt = document.createElement('option');
        opt.value       = s.id;
        var status = s.status === 'Full' ? ' ❌ FULL' : ' ✅ ' + s.available_space + ' spaces';
        opt.textContent = s.name + status;
        if (s.status === 'Full') opt.disabled = true;
        select.appendChild(opt);
      });
    })
    .catch(function(err) { console.error('Shelter select error:', err); });
}


/**
 * calculateRoute() – Read form values, POST to /api/plan-route,
 * then display the 3 route result cards and draw on map.
 */
function calculateRoute() {
  var startNode    = document.getElementById('start-node').value;
  var shelterId    = document.getElementById('shelter-select').value;
  var disasterType = document.getElementById('disaster-type').value;

  if (!startNode) { alert('Please select a starting location.'); return; }
  if (!shelterId) { alert('Please select a destination shelter.'); return; }

  // Collect manually blocked roads from checkboxes
  var blocked = [];
  document.querySelectorAll('#blocked-roads-list input[type=checkbox]:checked').forEach(function(cb) {
    blocked.push(cb.value);
  });

  // Show loading spinner, hide results
  document.getElementById('loading-spinner').classList.remove('hidden');
  document.getElementById('route-results').classList.add('hidden');
  document.getElementById('no-results-placeholder').classList.add('hidden');

  // POST request to Flask backend
  fetch('/api/plan-route', {
    method : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body   : JSON.stringify({
      start_node              : startNode,
      shelter_id              : shelterId,
      disaster_type           : disasterType,
      additional_blocked_roads: blocked
    })
  })
  .then(function(res) { return res.json(); })
  .then(function(data) {
    document.getElementById('loading-spinner').classList.add('hidden');

    if (data.error) {
      alert('Error: ' + data.error);
      document.getElementById('no-results-placeholder').classList.remove('hidden');
      return;
    }

    // Display the 3 route cards
    displayRouteCard('safest',    data.safest_route);
    displayRouteCard('opt',       data.optimized_route);
    displayRouteCard('short',     data.shortest_route);

    // Fill performance comparison table
    fillPerfTable([data.shortest_route, data.optimized_route, data.safest_route]);

    // Draw routes on planner map
    drawRoutesOnMap(data, startNode, data.end_node);

    // Show results
    document.getElementById('route-results').classList.remove('hidden');
  })
  .catch(function(err) {
    document.getElementById('loading-spinner').classList.add('hidden');
    document.getElementById('no-results-placeholder').classList.remove('hidden');
    alert('Network error: ' + err.message + '\n\nMake sure Flask server is running.');
    console.error('Route planning error:', err);
  });
}


/**
 * displayRouteCard(prefix, route) – Fill the HTML of one route card.
 * prefix is 'safest', 'opt', or 'short'.
 */
function displayRouteCard(prefix, route) {
  if (!route || route.error) {
    document.getElementById(prefix + '-dist').textContent   = 'No path';
    document.getElementById(prefix + '-time').textContent   = '–';
    document.getElementById(prefix + '-safety').textContent = '–';
    document.getElementById(prefix + '-risk').textContent   = '–';
    document.getElementById(prefix + '-path').textContent   = route ? route.error : 'Error';
    return;
  }

  document.getElementById(prefix + '-algo').textContent   = route.algorithm;
  document.getElementById(prefix + '-dist').textContent   = route.total_distance_km + ' km';
  document.getElementById(prefix + '-time').textContent   = route.estimated_time_min + ' min';
  document.getElementById(prefix + '-safety').textContent = route.safety_rating;
  document.getElementById(prefix + '-risk').textContent   = route.high_risk_segments + ' segment(s)';

  // Turn-by-turn path
  var pathEl = document.getElementById(prefix + '-path');
  if (route.turn_by_turn && route.turn_by_turn.length > 0) {
    pathEl.textContent = route.turn_by_turn.join(' → ');
  } else {
    pathEl.textContent = 'No path available';
  }
}


/**
 * fillPerfTable(routes) – Fill the algorithm comparison table rows.
 */
function fillPerfTable(routes) {
  var tbody = document.getElementById('perf-table-body');
  tbody.innerHTML = '';

  routes.forEach(function(route) {
    if (!route || route.error) return;
    var tr = document.createElement('tr');
    tr.innerHTML =
      '<td><strong>' + route.algorithm + '</strong></td>' +
      '<td>' + (route.algorithm.includes('Risk') ? 'Risk-Aware' : 'Distance') + '</td>' +
      '<td>' + route.total_distance_km + ' km</td>' +
      '<td>' + route.estimated_time_min + ' min</td>' +
      '<td>' + route.nodes_visited + '</td>' +
      '<td>' + route.runtime_ms + ' ms</td>' +
      '<td><span class="badge-' + (route.safety_rating || 'low').toLowerCase() + '">' + (route.safety_rating || '–') + '</span></td>';
    tbody.appendChild(tr);
  });
}


/**
 * drawRoutesOnMap(data, startNode, endNode) – Draw the 3 routes as
 * colored polylines on the planner map.
 * Green = safest, Blue = optimised, Red = shortest.
 */
function drawRoutesOnMap(data, startNode, endNode) {
  if (!plannerMap) return;
  if (routeLayers) routeLayers.clearLayers();

  var roads = cachedRoads;
  if (!roads) return;

  // Build node lat/lng lookup
  var nodeLoc = {};
  roads.nodes.forEach(function(n) { nodeLoc[n.id] = [n.lat, n.lng]; });

  // Helper: convert path_nodes array → array of [lat, lng]
  function pathToLatLngs(pathNodes) {
    return pathNodes.filter(function(id) { return nodeLoc[id]; })
                    .map(function(id) { return nodeLoc[id]; });
  }

  // Draw in order: shortest (red) → optimised (blue) → safest (green)
  // Drawing safest last keeps it on top

  if (data.shortest_route && data.shortest_route.path_nodes && data.shortest_route.path_nodes.length > 1) {
    L.polyline(pathToLatLngs(data.shortest_route.path_nodes), {
      color: '#dc2626', weight: 4, opacity: 0.7, dashArray: '8,5'
    }).addTo(routeLayers).bindPopup('📏 Shortest (Dijkstra): ' + data.shortest_route.total_distance_km + ' km');
  }

  if (data.optimized_route && data.optimized_route.path_nodes && data.optimized_route.path_nodes.length > 1) {
    L.polyline(pathToLatLngs(data.optimized_route.path_nodes), {
      color: '#2563eb', weight: 4, opacity: 0.75
    }).addTo(routeLayers).bindPopup('⚡ Optimized (A*): ' + data.optimized_route.total_distance_km + ' km');
  }

  if (data.safest_route && data.safest_route.path_nodes && data.safest_route.path_nodes.length > 1) {
    L.polyline(pathToLatLngs(data.safest_route.path_nodes), {
      color: '#16a34a', weight: 5, opacity: 0.9
    }).addTo(routeLayers).bindPopup('✅ Safest Route (A* Risk-Aware): ' + data.safest_route.total_distance_km + ' km');
  }

  // Add start and end markers
  var startLoc = nodeLoc[startNode];
  var endLoc   = nodeLoc[endNode];

  if (startLoc) {
    L.marker(startLoc, { icon: coloredIcon('🟢', 'Start') })
      .addTo(routeLayers)
      .bindPopup('🟢 Start: ' + startNode);
  }
  if (endLoc) {
    L.marker(endLoc, { icon: coloredIcon('🏥', 'Shelter') })
      .addTo(routeLayers)
      .bindPopup('🏥 Shelter Destination');
  }

  // Pan map to fit the route
  if (startLoc && endLoc) {
    plannerMap.fitBounds([startLoc, endLoc], { padding: [30, 30] });
  }
}

function coloredIcon(emoji, label) {
  return L.divIcon({
    className : '',
    html      : '<div style="background:#fff;border:2px solid #1e293b;padding:3px 7px;border-radius:6px;font-size:12px;font-weight:700">' + emoji + ' ' + label + '</div>',
    iconAnchor: [30, 15]
  });
}

/**
 * clearRoutes() – Reset the planner to its empty state.
 */
function clearRoutes() {
  document.getElementById('route-results').classList.add('hidden');
  document.getElementById('no-results-placeholder').classList.remove('hidden');
  if (routeLayers) routeLayers.clearLayers();
}


// ═══════════════════════════════════════════════════════════════════
// RISK ANALYSIS TABLE
// ═══════════════════════════════════════════════════════════════════

function loadRiskTable() {
  fetch('/api/roads')
    .then(function(res) { return res.json(); })
    .then(function(data) {
      var edges = data.edges || [];
      var nodes = {};
      (data.nodes || []).forEach(function(n) { nodes[n.id] = n.name; });

      var tbody = document.getElementById('risk-table-body');
      tbody.innerHTML = '';

      edges.forEach(function(e) {
        var status   = e.blocked ? 'Blocked' : 'Open';
        var riskLvl  = e.risk_level || 'Normal';
        var riskBadge = '<span class="badge-' + riskBadgeClass(riskLvl) + '">' + riskLvl + '</span>';
        var statusBadge = e.blocked
          ? '<span class="badge-blocked">Blocked</span>'
          : '<span class="badge-safe">Open</span>';

        var tr = document.createElement('tr');
        tr.innerHTML =
          '<td><strong>' + e.name + '</strong></td>' +
          '<td>' + (nodes[e.from] || e.from) + '</td>' +
          '<td>' + (nodes[e.to]   || e.to)   + '</td>' +
          '<td>' + (e.distance || e.distance_km || '?') + ' km</td>' +
          '<td>' + (e.speed || '40') + ' km/h</td>' +
          '<td>' + statusBadge + '</td>' +
          '<td>' + riskBadge + '</td>';
        tbody.appendChild(tr);
      });
    })
    .catch(function(err) { console.error('Risk table error:', err); });
}

function riskBadgeClass(level) {
  var map = {
    'Critical': 'critical',
    'High'    : 'high',
    'Medium'  : 'medium',
    'Low'     : 'low',
    'Safe'    : 'safe',
    'Normal'  : 'safe'
  };
  return map[level] || 'safe';
}


// ═══════════════════════════════════════════════════════════════════
// SHELTERS SECTION
// ═══════════════════════════════════════════════════════════════════

function loadSheltersSection() {
  fetch('/api/shelters')
    .then(function(res) { return res.json(); })
    .then(function(data) {
      var shelters = data.shelters || [];
      var grid = document.getElementById('shelters-grid');
      grid.innerHTML = '';

      shelters.forEach(function(s) {
        var pct   = Math.round(((s.capacity - s.available_space) / s.capacity) * 100);
        var fillClass = pct > 90 ? 'red' : pct > 60 ? 'orange' : 'green';
        var cardClass = s.status === 'Full' ? 'full' : pct > 60 ? 'partial' : 'open';
        var statusColor = s.status === 'Full' ? '#dc2626' : '#16a34a';

        var card = document.createElement('div');
        card.className = 'shelter-card ' + cardClass;
        card.innerHTML =
          '<div class="shelter-name">' + s.name + '</div>' +
          '<span class="shelter-status" style="background:' + (s.status==='Full'?'#fee2e2':'#dcfce7') + ';color:' + statusColor + '">' + s.status + '</span>' +
          '<div class="shelter-info">📍 ' + s.address + '</div>' +
          '<div class="shelter-info">🏔️ ' + s.elevation + '</div>' +
          '<div class="shelter-info">👥 Capacity: ' + s.capacity + ' &nbsp;|&nbsp; Available: <strong>' + s.available_space + '</strong></div>' +
          '<div class="capacity-bar"><div class="capacity-fill ' + fillClass + '" style="width:' + pct + '%"></div></div>' +
          '<div class="shelter-info" style="font-size:11px;color:#94a3b8">' + pct + '% occupied</div>' +
          '<div class="shelter-info">📞 ' + s.contact + '</div>' +
          '<div class="shelter-amenities">' +
            (s.medical_aid   ? '<span class="amenity-tag">🏥 Medical Aid</span>'    : '') +
            (s.power_backup  ? '<span class="amenity-tag">⚡ Power Backup</span>'  : '') +
            (s.food_water    ? '<span class="amenity-tag">🥤 Food & Water</span>'  : '') +
          '</div>';
        grid.appendChild(card);
      });
    })
    .catch(function(err) { console.error('Shelters section error:', err); });
}


// ═══════════════════════════════════════════════════════════════════
// ALERTS SECTION
// ═══════════════════════════════════════════════════════════════════

function loadAlertsSection() {
  fetch('/api/alerts')
    .then(function(res) { return res.json(); })
    .then(function(data) {
      var alerts = data.alerts || [];
      var list   = document.getElementById('alerts-list');
      list.innerHTML = '';

      if (alerts.length === 0) {
        list.innerHTML = '<div class="card"><p style="color:#64748b">No active alerts at this time.</p></div>';
        return;
      }

      alerts.forEach(function(a) {
        var sevClass = (a.severity || '').toLowerCase();
        var icons    = { critical: '🔴', high: '🟠', medium: '🟡', low: '🟢' };
        var icon     = icons[sevClass] || '⚠️';

        var div = document.createElement('div');
        div.className = 'alert-card ' + sevClass;
        div.innerHTML =
          '<div class="alert-icon">' + icon + '</div>' +
          '<div class="alert-body">' +
            '<span class="alert-sev ' + sevClass + '-sev">' + a.severity + '</span>' +
            '<div class="alert-title">' + a.title + '</div>' +
            '<div class="alert-desc">' + a.description + '</div>' +
            (a.instructions ? '<div class="alert-desc"><strong>Instructions:</strong> ' + a.instructions + '</div>' : '') +
            '<div class="alert-meta">📍 ' + (a.location || '') + ' &nbsp;|&nbsp; 🕐 ' + (a.timestamp || '') + '</div>' +
          '</div>';
        list.appendChild(div);
      });
    })
    .catch(function(err) { console.error('Alerts section error:', err); });
}


// ═══════════════════════════════════════════════════════════════════
// EVACUATION STATUS
// ═══════════════════════════════════════════════════════════════════

/**
 * setEvacStatus(status) – POST the user's chosen evacuation status
 * to the backend and display the response.
 */
function setEvacStatus(status) {
  fetch('/api/evacuation-status', {
    method : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body   : JSON.stringify({ status: status })
  })
  .then(function(res) { return res.json(); })
  .then(function(data) {
    var display = document.getElementById('status-display');
    var text    = document.getElementById('status-text');
    display.classList.remove('hidden');

    var colors = {
      'Safe'             : { bg: '#dcfce7', color: '#16a34a', emoji: '✅' },
      'Evacuating'       : { bg: '#dbeafe', color: '#2563eb', emoji: '🚶' },
      'Needs Assistance' : { bg: '#fee2e2', color: '#dc2626', emoji: '🆘' }
    };
    var c = colors[data.status] || { bg: '#f1f5f9', color: '#1e293b', emoji: '📋' };

    display.style.background   = c.bg;
    display.style.borderColor  = c.color;
    display.style.color        = c.color;
    text.textContent           = c.emoji + ' Status: ' + data.status;
  })
  .catch(function(err) {
    alert('Error updating status: ' + err.message);
  });
}


// ═══════════════════════════════════════════════════════════════════
// UTILITY
// ═══════════════════════════════════════════════════════════════════

/**
 * riskColor(level) – Return hex color for a risk level string.
 */
function riskColor(level) {
  var map = {
    'Critical': '#dc2626',
    'High'    : '#f97316',
    'Medium'  : '#eab308',
    'Low'     : '#84cc16',
    'Safe'    : '#22c55e',
    'Normal'  : '#94a3b8'
  };
  return map[level] || '#94a3b8';
}
