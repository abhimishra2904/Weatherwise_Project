from flask import Flask, request, jsonify, render_template
from flask_cors import CORS
import requests
from math import radians, sin, cos, sqrt, atan2

app = Flask(__name__)
CORS(app)  # This is important to allow your web page to talk to the server

# Replace with your actual API key
OPENWEATHER_API_KEY = '4369ee43ba34d92229dd9b40c9fed528'

# --- API HELPERS ---
def get_geocoding(location_name):
    """Converts a location name to latitude and longitude."""
    # Using Nominatim from OpenStreetMap
    url = f'https://nominatim.openstreetmap.org/search?q={location_name}&format=json&limit=1'
    headers = {'User-Agent': 'WeatherWiseProject/1.0 (abhinav.kumar@example.com)'}
    response = requests.get(url, headers=headers)
    if response.status_code == 200 and response.json():
        data = response.json()[0]
        return float(data['lat']), float(data['lon'])
    return None, None

def get_weather(lat, lon):
    """Fetches weather forecast for given coordinates."""
    url = f'https://api.openweathermap.org/data/2.5/weather?lat={lat}&lon={lon}&appid={OPENWEATHER_API_KEY}&units=metric'
    response = requests.get(url)
    if response.status_code == 200:
        return response.json()
    return None

def haversine(lat1, lon1, lat2, lon2):
    """Calculate the distance between two points on Earth in km."""
    R = 6371  # Radius of Earth in kilometers
    lat1, lon1, lat2, lon2 = map(radians, [lat1, lon1, lat2, lon2])
    dlon = lon2 - lon1
    dlat = lat2 - lat1
    a = sin(dlat / 2)**2 + cos(lat1) * cos(lat2) * sin(dlon / 2)**2
    c = 2 * atan2(sqrt(a), sqrt(1 - a))
    distance = R * c
    return distance

@app.route('/')
def home():
    return render_template('index.html')

# --- FLASK ROUTES ---
@app.route('/forecast')
def get_destination_forecast():
    print(f"Received forecast request for location: {request.args.get('location')}")
    location_name = request.args.get('location')
    if not location_name:
        return jsonify({"error": "Location not provided"}), 400

    lat, lon = get_geocoding(location_name)
    if lat is None:
        return jsonify({"error": "Could not find location"}), 404

    weather_data = get_weather(lat, lon)
    if weather_data is None:
        return jsonify({"error": "Could not get weather data"}), 500

    # Your simple rule-based risk model
    risk_level = "Low"
    risk_color = "green"
    risk_explanation = "Normal weather conditions. Safe to travel."
    geofence_radius = 5 # in kilometers
    
    # Example rule: High risk for heavy rain in a hilly area (simulated)
    is_hilly_area = (lat > 28 and lon > 77) # Simple check for Northern India
    if weather_data['weather'][0]['main'] == 'Rain' and weather_data['main']['temp'] < 25 and is_hilly_area:
        risk_level = "High"
        risk_color = "red"
        risk_explanation = "Heavy rain in a hilly area can lead to landslides. Extreme caution advised."
        geofence_radius = 10 # Increase geofence size for high risk

    # Simulate a high-risk area near the destination
    # This places the geofence a little to the northeast of the destination
    geofence_lat, geofence_lng = lat + 0.05, lon + 0.05 

    response_data = {
        "name": weather_data['name'],
        "lat": lat,
        "lng": lon,
        "condition": weather_data['weather'][0]['description'],
        "temperature": weather_data['main']['temp'],
        "risk_level": risk_level,
        "risk_color": risk_color,
        "risk_explanation": risk_explanation,
        "geofence_lat": geofence_lat,
        "geofence_lng": geofence_lng,
        "geofence_radius": geofence_radius
    }
    return jsonify(response_data)

@app.route('/check-alert')
def check_alert():
    user_lat = float(request.args.get('userLat'))
    user_lng = float(request.args.get('userLng'))
    geofence_lat = float(request.args.get('geofenceLat'))
    geofence_lng = float(request.args.get('geofenceLng'))
    geofence_radius = float(request.args.get('geofenceRadius'))

    distance_km = haversine(user_lat, user_lng, geofence_lat, geofence_lng)

    is_inside = distance_km <= geofence_radius

    return jsonify({"is_inside_geofence": is_inside})

if __name__ == '__main__':
   app.run(debug=True)