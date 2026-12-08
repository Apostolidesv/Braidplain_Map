
// ========================================
// 1. INITIALIZE LEAFLET MAP
// ========================================

const map = L.map("map", {

    center: [61.5, -143.5],
    zoom: 5,
    minZoom: 3,
    maxZoom: 18,
    preferCanvas: true

});


// ========================================
// 2. BASEMAPS
// ========================================


// ========================================
// 2. BASEMAPS — NO API KEY REQUIRED
// ========================================

// Standard OpenStreetMap

const osmMap = L.tileLayer(

    "https://tile.openstreetmap.org/{z}/{x}/{y}.png",

    {
        maxZoom: 19,

        attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }

).addTo(map);


// Humanitarian OpenStreetMap

const hotMap = L.tileLayer(

    "https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png",

    {
        maxZoom: 19,

        attribution:
            '&copy; OpenStreetMap contributors | HOT | OpenStreetMap France'
    }

);


// Basemap selector

L.control.layers({

    "OpenStreetMap": osmMap,

    "Humanitarian OpenStreetMap": hotMap

}, {}, {

    position: "topright"

}).addTo(map);


// Scale bar

L.control.scale({

    position: "bottomleft",

    metric: true,

    imperial: false

}).addTo(map);


// ========================================
// 3. MAP SETTINGS
// ========================================

let currentRegion = "all";

let currentMetric = "NDVI_Trend_perYear";

let currentLakeYear = "1986";

let braidplainData;

let watershedData;

let lakeData;

let braidplainLayer;

let watershedLayer;

let newSitesLoaded = false;

let missingNewSites = 8;


const markerLayer = L.layerGroup().addTo(map);


const lakeLayer = L.geoJSON(null, {

    style: {

        color: "#1589c0",
        weight: 1.5,
        fillColor: "#6cc6e3",
        fillOpacity: 0.35

    },

    interactive: false

}).addTo(map);


// ========================================
// 4. NEW BRAIDPLAIN NDVI TRENDS
//
// Original braidplain values are NOT
// overwritten by this dataset.
// ========================================

const newNDVI = {

    "NEW_BP1": {
        trend: 0.008715916375866987,
        years: 3
    },

    "NEW_BP2": {
        trend: -0.00379630205213274,
        years: 3
    },

    "NEW_BP3": {
        trend: 0.0018706307997627646,
        years: 3
    },

    "NEW_BP4": {
        trend: null,
        years: 2
    },

    "NEW_BP5": {
        trend: 0.000013104188440934638,
        years: 5
    },

    "NEW_BP6": {
        trend: -0.014130190657124805,
        years: 4
    },

    "NEW_BP7": {
        trend: 0.0023247018662262958,
        years: 4
    },

    "NEW_BP8": {
        trend: 0.002740914757423386,
        years: 5
    }

};


// ========================================
// 5. COLOR PALETTES
// ========================================

const metrics = {

    NDVI_Trend_perYear: {

        label: "Annual NDVI trend",

        breaks: [

            -0.005,
            -0.001,
             0.001,
             0.005,
             0.010

        ],

        labels: [

            "< −0.005",
            "−0.005 to −0.001",
            "−0.001 to 0.001",
            "0.001 to 0.005",
            "0.005 to 0.010",
            "≥ 0.010"

        ],

        colors: [

            "#a43c5b",
            "#dc8995",
            "#e5e1d4",
            "#b4d7c6",
            "#68b5a4",
            "#227e79"

        ]

    },


    Median_NDVI: {

        label: "Median NDVI",

        breaks: [

            0,
            0.10,
            0.20,
            0.30,
            0.40

        ],

        labels: [

            "< 0",
            "0–0.10",
            "0.10–0.20",
            "0.20–0.30",
            "0.30–0.40",
            "≥ 0.40"

        ],

        colors: [

            "#b7839a",
            "#e7c7ae",
            "#f0e4b6",
            "#b4d5ac",
            "#63a99d",
            "#267582"

        ]

    },


    Glacierized_Percent_2000: {

        label: "Glacierized watershed (%)",

        breaks: [

            10,
            25,
            40,
            55,
            70

        ],

        labels: [

            "< 10%",
            "10–25%",
            "25–40%",
            "40–55%",
            "55–70%",
            "≥ 70%"

        ],

        colors: [

            "#f4ebce",
            "#e3d8b0",
            "#c4d3c0",
            "#95bfc4",
            "#5c9eb5",
            "#27688e"

        ]

    }

};


// ========================================
// 6. HELPER FUNCTIONS
// ========================================

function validNumber(value) {

    return (

        value !== null &&
        value !== undefined &&
        value !== "" &&
        typeof value !== "boolean" &&
        Number.isFinite(Number(value))

    );

}


function getColor(value) {

    if (!validNumber(value)) {

        return "#bfc5c7";

    }

    const metric = metrics[currentMetric];

    let index = 0;

    while (

        index < metric.breaks.length &&
        Number(value) >= metric.breaks[index]

    ) {

        index++;

    }

    return metric.colors[index];

}


function formatNumber(value, decimals = 3) {

    if (!validNumber(value)) {

        return "Not available";

    }

    return Number(value).toFixed(decimals);

}


function escapeHTML(value) {

    return String(value ?? "Not available")

        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

}


function formatUnit(value, decimals, unit) {

    return validNumber(value)

        ? formatNumber(value, decimals) + unit

        : "Not available";

}


function siteID(properties) {

    if (properties.Study_ID) {

        return String(properties.Study_ID);

    }

    const id = properties.BP ??
               properties.braidplain ??
               properties.id;

    if (id === null || id === undefined) {

        return "Unassigned";

    }

    const text = String(id);

    return /^BP/i.test(text)

        ? text

        : "BP" + text;

}


function getRegion(properties) {

    const region = String(

        properties.Region ?? ""

    ).toLowerCase();

    if (region.includes("wrangell")) {

        return "wrangell";

    }

    if (region.includes("juneau")) {

        return "juneau";

    }

    if (region.includes("denali")) {

        return "denali";

    }

    return region;

}


function isVisible(feature) {

    return (

        currentRegion === "all" ||

        getRegion(feature.properties) === currentRegion

    );

}


// ========================================
// 7. LAKE CLASSIFICATION
// ========================================

function getLakeStatus(properties) {

    const value = properties.Has_Lake;

    if (value === true || value === 1) {

        return true;

    }

    if (value === false || value === 0) {

        return false;

    }

    if (typeof value === "string") {

        const text = value.trim().toLowerCase();

        if ([

            "true",
            "1",
            "yes",
            "lake",
            "present",
            "lake present"

        ].includes(text)) {

            return true;

        }

        if ([

            "false",
            "0",
            "no",
            "no lake",
            "absent"

        ].includes(text)) {

            return false;

        }

    }

    return null;

}


function lakeText(properties) {

    const status = getLakeStatus(properties);

    if (status === true) {

        return "Lake present";

    }

    if (status === false) {

        return "No lake";

    }

    return "Unknown";

}


// ========================================
// 8. CREATE CIRCLE AND X SYMBOLS
// ========================================

function createSymbol(properties) {

    const color = getColor(

        properties[currentMetric]

    );

    const status = getLakeStatus(properties);

    let svg;


    // LAKE PRESENT: CIRCLE

    if (status === true) {

        svg = `

            <svg width="28" height="28"
                 viewBox="0 0 28 28">

                <circle

                    cx="14"
                    cy="14"
                    r="10"

                    fill="${color}"

                    stroke="white"
                    stroke-width="3"

                />

                <circle

                    cx="14"
                    cy="14"
                    r="10"

                    fill="none"

                    stroke="#39494d"
                    stroke-width="0.7"

                />

            </svg>

        `;

    }


    // NO LAKE: X SYMBOL

    else if (status === false) {

        svg = `

            <svg width="28" height="28"
                 viewBox="0 0 28 28">

                <path

                    d="M6 6 L22 22 M22 6 L6 22"

                    stroke="white"
                    stroke-width="8"
                    stroke-linecap="round"

                />

                <path

                    d="M6 6 L22 22 M22 6 L6 22"

                    stroke="#39494d"
                    stroke-width="5.5"
                    stroke-linecap="round"

                />

                <path

                    d="M6 6 L22 22 M22 6 L6 22"

                    stroke="${color}"
                    stroke-width="4"
                    stroke-linecap="round"

                />

            </svg>

        `;

    }


    // UNKNOWN LAKE STATUS: SQUARE

    else {

        svg = `

            <svg width="28" height="28"
                 viewBox="0 0 28 28">

                <rect

                    x="5"
                    y="5"

                    width="18"
                    height="18"

                    fill="${color}"

                    stroke="white"
                    stroke-width="2"

                />

            </svg>

        `;

    }


    return L.divIcon({

        className: "bp-symbol",

        html: svg,

        iconSize: [28, 28],

        iconAnchor: [14, 14],

        popupAnchor: [0, -14]

    });

}


// ========================================
// 9. BRAIDPLAIN POLYGON STYLE
// ========================================

function polygonStyle(feature) {

    return {

        fillColor: getColor(

            feature.properties[currentMetric]

        ),

        fillOpacity: 0.65,

        color: "#294750",

        weight: 1.4,

        opacity: 1

    };

}


// ========================================
// 10. POPUP INFORMATION
// ========================================

function createPopup(properties) {

    const p = properties;

    let html = `

        <div class="popup-title">

            ${escapeHTML(siteID(p))}

        </div>

        <div class="popup-row">

            <b>Region:</b>
            ${escapeHTML(p.Region)}

        </div>

        <div class="popup-row">

            <b>Lake status:</b>
            ${lakeText(p)}

        </div>

        <div class="popup-row">

            <b>Median NDVI:</b>
            ${formatNumber(p.Median_NDVI)}

        </div>

        <div class="popup-row">

            <b>Annual NDVI trend:</b>
            ${formatNumber(p.NDVI_Trend_perYear, 5)}

        </div>

    `;


    if (p.Usable_Years !== undefined) {

        html += `

            <div class="popup-row">

                <b>Usable observation years:</b>

                ${escapeHTML(p.Usable_Years)}

            </div>

        `;

    }


    if (p.Lake_Age_Group) {

        html += `

            <div class="popup-row">

                <b>Lake age group:</b>

                ${escapeHTML(p.Lake_Age_Group)}

            </div>

        `;

    }


    html += `

        <hr>

        <b>Watershed characteristics</b>

        <div class="popup-row">

            <b>Watershed area:</b>

            ${formatUnit(
                p.Watershed_Area_km2, 2, " km²"
            )}

        </div>

        <div class="popup-row">

            <b>Mean elevation:</b>

            ${formatUnit(
                p.Elevation_Mean_m, 0, " m"
            )}

        </div>

        <div class="popup-row">

            <b>Glacierized area (2000):</b>

            ${formatUnit(
                p.Glacierized_Percent_2000, 1, "%"
            )}

        </div>

    `;


    // Watershed land-cover percentages

    const area = Number(p.Watershed_Area_km2);

    const categories = [

        ["Snow and ice", p.SnowIce_Area_2020],

        ["Dense short vegetation", p.DenseVeg_Area_2020],

        ["Tree cover", p.TreeCover_Area_2020],

        ["Semi-arid", p.semi_arid_Area_2020],

        ["Desert", p.desert_Area_2020],

        ["Surface water", p.SurfaceWater_Area_2020]

    ];


    if (

        area > 0 &&

        categories.some(item => validNumber(item[1]))

    ) {

        html += "<hr><b>2020 watershed land cover</b>";

        categories.forEach(item => {

            if (validNumber(item[1])) {

                const percent =

                    100 * Number(item[1]) / area;

                html += `

                    <div class="popup-row">

                        ${item[0]}:

                        ${percent.toFixed(1)}%

                    </div>

                `;

            }

        });

        html += `

            <div class="popup-note">

                Percentages describe watershed land
                cover, not braidplain land cover.
                Categories may not sum to 100%.

            </div>

        `;

    }

    return html;

}


// ========================================
// 11. POLYGON INTERACTIONS
// ========================================

function onEachFeature(feature, layer) {

    const p = feature.properties;

    layer.bindPopup(createPopup(p));

    layer.bindTooltip(

        `<b>${escapeHTML(siteID(p))}</b><br>

        NDVI trend:

        ${formatNumber(p.NDVI_Trend_perYear, 5)}`,

        {

            sticky: true

        }

    );

    layer.on({

        mouseover: function(event) {

            if (event.target.setStyle) {

                event.target.setStyle({

                    weight: 3,

                    fillOpacity: 0.85

                });

            }

        },

        mouseout: function(event) {

            if (braidplainLayer) {

                braidplainLayer.resetStyle(event.target);

            }

        }

    });

}


// ========================================
// 12. GET BRAIDPLAIN LOCATIONS
// ========================================

function getFeatureCenter(feature) {

    if (feature.geometry.type === "Point") {

        const coordinates = feature.geometry.coordinates;

        return L.latLng(

            coordinates[1],

            coordinates[0]

        );

    }

    const bounds = L.geoJSON(feature).getBounds();

    return bounds.isValid()

        ? bounds.getCenter()

        : null;

}


// ========================================
// 13. REDRAW MAP
// ========================================

function redrawMap(fit = false) {

    if (!braidplainData || !watershedData) {

        return;

    }


    if (braidplainLayer) {

        map.removeLayer(braidplainLayer);

    }

    if (watershedLayer) {

        map.removeLayer(watershedLayer);

    }

    markerLayer.clearLayers();


    // Polygon features

    braidplainLayer = L.geoJSON(braidplainData, {

        filter: feature =>

            isVisible(feature) &&

            feature.geometry &&

            ["Polygon", "MultiPolygon"].includes(

                feature.geometry.type

            ),

        style: polygonStyle,

        onEachFeature: onEachFeature

    }).addTo(map);


    // Watershed boundaries

    watershedLayer = L.geoJSON(watershedData, {

        filter: isVisible,

        style: {

            color: "#d32f2f",

            weight: 2,

            dashArray: "6,4",

            fillOpacity: 0,

            interactive: false

        }

    });


    if (

        document.getElementById("showWatersheds").checked

    ) {

        watershedLayer.addTo(map);

    }


    // Create symbols for all visible sites

    const visibleFeatures = braidplainData.features

        .filter(feature =>

            feature.geometry && isVisible(feature)

        );


    const bounds = L.latLngBounds([]);


    visibleFeatures.forEach(feature => {

        const center = getFeatureCenter(feature);

        if (!center) {

            return;

        }

        const p = feature.properties;

        const marker = L.marker(center, {

            icon: createSymbol(p),

            title: siteID(p),

            alt: siteID(p)

        });

        marker.bindPopup(createPopup(p));

        markerLayer.addLayer(marker);

        bounds.extend(center);

        if (feature.geometry.type !== "Point") {

            const polygonBounds =

                L.geoJSON(feature).getBounds();

            if (polygonBounds.isValid()) {

                bounds.extend(polygonBounds);

            }

        }

    });


    if (

        document.getElementById("showMarkers").checked

    ) {

        markerLayer.addTo(map);

    } else {

        map.removeLayer(markerLayer);

    }


    if (fit && bounds.isValid()) {

        map.fitBounds(bounds, {

            padding: [30, 30],

            maxZoom: 10

        });

    }


    refreshLakeOutlines();

    renderLegend();


    document.getElementById("status").textContent =

        visibleFeatures.length +

        " braidplains shown. Select a symbol for details." +

        (

            missingNewSites > 0

            ? " " + missingNewSites +

              " new sites awaiting geographic locations."

            : ""

        );

}


// ========================================
// 14. HISTORICAL LAKE OUTLINES
// ========================================

function refreshLakeOutlines() {

    if (!lakeData || !braidplainData) {

        return;

    }

    lakeLayer.clearLayers();


    const regionalBounds = L.latLngBounds([]);


    braidplainData.features

        .filter(feature =>

            feature.geometry && isVisible(feature)

        )

        .forEach(feature => {

            const bounds = L.geoJSON(feature).getBounds();

            if (bounds.isValid()) {

                regionalBounds.extend(bounds);

            }

        });


    const features = lakeData.features.filter(feature => {

        if (!feature.geometry) {

            return false;

        }

        const yearMatches =

            currentLakeYear === "all" ||

            String(feature.properties.YearMid) ===

                currentLakeYear;


        let regionMatches = currentRegion === "all";


        if (

            !regionMatches &&

            regionalBounds.isValid()

        ) {

            const lakeBounds =

                L.geoJSON(feature).getBounds();

            regionMatches =

                lakeBounds.isValid() &&

                regionalBounds.pad(0.6).intersects(

                    lakeBounds

                );

        }

        return yearMatches && regionMatches;

    });


    lakeLayer.addData({

        type: "FeatureCollection",

        features: features

    });


    const enabled =

        document.getElementById("showOutlines").checked;


    if (enabled) {

        lakeLayer.addTo(map);

    } else {

        map.removeLayer(lakeLayer);

    }


    document.getElementById("lakeCount").textContent =

        features.length +

        " lake outlines in selected survey period" +

        (enabled ? "" : " (hidden)");

}


// ========================================
// 15. DYNAMIC MAP LEGEND
// ========================================

function renderLegend() {

    const metric = metrics[currentMetric];

    let html = `

        <h3>${metric.label}</h3>

    `;


    if (currentMetric === "NDVI_Trend_perYear") {

        html += `

            <small>NDVI units per year</small>

        `;

    }


    metric.colors.forEach((color, index) => {

        html += `

            <div class="legend-row">

                <span class="swatch"
                      style="background:${color}">

                </span>

                ${escapeHTML(metric.labels[index])}

            </div>

        `;

    });


    html += `

        <div class="legend-row">

            <span class="swatch"
                  style="background:#bfc5c7">

            </span>

            No data

        </div>

        <hr>

        <h3>Proglacial lake status</h3>

        <div class="legend-row">

            <span class="legend-circle"></span>

            Lake present

        </div>

        <div class="legend-row">

            <span class="legend-x">×</span>

            No lake

        </div>

        <div class="legend-row">

            <span class="legend-square"></span>

            Unknown lake status

        </div>

        <small>

            Symbols indicate braidplain locations,
            not actual lake locations.

        </small>

        <hr>

        <div class="legend-row">

            <span class="legend-line"></span>

            Watershed boundary

        </div>

        <div class="legend-row">

            <span class="swatch"
                  style="background:#6cc6e3;
                         border:2px solid #1589c0">

            </span>

            Historical lake outline

        </div>

    `;


    document.getElementById("legendContent").innerHTML = html;

}


// Prevent map zooming when scrolling the legend

L.DomEvent.disableClickPropagation(

    document.getElementById("legend")

);

L.DomEvent.disableScrollPropagation(

    document.getElementById("legend")

);


// ========================================
// 16. REGION BUTTONS
// ========================================

document.querySelectorAll(".region-btn")

    .forEach(button => {

        button.addEventListener("click", function() {

            currentRegion = this.dataset.region;

            document.querySelectorAll(".region-btn")

                .forEach(item => {

                    item.classList.remove("active");

                });

            this.classList.add("active");

            redrawMap(true);

        });

    });


// ========================================
// 17. METRIC AND LAYER CONTROLS
// ========================================

document.getElementById("metric")

    .addEventListener("change", event => {

        currentMetric = event.target.value;

        redrawMap(false);

    });


document.getElementById("lakeYear")

    .addEventListener("change", event => {

        currentLakeYear = event.target.value;

        refreshLakeOutlines();

    });


document.getElementById("showOutlines")

    .addEventListener("change", () => {

        refreshLakeOutlines();

    });


document.getElementById("showWatersheds")

    .addEventListener("change", () => {

        redrawMap(false);

    });


document.getElementById("showMarkers")

    .addEventListener("change", event => {

        if (event.target.checked) {

            markerLayer.addTo(map);

        } else {

            map.removeLayer(markerLayer);

        }

    });


// ========================================
// 18. LOAD GEOJSON FILES
// ========================================

async function loadGeoJSON(path) {

    const response = await fetch(path);

    if (!response.ok) {

        throw new Error(

            path + " returned " + response.status

        );

    }

    const data = await response.json();

    if (

        data.type !== "FeatureCollection" ||

        !Array.isArray(data.features)

    ) {

        throw new Error(

            path + " is not a GeoJSON FeatureCollection"

        );

    }

    return data;

}


// ========================================
// 19. ADD NEW BRAIDPLAINS
//
// New features are appended to the map.
// Original features are never modified.
// ========================================


// ========================================
// 19. ADD NEW BRAIDPLAINS
// Preserve all original research data
// ========================================

async function addNewBraidplains() {

    missingNewSites = 34;

    try {

        const newData = await loadGeoJSON(
            "assets/new_braidplains.geojson"
        );

        const existingIDs = new Set(
            braidplainData.features.map(feature =>
                siteID(feature.properties)
            )
        );

        let added = 0;

        newData.features.forEach(feature => {

            if (!feature.geometry) {
                return;
            }

            const id = siteID(feature.properties);

            if (existingIDs.has(id)) {
                return;
            }

            // Use the NDVI attributes already
            // contained in the new GeoJSON.

            braidplainData.features.push(feature);

            existingIDs.add(id);

            added++;

        });

        newSitesLoaded = added > 0;

        missingNewSites = Math.max(0, 34 - added);

        console.log(
            added + " new braidplains added."
        );

    } catch (error) {

        console.warn(
            "New braidplain data could not load:",
            error.message
        );

    }

}


// ========================================
// 20. INITIALIZE RESEARCH DATA
// ========================================

async function initializeMap() {

    try {

        const datasets = await Promise.all([

            loadGeoJSON(

                "assets/braidplains.geojson"

            ),

            loadGeoJSON(

                "assets/watersheds.geojson"

            ),

            loadGeoJSON(

                "assets/lakes_near_watersheds.geojson"

            )

        ]);


        braidplainData = datasets[0];

        watershedData = datasets[1];

        lakeData = datasets[2];


        console.log(

            "Original braidplains retained:",

            braidplainData.features.length

        );


        // Append new sites without changing originals.

        await addNewBraidplains();


        // Disable region buttons with no available sites.

        const availableRegions = new Set(

            braidplainData.features

                .filter(feature => feature.geometry)

                .map(feature =>

                    getRegion(feature.properties)

                )

        );


        document.querySelectorAll(".region-btn")

            .forEach(button => {

                const region = button.dataset.region;

                if (

                    region !== "all" &&

                    !availableRegions.has(region)

                ) {

                    button.disabled = true;

                    button.title =

                        "No geographic features available";

                }

            });


        redrawMap(true);

        map.invalidateSize();


    } catch (error) {

        console.error(error);

        document.getElementById("status").textContent =

            "Research data could not be loaded: " +

            error.message;

    }

}


// ========================================
// 21. SMARTPHONE RESPONSIVENESS
// ========================================

const controls = document.getElementById("mapControls");


controls.addEventListener(

    "shown.bs.collapse",

    () => map.invalidateSize()

);


controls.addEventListener(

    "hidden.bs.collapse",

    () => map.invalidateSize()

);


window.addEventListener("resize", () => {

    map.invalidateSize();

});


if (window.matchMedia("(max-width: 767.98px)").matches) {

    document.querySelector(

        "#legend details"

    ).removeAttribute("open");

}


// ========================================
// 22. START MAP
// ========================================

renderLegend();

initializeMap();
