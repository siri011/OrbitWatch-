/* =============================================================
   OrbitWatch — Main JavaScript
   All features: Space Canvas, Risk Meter, Timeline, Search/Filter,
   PDF/CSV Export, Satellite Details, Analysis History, Toast, etc.
   ============================================================= */

document.addEventListener('DOMContentLoaded', () => {
    // ─── ELEMENT REFERENCES ────────────────────────────────────
    const satelliteSelect   = document.getElementById('satellite-select');
    const tleDisplayPanel   = document.getElementById('tle-display-panel');
    const tleContent        = document.getElementById('tle-content');
    const analysisForm      = document.getElementById('analysis-form');
    const loadingOverlay    = document.getElementById('loading-overlay');
    const loadingStepText   = document.getElementById('loading-step-text');
    const loadingProgressBar= document.getElementById('loading-progress-bar');
    const resultsTbody      = document.getElementById('results-tbody');
    const refreshBtn        = document.getElementById('refresh-dataset-btn');
    const newSatelliteForm  = document.getElementById('new-satellite-form');
    const animationContainer= document.getElementById('animation-container');
    const canvas            = document.getElementById('animation-canvas');
    const ctx               = canvas ? canvas.getContext('2d') : null;
    let animationFrameId    = null;

    // ─── Last analysis data for export ─────────────────────────
    let lastAnalysisData    = null;
    let lastRunInfo         = null;

    // =============================================================
    // SECTION 1: SPACE CANVAS BACKGROUND
    // =============================================================
    const spaceCanvas = document.getElementById('space-canvas');
    if (spaceCanvas) {
        const sCtx = spaceCanvas.getContext('2d');
        let spaceW, spaceH;
        const stars = [];
        const shootingStars = [];

        // Planets config
        const PLANETS = [
            { name: 'Earth',   x: 0.82, y: 0.35, r: 38, gradient: ['#1a6b8a','#0d4f73','#2196f3','#0d4f73'], rings: false, glow: '#38bdf8' },
            { name: 'Moon',    x: 0.88, y: 0.22, r: 12, gradient: ['#b0b0b0','#888','#ccc','#999'],          rings: false, glow: '#aaa'    },
            { name: 'Mars',    x: 0.07, y: 0.20, r: 18, gradient: ['#c1440e','#9a3208','#e2652a','#9a3208'], rings: false, glow: '#f87171' },
            { name: 'Jupiter', x: 0.90, y: 0.72, r: 50, gradient: ['#c88b3a','#a0622d','#d9a055','#a0622d'], rings: false, glow: '#fbbf24' },
            { name: 'Saturn',  x: 0.12, y: 0.75, r: 32, gradient: ['#d9c96a','#b8a840','#efe09f','#b8a840'], rings: true,  glow: '#fde68a' },
        ];

        function resizeSpace() {
            spaceW = spaceCanvas.width  = window.innerWidth;
            spaceH = spaceCanvas.height = window.innerHeight;
        }

        function createStars(count) {
            stars.length = 0;
            for (let i = 0; i < count; i++) {
                stars.push({
                    x: Math.random() * spaceW,
                    y: Math.random() * spaceH,
                    r: Math.random() * 1.4 + 0.3,
                    alpha: Math.random(),
                    speed: Math.random() * 0.008 + 0.002,
                    phase: Math.random() * Math.PI * 2
                });
            }
        }

        function addShootingStar() {
            shootingStars.push({
                x: Math.random() * spaceW,
                y: Math.random() * spaceH * 0.5,
                len: Math.random() * 80 + 40,
                alpha: 1,
                speed: Math.random() * 6 + 4,
                angle: Math.PI / 5
            });
        }

        function drawNebulaBackground() {
            // Deep space gradient
            const bg = sCtx.createRadialGradient(spaceW * 0.5, spaceH * 0.5, 0, spaceW * 0.5, spaceH * 0.5, spaceW * 0.8);
            bg.addColorStop(0,   'rgba(2,6,23,1)');
            bg.addColorStop(0.4, 'rgba(5,10,35,1)');
            bg.addColorStop(1,   'rgba(2,6,23,1)');
            sCtx.fillStyle = bg;
            sCtx.fillRect(0, 0, spaceW, spaceH);

            // Purple nebula cloud 1
            const neb1 = sCtx.createRadialGradient(spaceW * 0.25, spaceH * 0.40, 0, spaceW * 0.25, spaceH * 0.40, spaceW * 0.38);
            neb1.addColorStop(0,   'rgba(88,28,135,0.18)');
            neb1.addColorStop(0.5, 'rgba(59,7,100,0.09)');
            neb1.addColorStop(1,   'transparent');
            sCtx.fillStyle = neb1;
            sCtx.fillRect(0, 0, spaceW, spaceH);

            // Blue nebula cloud 2
            const neb2 = sCtx.createRadialGradient(spaceW * 0.72, spaceH * 0.55, 0, spaceW * 0.72, spaceH * 0.55, spaceW * 0.32);
            neb2.addColorStop(0,   'rgba(14,116,144,0.14)');
            neb2.addColorStop(0.6, 'rgba(8,70,90,0.06)');
            neb2.addColorStop(1,   'transparent');
            sCtx.fillStyle = neb2;
            sCtx.fillRect(0, 0, spaceW, spaceH);

            // Pink accent nebula
            const neb3 = sCtx.createRadialGradient(spaceW * 0.55, spaceH * 0.15, 0, spaceW * 0.55, spaceH * 0.15, spaceW * 0.2);
            neb3.addColorStop(0,   'rgba(157,23,77,0.10)');
            neb3.addColorStop(1,   'transparent');
            sCtx.fillStyle = neb3;
            sCtx.fillRect(0, 0, spaceW, spaceH);
        }

        function drawStars(t) {
            stars.forEach(s => {
                s.alpha = 0.4 + 0.6 * Math.abs(Math.sin(t * s.speed + s.phase));
                sCtx.beginPath();
                sCtx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
                sCtx.fillStyle = `rgba(255,255,255,${s.alpha.toFixed(2)})`;
                sCtx.shadowBlur = s.r > 1 ? 4 : 0;
                sCtx.shadowColor = 'white';
                sCtx.fill();
            });
            sCtx.shadowBlur = 0;
        }

        function drawPlanet(p) {
            sCtx.save();
            const px = p.x * spaceW;
            const py = p.y * spaceH;

            // Planet glow
            const glow = sCtx.createRadialGradient(px, py, p.r * 0.6, px, py, p.r * 2.2);
            glow.addColorStop(0, p.glow + '33');
            glow.addColorStop(1, 'transparent');
            sCtx.fillStyle = glow;
            sCtx.beginPath();
            sCtx.arc(px, py, p.r * 2.2, 0, Math.PI * 2);
            sCtx.fill();

            // Saturn rings (drawn before planet body so planet overlaps)
            if (p.rings) {
                sCtx.save();
                sCtx.translate(px, py);
                sCtx.scale(1, 0.28);
                sCtx.beginPath();
                sCtx.arc(0, 0, p.r * 2.0, 0, Math.PI * 2);
                const ringGrad = sCtx.createRadialGradient(0, 0, p.r * 1.1, 0, 0, p.r * 2.0);
                ringGrad.addColorStop(0,   'rgba(253,230,138,0.5)');
                ringGrad.addColorStop(0.5, 'rgba(253,230,138,0.25)');
                ringGrad.addColorStop(1,   'transparent');
                sCtx.fillStyle = ringGrad;
                sCtx.fill();
                sCtx.restore();
            }

            // Planet body gradient
            const grad = sCtx.createRadialGradient(px - p.r * 0.3, py - p.r * 0.3, p.r * 0.05, px, py, p.r);
            p.gradient.forEach((c, i) => grad.addColorStop(i / (p.gradient.length - 1), c));
            sCtx.beginPath();
            sCtx.arc(px, py, p.r, 0, Math.PI * 2);
            sCtx.fillStyle = grad;
            sCtx.fill();

            // Earth cloud swirl
            if (p.name === 'Earth') {
                const cloud = sCtx.createRadialGradient(px + p.r * 0.1, py - p.r * 0.2, 0, px, py, p.r);
                cloud.addColorStop(0,   'rgba(255,255,255,0.3)');
                cloud.addColorStop(0.4, 'rgba(255,255,255,0.1)');
                cloud.addColorStop(1,   'transparent');
                sCtx.fillStyle = cloud;
                sCtx.beginPath();
                sCtx.arc(px, py, p.r, 0, Math.PI * 2);
                sCtx.fill();

                // Orbit ring around Earth
                sCtx.beginPath();
                sCtx.arc(px, py, p.r + 18, 0, Math.PI * 2);
                sCtx.strokeStyle = 'rgba(56,189,248,0.18)';
                sCtx.lineWidth = 1;
                sCtx.setLineDash([4, 6]);
                sCtx.stroke();
                sCtx.setLineDash([]);

                // Tiny satellite on orbit
                const satAngle = (Date.now() / 4000) % (Math.PI * 2);
                const sx = px + (p.r + 18) * Math.cos(satAngle);
                const sy = py + (p.r + 18) * Math.sin(satAngle);
                sCtx.beginPath();
                sCtx.arc(sx, sy, 2.5, 0, Math.PI * 2);
                sCtx.fillStyle = '#38bdf8';
                sCtx.shadowBlur = 8;
                sCtx.shadowColor = '#38bdf8';
                sCtx.fill();
                sCtx.shadowBlur = 0;
            }

            // Shine highlight
            const shine = sCtx.createRadialGradient(px - p.r * 0.38, py - p.r * 0.38, 0, px - p.r * 0.38, py - p.r * 0.38, p.r * 0.55);
            shine.addColorStop(0, 'rgba(255,255,255,0.22)');
            shine.addColorStop(1, 'transparent');
            sCtx.fillStyle = shine;
            sCtx.beginPath();
            sCtx.arc(px, py, p.r, 0, Math.PI * 2);
            sCtx.fill();

            sCtx.restore();
        }

        function drawShootingStars() {
            for (let i = shootingStars.length - 1; i >= 0; i--) {
                const ss = shootingStars[i];
                sCtx.save();
                sCtx.globalAlpha = ss.alpha;
                sCtx.strokeStyle = 'rgba(255,255,255,0.9)';
                sCtx.lineWidth = 1.5;
                sCtx.shadowBlur = 8;
                sCtx.shadowColor = 'white';
                sCtx.beginPath();
                sCtx.moveTo(ss.x, ss.y);
                sCtx.lineTo(ss.x - ss.len * Math.cos(ss.angle), ss.y - ss.len * Math.sin(ss.angle));
                sCtx.stroke();
                sCtx.restore();

                ss.x += ss.speed * Math.cos(ss.angle);
                ss.y += ss.speed * Math.sin(ss.angle);
                ss.alpha -= 0.025;

                if (ss.alpha <= 0 || ss.x > spaceW || ss.y > spaceH) {
                    shootingStars.splice(i, 1);
                }
            }
        }

        let spaceT = 0;
        function spaceLoop() {
            spaceT++;
            drawNebulaBackground();
            drawStars(spaceT);
            PLANETS.forEach(drawPlanet);
            drawShootingStars();

            if (Math.random() < 0.004) addShootingStar();

            requestAnimationFrame(spaceLoop);
        }

        resizeSpace();
        createStars(180);
        window.addEventListener('resize', () => { resizeSpace(); createStars(180); });
        spaceLoop();
    }

    // =============================================================
    // SECTION 2: TLE DISPLAY
    // =============================================================
    if (satelliteSelect && tleDisplayPanel && tleContent) {
        satelliteSelect.addEventListener('change', (e) => {
            const selected = e.target.value;
            if (selected === 'all' || !window.satelliteTles || !window.satelliteTles[selected]) {
                tleDisplayPanel.style.display = 'none';
            } else {
                tleContent.textContent = window.satelliteTles[selected];
                tleDisplayPanel.style.display = 'block';
            }
            // Fetch satellite details on selection
            if (selected !== 'all') fetchSatelliteDetails(selected);
        });
    }

    // =============================================================
    // SECTION 3: SATELLITE DETAILS PANEL
    // =============================================================
    const satDetailsPanel   = document.getElementById('sat-details-panel');
    const satDetailsList    = document.getElementById('sat-details-list');
    const satDetailsCloseBtn= document.getElementById('sat-details-close-btn');

    function fetchSatelliteDetails(name) {
        if (!satDetailsPanel || !satDetailsList) return;
        fetch(`/api/satellite_details?name=${encodeURIComponent(name)}`)
            .then(r => r.json())
            .then(data => {
                if (!data.success) return;
                const d = data.details;
                const fields = [
                    ['NORAD ID',         d.norad_id],
                    ['Inclination',      `${d.inclination_deg}°`],
                    ['Eccentricity',     d.eccentricity],
                    ['RAAN',             `${d.raan_deg}°`],
                    ['Arg. Perigee',     `${d.arg_perigee_deg}°`],
                    ['Mean Motion',      `${d.mean_motion_rev_day} rev/day`],
                    ['Approx. Altitude', `${d.approx_altitude_km} km`],
                    ['Mean Anomaly',     `${d.mean_anomaly_deg}°`],
                    ['Bstar Drag',       d.bstar_drag],
                ];
                satDetailsList.innerHTML = fields.map(([label, val]) => `
                    <li class="list-group-item">
                        <span class="det-label">${label}</span>
                        <span class="det-value">${val}</span>
                    </li>`).join('');
                satDetailsPanel.classList.remove('d-none');
            })
            .catch(err => console.error('Satellite details error:', err));
    }

    if (satDetailsCloseBtn) {
        satDetailsCloseBtn.addEventListener('click', () => satDetailsPanel.classList.add('d-none'));
    }

    // =============================================================
    // SECTION 4: MISSION CONTROL POLLING
    // =============================================================
    function updateMissionControl() {
        fetch('/api/status')
            .then(res => res.json())
            .then(data => {
                const totalSatsEl   = document.getElementById('mc-total-sats');
                const totalDebrisEl = document.getElementById('mc-total-debris');
                const lastUpdateEl  = document.getElementById('dataset-last-update');
                const statusBadge   = document.getElementById('dataset-status-badge');

                if (totalSatsEl)   totalSatsEl.textContent   = data.active_satellites_count;
                if (totalDebrisEl) totalDebrisEl.textContent = data.debris_count;
                if (lastUpdateEl)  lastUpdateEl.textContent  = data.last_tle_update || 'N/A';
                
                if (statusBadge) {
                    statusBadge.textContent = data.dataset_status;
                    statusBadge.className = data.dataset_status === 'Updated'
                        ? 'badge bg-success' : 'badge bg-warning';
                }
                if (data.next_scheduled_run) window.nextRunTimestamp = data.next_scheduled_run;
            })
            .catch(err => console.error("Error updating mission control:", err));
    }

    if (document.getElementById('mc-total-sats')) {
        updateMissionControl();
        setInterval(updateMissionControl, 10000);
    }

    // =============================================================
    // SECTION 5: SUMMARY CARDS
    // =============================================================
    function updateSummaryCards(alerts, run, totalPairs, activeSats, debrisCount) {
        const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };

        const sats = activeSats || 0;
        const debris = debrisCount || 0;
        const comparisons = totalPairs || (sats * debris) || 0;
        const potential = alerts ? alerts.filter(a => a.risk_level === 'HIGH' || a.risk_level === 'MEDIUM').length : 0;
        
        set('sum-sats',        sats);
        set('sum-debris',      debris);
        set('sum-comparisons', comparisons);
        set('sum-collisions',  potential);

        if (run) {
            const start = new Date(run.run_timestamp);
            const now = new Date();
            const diffSec = Math.round((now - start) / 1000);
            set('sum-duration', diffSec < 60 ? `${diffSec}s` : `${Math.round(diffSec/60)}m`);
        }

        // Pop animation on cards
        document.querySelectorAll('.summary-card').forEach((el, i) => {
            el.classList.remove('pop');
            setTimeout(() => el.classList.add('pop'), i * 70);
        });
    }

    // =============================================================
    // SECTION 6: COUNTDOWN TIMER
    // =============================================================
    function updateCountdown() {
        const countdownEl = document.getElementById('dataset-next-update');
        const sumNext     = document.getElementById('sum-next-update');
        if (!countdownEl || !window.nextRunTimestamp) return;

        const nextRun = new Date(window.nextRunTimestamp).getTime();
        const now = new Date().getTime();
        const diff = nextRun - now;

        if (diff <= 0) {
            if (countdownEl) countdownEl.textContent = "Scanning...";
            if (sumNext) sumNext.textContent = "Scanning...";
            return;
        }

        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((diff % (1000 * 60)) / 1000);
        const display = `${minutes}m ${seconds}s`;

        if (countdownEl) countdownEl.textContent = display;
        if (sumNext) sumNext.textContent = display;
    }

    if (document.getElementById('dataset-next-update')) {
        setInterval(updateCountdown, 1000);
    }

    // =============================================================
    // SECTION 7: RISK METER
    // =============================================================
    function updateRiskMeter(alerts) {
        const container = document.getElementById('risk-meter-container');
        const arc       = document.getElementById('risk-arc');
        const scoreText = document.getElementById('risk-score-text');
        const labelText = document.getElementById('risk-label-text');
        const recPanel  = document.getElementById('ai-recommendation-panel');

        if (!container || !arc || !scoreText) return;

        // Calculate risk score 0-100
        let score = 0;
        let topRisk = 'SAFE';
        let topAlert = null;

        if (alerts && alerts.length > 0) {
            // Weight: HIGH=100, MEDIUM=60, LOW=30, SAFE=5
            const weights = { HIGH: 100, MEDIUM: 60, LOW: 30, SAFE: 5 };
            const maxW = Math.max(...alerts.map(a => weights[a.risk_level] || 0));
            score = maxW;
            topAlert = alerts.find(a => weights[a.risk_level] === maxW);
            topRisk  = topAlert ? topAlert.risk_level : 'SAFE';
        }

        const arcLen = 251.2;
        const offset = arcLen - (arcLen * score / 100);

        // Color based on risk
        let color = '#34d399'; // green safe
        let label = 'SAFE';
        if (score >= 75) { color = '#f87171'; label = 'HIGH RISK'; }
        else if (score >= 40) { color = '#fbbf24'; label = 'MODERATE'; }
        else if (score >= 15) { color = '#38bdf8'; label = 'LOW RISK'; }

        arc.setAttribute('stroke', color);
        arc.setAttribute('stroke-dashoffset', offset.toFixed(1));
        scoreText.textContent = `${score}%`;
        scoreText.setAttribute('fill', color);
        labelText.textContent = label;

        container.classList.remove('d-none');

        // AI Recommendation panel
        if (recPanel) {
            recPanel.innerHTML = buildRecommendationHTML(topRisk, topAlert);
        }
    }

    function buildRecommendationHTML(risk, alert) {
        const configs = {
            HIGH: {
                icon: 'fa-radiation text-danger',
                title: '⚠ CRITICAL RISK ASSESSMENT',
                color: 'text-danger',
                items: [
                    { icon: 'fa-siren text-danger', text: 'Activate emergency conjunction protocols immediately.' },
                    { icon: 'fa-satellite text-warning', text: `Maneuver satellite: ${alert ? alert.satellite_name : '—'}` },
                    { icon: 'fa-ruler text-info', text: `Miss distance: ${alert ? alert.min_distance + ' km' : '—'}` },
                    { icon: 'fa-bolt text-warning', text: `Rel. velocity: ${alert && alert.relative_velocity ? alert.relative_velocity.toFixed(2) + ' km/s' : '—'}` },
                    { icon: 'fa-triangle-exclamation text-danger', text: 'Notify mission team and file CDM report.' }
                ]
            },
            MEDIUM: {
                icon: 'fa-circle-exclamation text-warning',
                title: '⚡ ELEVATED RISK ADVISORY',
                color: 'text-warning',
                items: [
                    { icon: 'fa-binoculars text-info', text: 'Increase monitoring frequency to 1-hour intervals.' },
                    { icon: 'fa-chart-line text-warning', text: 'Re-run SGP4 propagation with updated TLE epoch.' },
                    { icon: 'fa-ruler text-info', text: `Miss distance: ${alert ? alert.min_distance + ' km' : '—'}` },
                    { icon: 'fa-clock text-warning', text: `TCA: ${alert ? alert.tca.substring(0,19).replace('T',' ') : '—'}` },
                    { icon: 'fa-shield-halved text-success', text: 'Prepare contingency maneuver plan.' }
                ]
            },
            LOW: {
                icon: 'fa-circle-info text-info',
                title: '🔵 LOW RISK MONITORING',
                color: 'text-info',
                items: [
                    { icon: 'fa-check text-success', text: 'Continue nominal operations.' },
                    { icon: 'fa-eye text-info', text: 'Routine monitoring is sufficient.' },
                    { icon: 'fa-calendar text-secondary', text: 'Schedule next propagation check.' },
                    { icon: 'fa-database text-secondary', text: 'Log event to mission database.' }
                ]
            },
            SAFE: {
                icon: 'fa-shield-check text-success',
                title: '✅ ALL SYSTEMS NOMINAL',
                color: 'text-success',
                items: [
                    { icon: 'fa-check-circle text-success', text: 'No conjunction threats detected.' },
                    { icon: 'fa-satellite text-info', text: 'All tracked objects within safe separation.' },
                    { icon: 'fa-clock-rotate-left text-secondary', text: 'Next scheduled scan running on timer.' },
                    { icon: 'fa-tower-broadcast text-info', text: 'Monitoring systems nominal.' }
                ]
            }
        };

        const cfg = configs[risk] || configs['SAFE'];
        const itemsHTML = cfg.items.map((item, i) => `
            <div class="ai-rec-item" style="animation-delay:${i * 0.07}s">
                <i class="fa-solid ${item.icon}" style="margin-top:2px;"></i>
                <span>${item.text}</span>
            </div>`).join('');

        return `
            <h5><i class="fa-solid ${cfg.icon} me-2"></i><span class="${cfg.color}">${cfg.title}</span></h5>
            ${itemsHTML}`;
    }

    // =============================================================
    // SECTION 8: TIMELINE
    // =============================================================
    function updateTimeline(alerts) {
        const container = document.getElementById('timeline-container');
        if (!container) return;

        if (!alerts || alerts.length === 0) {
            container.innerHTML = '<div class="text-muted text-center py-3">No alerts for this run.</div>';
            return;
        }

        const colorMap = { HIGH: '#f87171', MEDIUM: '#fbbf24', LOW: '#38bdf8', SAFE: '#34d399' };
        container.innerHTML = alerts.slice(0, 12).map(alert => {
            const dot   = colorMap[alert.risk_level] || '#34d399';
            const badge = alert.risk_level === 'HIGH' ? 'danger'
                        : alert.risk_level === 'MEDIUM' ? 'warning text-dark'
                        : alert.risk_level === 'LOW' ? 'info'
                        : 'success';
            const time  = (alert.created_at || alert.tca || '').substring(0, 19).replace('T', ' ');
            const prob  = alert.collision_probability != null ? `${(alert.collision_probability * 100).toExponential(2)}%` : '—';
            const vel   = alert.relative_velocity != null ? `${Number(alert.relative_velocity).toFixed(2)} km/s` : '—';
            return `
            <div class="timeline-item">
                <span class="timeline-dot" style="background:${dot};color:${dot};"></span>
                <div class="timeline-card">
                    <div class="d-flex justify-content-between align-items-start flex-wrap gap-1">
                        <span class="fw-bold text-light">${alert.satellite_name}</span>
                        <span class="badge bg-${badge} ms-auto">${alert.risk_level}</span>
                    </div>
                    <div class="text-muted small mt-1">
                        <i class="fa-solid fa-recycle me-1"></i>${alert.debris_name}
                    </div>
                    <div class="d-flex gap-3 mt-1 flex-wrap">
                        <span class="timeline-time"><i class="fa-solid fa-ruler me-1"></i>${alert.min_distance} km</span>
                        <span class="timeline-time"><i class="fa-solid fa-bolt me-1"></i>${vel}</span>
                        <span class="timeline-time"><i class="fa-solid fa-percent me-1"></i>${prob}</span>
                    </div>
                    <div class="timeline-time mt-1"><i class="fa-regular fa-clock me-1"></i>${time}</div>
                </div>
            </div>`;
        }).join('');
    }

    // =============================================================
    // SECTION 9: SEARCH & FILTER BAR
    // =============================================================
    const searchBar  = document.getElementById('result-search');
    const filterBtns = document.querySelectorAll('.filter-btn');
    let currentFilter = 'all';

    function applyFilter() {
        const query = searchBar ? searchBar.value.toLowerCase() : '';
        const rows  = resultsTbody ? resultsTbody.querySelectorAll('tr') : [];

        rows.forEach(row => {
            const riskAttr = (row.getAttribute('data-risk') || '').toLowerCase();
            const satName  = (row.getAttribute('data-satellite') || '').toLowerCase();
            const debName  = (row.getAttribute('data-debris') || '').toLowerCase();

            const matchesFilter = currentFilter === 'all' || riskAttr === currentFilter;
            const matchesSearch = !query || satName.includes(query) || debName.includes(query);

            row.style.display = (matchesFilter && matchesSearch) ? '' : 'none';
        });
    }

    if (searchBar) searchBar.addEventListener('input', applyFilter);

    filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            filterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentFilter = btn.getAttribute('data-filter') || 'all';
            applyFilter();
        });
    });

    // =============================================================
    // SECTION 10: CONJUNCTION ANIMATION
    // =============================================================
    class Particle {
        constructor(x, y) {
            this.x = x;  this.y = y;
            this.vx = (Math.random() - 0.5) * 10;
            this.vy = (Math.random() - 0.5) * 10;
            this.radius = Math.random() * 4 + 1;
            this.alpha  = 1;
            this.color  = `hsl(${Math.random() * 50 + 15}, 100%, 50%)`;
        }
        draw() {
            ctx.save();
            ctx.globalAlpha = this.alpha;
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
            ctx.fillStyle = this.color;
            ctx.shadowBlur = 14; ctx.shadowColor = this.color;
            ctx.fill();
            ctx.restore();
        }
        update() { this.x += this.vx; this.y += this.vy; this.vy += 0.12; this.alpha -= 0.02; }
    }

    class DebrisFragment {
        constructor(x, y) {
            this.x = x; this.y = y;
            this.vx = (Math.random() - 0.5) * 5;
            this.vy = (Math.random() - 0.5) * 5;
            this.size = Math.random() * 4 + 2;
            this.alpha = 1;
            this.rotation = Math.random() * Math.PI * 2;
            this.rotSpeed = (Math.random() - 0.5) * 0.2;
        }
        draw() {
            ctx.save();
            ctx.globalAlpha = this.alpha;
            ctx.translate(this.x, this.y);
            ctx.rotate(this.rotation);
            ctx.fillStyle = '#94a3b8';
            ctx.fillRect(-this.size / 2, -this.size / 2, this.size, this.size * 0.6);
            ctx.restore();
        }
        update() {
            this.x += this.vx; this.y += this.vy;
            this.vy += 0.05; this.alpha -= 0.012;
            this.rotation += this.rotSpeed;
        }
    }

    function animateCollision(alert) {
        if (!canvas || !ctx) return;
        canvas.width  = canvas.parentElement.clientWidth;
        canvas.height = canvas.parentElement.clientHeight;

        const W = canvas.width, H = canvas.height;
        let frame = 0;
        let particles  = [];
        let fragments  = [];
        let phase      = 'approach'; // approach → collision → debris
        let phaseTimer = 0;

        const sat = { x: 60,     y: H/2,     r: 10, color: '#38bdf8', trail: [] };
        const deb = { x: W - 60, y: H/2 + 10, r: 7,  color: '#f87171', trail: [] };
        const midX = W / 2, midY = H / 2;
        const satSpeedX = (midX - sat.x) / 110;
        const satSpeedY = (midY - sat.y) / 110;
        const debSpeedX = (midX - deb.x) / 110;
        const debSpeedY = (midY - deb.y) / 110;

        const banner = document.getElementById('collision-alert-banner');
        if (banner) banner.classList.add('d-none');

        function drawLabel(obj, label) {
            ctx.font = '10px "Share Tech Mono"';
            ctx.fillStyle = 'rgba(255,255,255,0.6)';
            ctx.textAlign = 'center';
            ctx.fillText(label, obj.x, obj.y - obj.r - 8);
        }

        function drawOrbitLine(cx, cy, rx, ry) {
            ctx.save();
            ctx.strokeStyle = 'rgba(56,189,248,0.08)';
            ctx.lineWidth   = 1;
            ctx.setLineDash([3, 5]);
            ctx.beginPath();
            ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
        }

        function drawSphereObject(obj, label) {
            // Trail
            obj.trail.push({ x: obj.x, y: obj.y });
            if (obj.trail.length > 22) obj.trail.shift();
            obj.trail.forEach((pt, i) => {
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, obj.r * 0.35, 0, Math.PI * 2);
                ctx.fillStyle = obj.color + Math.floor((i / obj.trail.length) * 99).toString(16).padStart(2,'0');
                ctx.fill();
            });

            // Glow
            const grd = ctx.createRadialGradient(obj.x, obj.y, 0, obj.x, obj.y, obj.r * 2.2);
            grd.addColorStop(0, obj.color + '55');
            grd.addColorStop(1, 'transparent');
            ctx.fillStyle = grd;
            ctx.beginPath();
            ctx.arc(obj.x, obj.y, obj.r * 2.2, 0, Math.PI * 2);
            ctx.fill();

            // Main body
            ctx.beginPath();
            ctx.arc(obj.x, obj.y, obj.r, 0, Math.PI * 2);
            ctx.fillStyle = obj.color;
            ctx.shadowBlur = 18; ctx.shadowColor = obj.color;
            ctx.fill();
            ctx.shadowBlur = 0;
            drawLabel(obj, label);
        }

        function loop() {
            ctx.fillStyle = 'rgba(2,6,23,0.25)';
            ctx.fillRect(0, 0, W, H);

            drawOrbitLine(midX, midY, W * 0.42, H * 0.22);
            drawOrbitLine(midX, midY + 5, W * 0.40, H * 0.18);

            if (phase === 'approach') {
                sat.x += satSpeedX; sat.y += satSpeedY;
                deb.x += debSpeedX; deb.y += debSpeedY;
                drawSphereObject(sat, alert ? alert.satellite_name.substring(0,12) : 'SAT');
                drawSphereObject(deb, alert ? alert.debris_name.substring(0,12)    : 'DEB');

                const d = Math.hypot(sat.x - deb.x, sat.y - deb.y);
                if (d < sat.r + deb.r + 5) {
                    phase = 'collision';
                    for (let i = 0; i < 80; i++)  particles.push(new Particle(midX, midY));
                    for (let i = 0; i < 30; i++)  fragments.push(new DebrisFragment(midX, midY));
                    if (banner) {
                        document.getElementById('collision-banner-text').innerHTML =
                            `CRITICAL CONJUNCTION DETECTED!<br><small>${alert ? alert.satellite_name : ''} ↔ ${alert ? alert.debris_name : ''}</small>`;
                        banner.classList.remove('d-none');
                    }
                }

            } else if (phase === 'collision') {
                // Shockwave
                ctx.beginPath();
                ctx.arc(midX, midY, phaseTimer * 3, 0, Math.PI * 2);
                ctx.strokeStyle = `rgba(248,113,113,${Math.max(0, 0.6 - phaseTimer * 0.02)})`;
                ctx.lineWidth = 3;
                ctx.stroke();

                // Flash
                ctx.fillStyle = `rgba(255,200,100,${Math.max(0, 0.5 - phaseTimer * 0.03)})`;
                ctx.fillRect(0, 0, W, H);

                particles = particles.filter(p => { p.update(); if (p.alpha > 0) { p.draw(); return true; } return false; });
                fragments = fragments.filter(f => { f.update(); if (f.alpha > 0) { f.draw(); return true; } return false; });
                phaseTimer++;

                if (phaseTimer > 90) phase = 'debris';

            } else {
                particles = particles.filter(p => { p.update(); if (p.alpha > 0) { p.draw(); return true; } return false; });
                fragments = fragments.filter(f => { f.update(); if (f.alpha > 0) { f.draw(); return true; } return false; });
            }

            frame++;
            animationFrameId = requestAnimationFrame(loop);
        }

        if (animationFrameId) cancelAnimationFrame(animationFrameId);
        loop();
    }

    // =============================================================
    // SECTION 11: ANALYSIS SUBMISSION
    // =============================================================
    if (analysisForm) {
        analysisForm.addEventListener('submit', (e) => {
            e.preventDefault();

            loadingOverlay.classList.remove('d-none');
            loadingOverlay.classList.add('d-flex');

            let progress = 0;
            const steps = [
                { limit: 20, text: "Loading TLE datasets..." },
                { limit: 40, text: "Calculating future positions..." },
                { limit: 65, text: "Running SGP4 propagation..." },
                { limit: 85, text: "Checking collision risks..." },
                { limit: 100, text: "Generating alert report..." }
            ];
            let stepIdx = 0;
            const interval = setInterval(() => {
                if (progress < 99) {
                    progress += 1.5;
                    loadingProgressBar.style.width = `${Math.min(progress, 99)}%`;
                    if (progress >= steps[stepIdx].limit && stepIdx < steps.length - 1) {
                        stepIdx++;
                        loadingStepText.textContent = steps[stepIdx].text;
                    }
                }
            }, 60);

            const formData = new FormData(analysisForm);
            const payload  = {
                satellite_name:    formData.get('satellite_name'),
                prediction_window: parseInt(formData.get('prediction_window')),
                alert_distance:    parseFloat(formData.get('alert_distance'))
            };

            const startMs = Date.now();

            fetch('/api/run_analysis', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            })
            .then(res => res.json())
            .then(data => {
                clearInterval(interval);
                loadingProgressBar.style.width = '100%';

                setTimeout(() => {
                    loadingOverlay.classList.add('d-none');
                    loadingOverlay.classList.remove('d-flex');

                    lastAnalysisData = data.alerts;
                    lastRunInfo      = data.run;

                    renderResults(data.alerts);
                    updateRiskMeter(data.alerts);
                    updateTimeline(data.alerts);
                    updateSummaryCards(
                        data.alerts,
                        data.run,
                        data.total_pairs,
                        data.active_satellites_count,
                        data.debris_count
                    );
                    updateMissionControl();

                    // Show export buttons
                    const csvBtn = document.getElementById('export-csv-btn');
                    const pdfBtn = document.getElementById('download-pdf-btn');
                    if (csvBtn) csvBtn.style.display = 'inline-block';
                    if (pdfBtn) pdfBtn.style.display = 'inline-block';

                    // Show search bar
                    const searchFilterBar = document.getElementById('search-filter-bar');
                    if (searchFilterBar) searchFilterBar.classList.remove('d-none');

                }, 400);
            })
            .catch(err => {
                console.error(err);
                clearInterval(interval);
                loadingOverlay.classList.add('d-none');
                loadingOverlay.classList.remove('d-flex');
            });
        });
    }

    // =============================================================
    // SECTION 12: RENDER RESULTS
    // =============================================================
    function renderResults(alerts) {
        if (!resultsTbody) return;
        resultsTbody.innerHTML = '';

        if (!alerts || alerts.length === 0) {
            resultsTbody.innerHTML = `
                <tr id="no-data-row">
                    <td colspan="7" class="text-center text-muted py-4">No active alerts recorded. Run analysis to scan for risks.</td>
                </tr>`;
            if (animationContainer) animationContainer.classList.add('d-none');
            return;
        }

        let topAlert = null;

        alerts.forEach(alert => {
            const tr = document.createElement('tr');
            tr.className = `risk-row-${alert.risk_level.toLowerCase()}`;
            tr.setAttribute('data-risk',      alert.risk_level.toLowerCase());
            tr.setAttribute('data-satellite', alert.satellite_name);
            tr.setAttribute('data-debris',    alert.debris_name);

            let badgeClass = 'bg-success';
            if (alert.risk_level === 'HIGH')        { badgeClass = 'bg-danger'; if (!topAlert) topAlert = alert; }
            else if (alert.risk_level === 'MEDIUM') { badgeClass = 'bg-warning text-dark'; if (!topAlert) topAlert = alert; }
            else if (alert.risk_level === 'LOW')    { badgeClass = 'bg-info'; if (!topAlert) topAlert = alert; }

            const barW  = alert.risk_level === 'HIGH' ? 90 : alert.risk_level === 'MEDIUM' ? 60 : alert.risk_level === 'LOW' ? 30 : 10;
            const barCl = alert.risk_level === 'HIGH' ? 'danger' : alert.risk_level === 'MEDIUM' ? 'warning' : alert.risk_level === 'LOW' ? 'info' : 'success';
            const vel   = alert.relative_velocity ? `${Number(alert.relative_velocity).toFixed(2)} km/s` : '—';

            tr.innerHTML = `
                <td class="fw-bold">${alert.satellite_name}</td>
                <td>${alert.debris_name}</td>
                <td><span class="mono-font">${alert.min_distance} km</span></td>
                <td><span class="mono-font small">${(alert.tca || '').substring(0,19).replace('T',' ')}</span></td>
                <td>
                    <div class="mini-risk-bar">
                        <div class="mini-risk-fill bg-${barCl}" style="width:${barW}%"></div>
                    </div>
                </td>
                <td><span class="badge ${badgeClass}">${alert.risk_level}</span></td>
                <td><small>${alert.recommendation}</small></td>`;

            resultsTbody.appendChild(tr);
        });

        // Trigger animation
        if (topAlert) {
            if (animationContainer) animationContainer.classList.remove('d-none');
            animateCollision(topAlert);
        } else {
            if (animationContainer) animationContainer.classList.add('d-none');
        }
    }

    // =============================================================
    // SECTION 13: REFRESH TLE DATA
    // =============================================================
    if (refreshBtn) {
        refreshBtn.addEventListener('click', () => {
            refreshBtn.disabled = true;
            refreshBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin me-2"></i>Refreshing...`;
            fetch('/api/refresh_dataset', { method: 'POST' })
                .then(res => res.json())
                .then(() => {
                    refreshBtn.disabled = false;
                    refreshBtn.innerHTML = `<i class="fa-solid fa-rotate me-2"></i>Refresh Dataset`;
                    updateMissionControl();
                })
                .catch(err => {
                    console.error(err);
                    refreshBtn.disabled = false;
                    refreshBtn.innerHTML = `<i class="fa-solid fa-rotate me-2"></i>Refresh Dataset`;
                });
        });
    }

    // =============================================================
    // SECTION 14: CSV EXPORT
    // =============================================================
    const exportCsvBtn = document.getElementById('export-csv-btn');
    if (exportCsvBtn) {
        exportCsvBtn.addEventListener('click', () => {
            if (!lastAnalysisData || lastAnalysisData.length === 0) {
                alert('No analysis data to export. Run analysis first.'); return;
            }
            const headers = ['Satellite', 'Debris', 'Miss Distance (km)', 'TCA', 'Risk Level',
                             'Relative Velocity (km/s)', 'Collision Probability', 'Recommendation'];
            const rows = lastAnalysisData.map(a => [
                `"${a.satellite_name}"`, `"${a.debris_name}"`,
                a.min_distance, `"${(a.tca || '').substring(0,19).replace('T',' ')}"`,
                a.risk_level,
                a.relative_velocity != null ? Number(a.relative_velocity).toFixed(4) : '',
                a.collision_probability != null ? Number(a.collision_probability).toExponential(4) : '',
                `"${a.recommendation}"`
            ]);
            const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
            const blob = new Blob([csv], { type: 'text/csv' });
            const url  = URL.createObjectURL(blob);
            const a    = document.createElement('a');
            a.href = url; a.download = `orbitwatch_analysis_${Date.now()}.csv`;
            a.click();
            URL.revokeObjectURL(url);
        });
    }

    // =============================================================
    // SECTION 15: PDF DOWNLOAD (using jsPDF from CDN)
    // =============================================================
    const downloadPdfBtn = document.getElementById('download-pdf-btn');
    if (downloadPdfBtn) {
        downloadPdfBtn.addEventListener('click', () => {
            if (!lastAnalysisData || !window.jspdf) {
                // Dynamically load jsPDF if not present
                if (!window.jspdf) {
                    const script = document.createElement('script');
                    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
                    script.onload = () => generatePDF();
                    document.head.appendChild(script);
                    return;
                }
            }
            generatePDF();
        });
    }

    function generatePDF() {
        if (typeof window.jspdf === 'undefined' || typeof window.jspdf.jsPDF === 'undefined') {
            // Try loading dynamically
            const script = document.createElement('script');
            script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
            script.onload = () => _buildPDF();
            document.head.appendChild(script);
        } else {
            _buildPDF();
        }
    }

    function _buildPDF() {
        if (!lastAnalysisData) { alert('Run analysis first.'); return; }
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

        const pageW = doc.internal.pageSize.getWidth();
        const pageH = doc.internal.pageSize.getHeight();

        // Background
        doc.setFillColor(2, 6, 23);
        doc.rect(0, 0, pageW, pageH, 'F');

        // Header
        doc.setFillColor(15, 23, 42);
        doc.rect(0, 0, pageW, 22, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(18);
        doc.setTextColor(56, 189, 248);
        doc.text('ORBITWATCH', 10, 13);
        doc.setFontSize(10);
        doc.setTextColor(148, 163, 184);
        doc.text('Collision Risk Screening Report', 10, 20);
        doc.setFontSize(9);
        doc.text(`Generated: ${new Date().toISOString().replace('T',' ').substring(0,19)} UTC`, pageW - 10, 13, { align: 'right' });

        // Summary row
        const satName = document.getElementById('satellite-select')?.value || 'ALL';
        const window_ = document.getElementById('prediction-window')?.value || '24';
        const thresh  = document.getElementById('alert-distance')?.value || '50';
        doc.setFontSize(9);
        doc.setTextColor(248, 250, 252);
        doc.text(`Target: ${satName}   |   Window: ${window_}h   |   Threshold: ${thresh} km   |   Alerts: ${lastAnalysisData.length}`, 10, 30);

        // Table
        let y = 38;
        const colW = [45, 40, 28, 48, 22, 28, 20, 45];
        const headers = ['Satellite', 'Debris', 'Distance(km)', 'TCA', 'Risk', 'Rel.Vel(km/s)', 'Prob.', 'Recommendation'];

        // Header row bg
        doc.setFillColor(30, 41, 59);
        doc.rect(8, y - 5, pageW - 16, 8, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(56, 189, 248);
        let cx = 10;
        headers.forEach((h, i) => { doc.text(h, cx, y); cx += colW[i]; });
        y += 6;

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);

        lastAnalysisData.forEach((alert, idx) => {
            if (y > pageH - 15) { doc.addPage(); doc.setFillColor(2,6,23); doc.rect(0,0,pageW,pageH,'F'); y = 20; }

            if (idx % 2 === 0) {
                doc.setFillColor(15, 23, 42);
                doc.rect(8, y - 4, pageW - 16, 7, 'F');
            }

            const riskColor = alert.risk_level === 'HIGH'   ? [248,113,113]
                            : alert.risk_level === 'MEDIUM' ? [251,191,36]
                            : alert.risk_level === 'LOW'    ? [56,189,248]
                            :                                 [52,211,153];
            doc.setTextColor(248, 250, 252);
            cx = 10;
            const vals = [
                alert.satellite_name.substring(0, 20),
                alert.debris_name.substring(0, 18),
                String(alert.min_distance),
                (alert.tca || '').substring(0, 19).replace('T', ' '),
                '', // Risk level rendered with color
                alert.relative_velocity != null ? Number(alert.relative_velocity).toFixed(3) : '—',
                alert.collision_probability != null ? Number(alert.collision_probability).toExponential(2) : '—',
                alert.recommendation.substring(0, 40)
            ];
            vals.forEach((v, i) => {
                if (i === 4) {
                    doc.setTextColor(...riskColor);
                    doc.text(alert.risk_level, cx, y);
                    doc.setTextColor(248, 250, 252);
                } else {
                    doc.text(v, cx, y);
                }
                cx += colW[i];
            });
            y += 7;
        });

        // Footer
        doc.setFontSize(7);
        doc.setTextColor(100, 116, 139);
        doc.text('OrbitWatch — Continuous Collision Risk Screening System | Local TLE Datasets', pageW / 2, pageH - 5, { align: 'center' });

        doc.save(`orbitwatch_report_${Date.now()}.pdf`);
    }

    // =============================================================
    // SECTION 16: PRESET SATELLITE DATA (New Satellite Page)
    // =============================================================
    const PRESETS = {
        demosat: {
            name:        'DEMOSAT-1',
            country:     'USA',
            launch_date: '2026-01-15',
            orbit_type:  'LEO',
            mission:     'Technology Demonstration',
            tle_line1:   '1 99999U 26190A   26190.50000000  .00020000  00000-0  40000-3 0  9995',
            tle_line2:   '2 99999  51.6420  24.3810 0005500 103.2400 321.4300 15.499001001231',
            description: 'A demonstration satellite used for orbital mechanics testing and collision screening validation.'
        },
        iss: {
            name:        'ISS (ZARYA)',
            country:     'USA / Russia',
            launch_date: '1998-11-20',
            orbit_type:  'LEO',
            mission:     'Crewed Space Station',
            tle_line1:   '1 25544U 98067A   26190.50000000  .00016717  00000-0  30225-3 0  9990',
            tle_line2:   '2 25544  51.6418  24.3821 0005423 103.2384 321.4328 15.49896543431186',
            description: 'International Space Station — a habitable artificial satellite in low Earth orbit serving as a microgravity and space environment research laboratory.'
        },
        hubble: {
            name:        'HST (HUBBLE)',
            country:     'USA',
            launch_date: '1990-04-24',
            orbit_type:  'LEO',
            mission:     'Space Telescope / Astronomy',
            tle_line1:   '1 20580U 90037B   26190.50000000  .00001234  00000-0  10000-3 0  9991',
            tle_line2:   '2 20580  28.4682 120.1234 0003456 220.1234 140.1234 15.02345678  1234',
            description: 'Hubble Space Telescope — a space telescope launched into low Earth orbit. It has a 2.4-metre primary mirror and observes in ultraviolet, visible, and near-infrared spectra.'
        }
    };

    function fillPreset(presetKey) {
        const d = PRESETS[presetKey];
        if (!d) return;
        const set = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
        set('name',        d.name);
        set('country',     d.country);
        set('launch_date', d.launch_date);
        set('orbit_type',  d.orbit_type);
        set('mission',     d.mission);
        set('tle_line1',   d.tle_line1);
        set('tle_line2',   d.tle_line2);
        set('description', d.description);
    }

    const loadDemoSatBtn = document.getElementById('load-demosat-btn');
    const loadIssBtn     = document.getElementById('load-iss-btn');
    const loadHubbleBtn  = document.getElementById('load-hubble-btn');
    const clearBtn       = document.getElementById('clear-btn');

    if (loadDemoSatBtn) loadDemoSatBtn.addEventListener('click', () => fillPreset('demosat'));
    if (loadIssBtn)     loadIssBtn.addEventListener('click',     () => fillPreset('iss'));
    if (loadHubbleBtn)  loadHubbleBtn.addEventListener('click',  () => fillPreset('hubble'));

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            if (newSatelliteForm) {
                newSatelliteForm.reset();
                const orbitSel = document.getElementById('orbit_type');
                if (orbitSel) orbitSel.selectedIndex = 0;
                const errEl  = document.getElementById('error-alert');
                const succEl = document.getElementById('success-alert');
                if (errEl)  errEl.classList.add('d-none');
                if (succEl) succEl.classList.add('d-none');
            }
        });
    }

    // =============================================================
    // SECTION 17: REGISTER NEW SATELLITE
    // =============================================================
    if (newSatelliteForm) {
        newSatelliteForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const formData = new FormData(newSatelliteForm);
            const payload  = {};
            formData.forEach((value, key) => payload[key] = value);

            const errEl  = document.getElementById('error-alert');
            const succEl = document.getElementById('success-alert');
            errEl.classList.add('d-none');
            succEl.classList.add('d-none');

            const submitBtn = newSatelliteForm.querySelector('[type="submit"]');
            if (submitBtn) { submitBtn.disabled = true; submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-2"></i>Registering...'; }

            fetch('/api/add_satellite', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            })
            .then(res => res.json())
            .then(data => {
                if (data.success) {
                    succEl.classList.remove('d-none');
                    sessionStorage.setItem('sat_registered', payload.name || 'Satellite');
                    setTimeout(() => { window.location.href = '/dashboard'; }, 1500);
                } else {
                    if (submitBtn) { submitBtn.disabled = false; submitBtn.innerHTML = '<i class="fa-solid fa-save me-2"></i>Save & Register'; }
                    errEl.textContent = data.error || 'Failed to register satellite.';
                    errEl.classList.remove('d-none');
                }
            })
            .catch(err => {
                console.error(err);
                if (submitBtn) { submitBtn.disabled = false; submitBtn.innerHTML = '<i class="fa-solid fa-save me-2"></i>Save & Register'; }
                errEl.textContent = 'Server error while registering satellite.';
                errEl.classList.remove('d-none');
            });
        });
    }

    // =============================================================
    // SECTION 18: POST-REDIRECT SUCCESS TOAST
    // =============================================================
    const registeredName = sessionStorage.getItem('sat_registered');
    if (registeredName) {
        sessionStorage.removeItem('sat_registered');
        const toastEl   = document.getElementById('status-toast');
        const toastBody = document.getElementById('status-toast-body');
        if (toastEl && toastBody) {
            toastBody.textContent = `Satellite "${registeredName}" registered successfully.`;
            const toast = new bootstrap.Toast(toastEl, { delay: 5000 });
            toast.show();
        }
    }

    // =============================================================
    // SECTION 19: SATELLITE SEARCH BAR (dropdown filter)
    // =============================================================
    const satSearchInput = document.getElementById('satellite-search-input');
    if (satSearchInput && satelliteSelect) {
        const origOptions = Array.from(satelliteSelect.options).map(o => ({ value: o.value, text: o.text }));
        satSearchInput.addEventListener('input', () => {
            const q = satSearchInput.value.toLowerCase();
            const prev = satelliteSelect.value;
            satelliteSelect.innerHTML = '';
            origOptions.filter(o => o.value === 'all' || o.text.toLowerCase().includes(q))
                .forEach(o => {
                    const opt = document.createElement('option');
                    opt.value = o.value; opt.text = o.text;
                    if (o.value === prev) opt.selected = true;
                    satelliteSelect.appendChild(opt);
                });
        });
    }

    // =============================================================
    // SECTION 20: ANALYSIS HISTORY
    // =============================================================
    function loadAnalysisHistory() {
        const container = document.getElementById('history-container');
        if (!container) return;

        fetch('/api/history')
            .then(r => r.json())
            .then(data => {
                if (!data.success || !data.history || data.history.length === 0) {
                    container.innerHTML = '<div class="text-muted text-center py-3 small">No analysis history found. Run analysis to begin.</div>';
                    return;
                }
                container.innerHTML = data.history.map(entry => {
                    const run = entry.run;
                    const ts  = (run.run_timestamp || '').substring(0, 19).replace('T', ' ');
                    const highAlerts = (entry.alerts || []).filter(a => a.risk_level === 'HIGH').length;
                    const badgeClass = highAlerts > 0 ? 'bg-danger' : entry.alert_count > 0 ? 'bg-warning text-dark' : 'bg-success';
                    const badgeText  = highAlerts > 0 ? `${highAlerts} HIGH` : entry.alert_count > 0 ? `${entry.alert_count} alerts` : 'CLEAR';
                    return `
                    <div class="d-flex justify-content-between align-items-start border-bottom border-secondary pb-2 mb-2">
                        <div>
                            <div class="small text-light fw-bold"><i class="fa-solid fa-play-circle me-1 text-info"></i>${ts}</div>
                            <div class="text-muted" style="font-size:0.75rem;">Window: ${run.prediction_window}h &nbsp;|&nbsp; Pairs: ${run.objects_processed}</div>
                        </div>
                        <span class="badge ${badgeClass} ms-2">${badgeText}</span>
                    </div>`;
                }).join('');
            })
            .catch(() => {
                if (container) container.innerHTML = '<div class="text-muted text-center py-3 small">History unavailable.</div>';
            });
    }

    if (document.getElementById('history-container')) {
        loadAnalysisHistory();
        // Refresh history after each analysis run
        if (analysisForm) {
            analysisForm.addEventListener('submit', () => setTimeout(loadAnalysisHistory, 6000));
        }
    }

}); // END DOMContentLoaded

// Update Scheduler Interval Helper
function updateSchedulerInterval(val) {
    fetch('/api/update_config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ update_interval: parseInt(val) })
    })
    .then(res => res.json())
    .then(data => { if (data.success) console.log("Scheduled job interval updated."); });
}
