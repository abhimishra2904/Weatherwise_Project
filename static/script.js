let map;
let marker;
let geofenceCircle;
let alertInterval;
let geofenceCenter = null;
const API_BASE_URL = 'http://127.0.0.1:5000'; // Your backend server URL

// 1. Initialize the map
function initializeMap(lat, lng, zoom = 13) {
    if (map) {
        map.remove(); // Remove old map if it exists
    }
    map = L.map('mapid').setView([lat, lng], zoom);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors'
    }).addTo(map);
    if (marker) {
        marker.remove();
    }
    marker = L.marker([lat, lng]).addTo(map);
}

// 2. Event listener for the search button
document.getElementById('search-button').addEventListener('click', async () => {
    const destination = document.getElementById('destination-input').value;
    if (!destination) {
        alert('Please enter a destination.');
        return;
    }

    document.getElementById('forecast-output').innerHTML = "Fetching forecast...";
    
    try {
        const response = await fetch(`${API_BASE_URL}/forecast?location=${destination}`);
        const data = await response.json();
        
        if (data.error) {
            document.getElementById('forecast-output').innerHTML = `<span style="color:red;">Error: ${data.error}</span>`;
            alert(`Error: ${data.error}`);
            return;
        }

        // Update the UI with the forecast
        document.getElementById('forecast-output').innerHTML = `
            <h3>Forecast for ${data.name}</h3>
            <p>Condition: ${data.condition}</p>
            <p>Temperature: ${data.temperature}°C</p>
            <p>Potential Risk: <span style="color:${data.risk_color};font-weight:bold;">${data.risk_level}</span></p>
            <p>Explanation: ${data.risk_explanation}</p>
        `;
        
        // Update the map
        const destLat = data.lat;
        const destLng = data.lng;
        initializeMap(destLat, destLng);
        
        // Draw the geofence circle
        geofenceCenter = [data.geofence_lat, data.geofence_lng];
        if (geofenceCircle) geofenceCircle.remove();
        geofenceCircle = L.circle(geofenceCenter, {
            color: 'red',
            fillColor: '#f03',
            fillOpacity: 0.5,
            radius: data.geofence_radius * 1000 // Radius in meters
        }).addTo(map);
        map.fitBounds(geofenceCircle.getBounds());

        // Start checking for real-time alerts
        startAlertWatcher();
        
    } catch (error) {
        console.error('Error fetching data:', error);
        document.getElementById('forecast-output').innerHTML = `<span style="color:red;">Could not get forecast. Please check if the server is running and your API key is correct.</span>`;
    }
});

// 3. Geolocation and Real-time Alerting
function startAlertWatcher() {
    // Clear any existing alert loop
    if (alertInterval) clearInterval(alertInterval);

    alertInterval = setInterval(() => {
        if (!geofenceCenter) return; // Don't run if no destination is set
        
        if (!navigator.geolocation) {
            document.getElementById('alert-output').innerHTML = "Geolocation not supported by your browser.";
            return;
        }

        navigator.geolocation.getCurrentPosition(async (position) => {
            const userLat = position.coords.latitude;
            const userLng = position.coords.longitude;

            // Send current location to backend to check against geofence
            const response = await fetch(`${API_BASE_URL}/check-alert?userLat=${userLat}&userLng=${userLng}&geofenceLat=${geofenceCenter[0]}&geofenceLng=${geofenceCenter[1]}&geofenceRadius=${geofenceCircle.getRadius()}`);
            const data = await response.json();
            
            if (data.is_inside_geofence) {
                document.getElementById('alert-dashboard').innerHTML = `
                    <div class="alert-warning">
                        <h2>⚠️ WARNING: Entering High-Risk Zone!</h2>
                        <p>Immediate landslide risk due to heavy rain. Please proceed with caution.</p>
                    </div>
                `;
            } else {
                document.getElementById('alert-dashboard').innerHTML = `
                    <h2>Real-Time Alerts</h2>
                    <p id="alert-output">No alerts currently. You are safe.</p>
                `;
            }
        }, (error) => {
            console.error('Geolocation Error:', error);
            // This is a common error if you deny permission.
            document.getElementById('alert-output').innerHTML = `Error getting location: ${error.message}. Please allow location access.`;
        });
    }, 5000); // Check every 5 seconds
}

// Initial map setup (e.g., center of India)
initializeMap(23.2599, 77.4126, 5); // Bhopal, with a broader zoom level