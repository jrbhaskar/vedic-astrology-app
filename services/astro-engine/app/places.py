"""Curated global & Indian city directory backed by live worldwide Open-Meteo geocoding
and historical IANA timezone resolution."""

from __future__ import annotations

import json
import logging
import unicodedata
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from functools import lru_cache
from zoneinfo import ZoneInfo

logger = logging.getLogger(__name__)

# Curated high-population Indian & international cities for reliable offline geocoding.
# Production Phase 2 loads full GeoNames cities15000 into PostgreSQL `geo_places`.
CITIES = [
    # India - Metros & Major Cities
    {"id": 1275339, "name": "Mumbai", "admin1": "Maharashtra", "country": "India", "country_code": "IN", "lat": 19.0760, "lon": 72.8777, "tz": "Asia/Kolkata"},
    {"id": 1261481, "name": "New Delhi", "admin1": "Delhi", "country": "India", "country_code": "IN", "lat": 28.6139, "lon": 77.2090, "tz": "Asia/Kolkata"},
    {"id": 1273294, "name": "Delhi", "admin1": "Delhi", "country": "India", "country_code": "IN", "lat": 28.6519, "lon": 77.2315, "tz": "Asia/Kolkata"},
    {"id": 1277333, "name": "Bengaluru", "admin1": "Karnataka", "country": "India", "country_code": "IN", "lat": 12.9716, "lon": 77.5946, "tz": "Asia/Kolkata"},
    {"id": 1269843, "name": "Hyderabad", "admin1": "Telangana", "country": "India", "country_code": "IN", "lat": 17.3850, "lon": 78.4867, "tz": "Asia/Kolkata"},
    {"id": 1264527, "name": "Chennai", "admin1": "Tamil Nadu", "country": "India", "country_code": "IN", "lat": 13.0827, "lon": 80.2707, "tz": "Asia/Kolkata"},
    {"id": 1275004, "name": "Kolkata", "admin1": "West Bengal", "country": "India", "country_code": "IN", "lat": 22.5726, "lon": 88.3639, "tz": "Asia/Kolkata"},
    {"id": 1259229, "name": "Pune", "admin1": "Maharashtra", "country": "India", "country_code": "IN", "lat": 18.5204, "lon": 73.8567, "tz": "Asia/Kolkata"},
    {"id": 1279233, "name": "Ahmedabad", "admin1": "Gujarat", "country": "India", "country_code": "IN", "lat": 23.0225, "lon": 72.5714, "tz": "Asia/Kolkata"},
    {"id": 1269515, "name": "Jaipur", "admin1": "Rajasthan", "country": "India", "country_code": "IN", "lat": 26.9124, "lon": 75.7873, "tz": "Asia/Kolkata"},
    {"id": 1264733, "name": "Lucknow", "admin1": "Uttar Pradesh", "country": "India", "country_code": "IN", "lat": 26.8467, "lon": 80.9462, "tz": "Asia/Kolkata"},
    {"id": 1253405, "name": "Varanasi", "admin1": "Uttar Pradesh", "country": "India", "country_code": "IN", "lat": 25.3176, "lon": 82.9739, "tz": "Asia/Kolkata"},
    {"id": 1255364, "name": "Surat", "admin1": "Gujarat", "country": "India", "country_code": "IN", "lat": 21.1702, "lon": 72.8311, "tz": "Asia/Kolkata"},
    {"id": 1267995, "name": "Kanpur", "admin1": "Uttar Pradesh", "country": "India", "country_code": "IN", "lat": 26.4499, "lon": 80.3319, "tz": "Asia/Kolkata"},
    {"id": 1262180, "name": "Nagpur", "admin1": "Maharashtra", "country": "India", "country_code": "IN", "lat": 21.1458, "lon": 79.0882, "tz": "Asia/Kolkata"},
    {"id": 1269743, "name": "Indore", "admin1": "Madhya Pradesh", "country": "India", "country_code": "IN", "lat": 22.7196, "lon": 75.8577, "tz": "Asia/Kolkata"},
    {"id": 1275841, "name": "Bhopal", "admin1": "Madhya Pradesh", "country": "India", "country_code": "IN", "lat": 23.2599, "lon": 77.4126, "tz": "Asia/Kolkata"},
    {"id": 1260086, "name": "Patna", "admin1": "Bihar", "country": "India", "country_code": "IN", "lat": 25.5941, "lon": 85.1376, "tz": "Asia/Kolkata"},
    {"id": 1253573, "name": "Vadodara", "admin1": "Gujarat", "country": "India", "country_code": "IN", "lat": 22.3072, "lon": 73.1812, "tz": "Asia/Kolkata"},
    {"id": 1264728, "name": "Ludhiana", "admin1": "Punjab", "country": "India", "country_code": "IN", "lat": 30.9010, "lon": 75.8573, "tz": "Asia/Kolkata"},
    {"id": 1279259, "name": "Agra", "admin1": "Uttar Pradesh", "country": "India", "country_code": "IN", "lat": 27.1767, "lon": 78.0081, "tz": "Asia/Kolkata"},
    {"id": 1261731, "name": "Nashik", "admin1": "Maharashtra", "country": "India", "country_code": "IN", "lat": 19.9975, "lon": 73.7898, "tz": "Asia/Kolkata"},
    {"id": 1274746, "name": "Chandigarh", "admin1": "Chandigarh", "country": "India", "country_code": "IN", "lat": 30.7333, "lon": 76.7794, "tz": "Asia/Kolkata"},
    {"id": 1273874, "name": "Coimbatore", "admin1": "Tamil Nadu", "country": "India", "country_code": "IN", "lat": 11.0168, "lon": 76.9558, "tz": "Asia/Kolkata"},
    {"id": 1273865, "name": "Kochi", "admin1": "Kerala", "country": "India", "country_code": "IN", "lat": 9.9312, "lon": 76.2673, "tz": "Asia/Kolkata"},
    {"id": 1254163, "name": "Thiruvananthapuram", "admin1": "Kerala", "country": "India", "country_code": "IN", "lat": 8.5241, "lon": 76.9366, "tz": "Asia/Kolkata"},
    {"id": 1271476, "name": "Guwahati", "admin1": "Assam", "country": "India", "country_code": "IN", "lat": 26.1445, "lon": 91.7362, "tz": "Asia/Kolkata"},
    {"id": 1275817, "name": "Bhubaneswar", "admin1": "Odisha", "country": "India", "country_code": "IN", "lat": 20.2961, "lon": 85.8245, "tz": "Asia/Kolkata"},
    {"id": 1258847, "name": "Ranchi", "admin1": "Jharkhand", "country": "India", "country_code": "IN", "lat": 23.3441, "lon": 85.3096, "tz": "Asia/Kolkata"},
    {"id": 1278710, "name": "Amritsar", "admin1": "Punjab", "country": "India", "country_code": "IN", "lat": 31.6340, "lon": 74.8723, "tz": "Asia/Kolkata"},
    {"id": 1269321, "name": "Jalandhar", "admin1": "Punjab", "country": "India", "country_code": "IN", "lat": 31.3260, "lon": 75.5762, "tz": "Asia/Kolkata"},
    {"id": 1268865, "name": "Jodhpur", "admin1": "Rajasthan", "country": "India", "country_code": "IN", "lat": 26.2389, "lon": 73.0243, "tz": "Asia/Kolkata"},
    {"id": 1253986, "name": "Udaipur", "admin1": "Rajasthan", "country": "India", "country_code": "IN", "lat": 24.5854, "lon": 73.7125, "tz": "Asia/Kolkata"},
    {"id": 1268561, "name": "Jabalpur", "admin1": "Madhya Pradesh", "country": "India", "country_code": "IN", "lat": 23.1815, "lon": 79.9864, "tz": "Asia/Kolkata"},
    {"id": 1258849, "name": "Raipur", "admin1": "Chhattisgarh", "country": "India", "country_code": "IN", "lat": 21.2514, "lon": 81.6296, "tz": "Asia/Kolkata"},
    {"id": 1253102, "name": "Visakhapatnam", "admin1": "Andhra Pradesh", "country": "India", "country_code": "IN", "lat": 17.6868, "lon": 83.2185, "tz": "Asia/Kolkata"},
    {"id": 1253184, "name": "Vijayawada", "admin1": "Andhra Pradesh", "country": "India", "country_code": "IN", "lat": 16.5062, "lon": 80.6480, "tz": "Asia/Kolkata"},
    {"id": 1264521, "name": "Madurai", "admin1": "Tamil Nadu", "country": "India", "country_code": "IN", "lat": 9.9252, "lon": 78.1198, "tz": "Asia/Kolkata"},
    {"id": 1262321, "name": "Mysuru", "admin1": "Karnataka", "country": "India", "country_code": "IN", "lat": 12.2958, "lon": 76.6394, "tz": "Asia/Kolkata"},
    {"id": 1263780, "name": "Mangaluru", "admin1": "Karnataka", "country": "India", "country_code": "IN", "lat": 12.9141, "lon": 74.8560, "tz": "Asia/Kolkata"},
    {"id": 1278969, "name": "Prayagraj", "admin1": "Uttar Pradesh", "country": "India", "country_code": "IN", "lat": 25.4358, "lon": 81.8463, "tz": "Asia/Kolkata"},
    {"id": 1253993, "name": "Ujjain", "admin1": "Madhya Pradesh", "country": "India", "country_code": "IN", "lat": 23.1765, "lon": 75.7885, "tz": "Asia/Kolkata"},
    {"id": 1270351, "name": "Haridwar", "admin1": "Uttarakhand", "country": "India", "country_code": "IN", "lat": 29.9457, "lon": 78.1642, "tz": "Asia/Kolkata"},
    {"id": 1273313, "name": "Dehradun", "admin1": "Uttarakhand", "country": "India", "country_code": "IN", "lat": 30.3165, "lon": 78.0322, "tz": "Asia/Kolkata"},
    {"id": 1256237, "name": "Shimla", "admin1": "Himachal Pradesh", "country": "India", "country_code": "IN", "lat": 31.1048, "lon": 77.1734, "tz": "Asia/Kolkata"},
    {"id": 1269320, "name": "Jammu", "admin1": "Jammu & Kashmir", "country": "India", "country_code": "IN", "lat": 32.7266, "lon": 74.8570, "tz": "Asia/Kolkata"},
    {"id": 9001001, "name": "Rajouri", "admin1": "Jammu & Kashmir", "country": "India", "country_code": "IN", "lat": 33.3778, "lon": 74.3152, "tz": "Asia/Kolkata"},
    {"id": 9001002, "name": "Poonch", "admin1": "Jammu & Kashmir", "country": "India", "country_code": "IN", "lat": 33.7703, "lon": 74.0925, "tz": "Asia/Kolkata"},
    {"id": 9001003, "name": "Katra", "admin1": "Jammu & Kashmir", "country": "India", "country_code": "IN", "lat": 32.9915, "lon": 74.9318, "tz": "Asia/Kolkata"},
    {"id": 9001004, "name": "Nowshera", "admin2": "Rajouri", "admin1": "Jammu & Kashmir", "country": "India", "country_code": "IN", "lat": 33.1536, "lon": 74.2286, "tz": "Asia/Kolkata"},
    {"id": 9001005, "name": "Sunderbani", "admin2": "Rajouri", "admin1": "Jammu & Kashmir", "country": "India", "country_code": "IN", "lat": 33.0484, "lon": 74.4885, "tz": "Asia/Kolkata"},
    {"id": 9001006, "name": "Kalakote", "admin2": "Rajouri", "admin1": "Jammu & Kashmir", "country": "India", "country_code": "IN", "lat": 33.2156, "lon": 74.4182, "tz": "Asia/Kolkata"},
    {"id": 9001007, "name": "Thanamandi", "admin2": "Rajouri", "admin1": "Jammu & Kashmir", "country": "India", "country_code": "IN", "lat": 33.5425, "lon": 74.3770, "tz": "Asia/Kolkata"},
    {"id": 9001008, "name": "Budhal", "admin2": "Rajouri", "admin1": "Jammu & Kashmir", "country": "India", "country_code": "IN", "lat": 33.3680, "lon": 74.6330, "tz": "Asia/Kolkata"},
    {"id": 9001009, "name": "Kotranka", "admin2": "Rajouri", "admin1": "Jammu & Kashmir", "country": "India", "country_code": "IN", "lat": 33.3420, "lon": 74.6400, "tz": "Asia/Kolkata"},
    {"id": 9001010, "name": "Darhal", "admin2": "Rajouri", "admin1": "Jammu & Kashmir", "country": "India", "country_code": "IN", "lat": 33.4730, "lon": 74.4260, "tz": "Asia/Kolkata"},
    {"id": 9001011, "name": "Manjakote", "admin2": "Rajouri", "admin1": "Jammu & Kashmir", "country": "India", "country_code": "IN", "lat": 33.3620, "lon": 74.2290, "tz": "Asia/Kolkata"},
    {"id": 9001012, "name": "Udhampur", "admin1": "Jammu & Kashmir", "country": "India", "country_code": "IN", "lat": 32.9243, "lon": 75.1357, "tz": "Asia/Kolkata"},
    {"id": 9001013, "name": "Kathua", "admin1": "Jammu & Kashmir", "country": "India", "country_code": "IN", "lat": 32.3865, "lon": 75.5180, "tz": "Asia/Kolkata"},
    {"id": 9001014, "name": "Samba", "admin1": "Jammu & Kashmir", "country": "India", "country_code": "IN", "lat": 32.5535, "lon": 75.1180, "tz": "Asia/Kolkata"},
    {"id": 9001015, "name": "Reasi", "admin1": "Jammu & Kashmir", "country": "India", "country_code": "IN", "lat": 33.0811, "lon": 74.8350, "tz": "Asia/Kolkata"},
    {"id": 9001016, "name": "Doda", "admin1": "Jammu & Kashmir", "country": "India", "country_code": "IN", "lat": 33.1450, "lon": 75.5480, "tz": "Asia/Kolkata"},
    {"id": 9001017, "name": "Kishtwar", "admin1": "Jammu & Kashmir", "country": "India", "country_code": "IN", "lat": 33.3116, "lon": 75.7662, "tz": "Asia/Kolkata"},
    {"id": 9001018, "name": "Ramban", "admin1": "Jammu & Kashmir", "country": "India", "country_code": "IN", "lat": 33.2446, "lon": 75.2429, "tz": "Asia/Kolkata"},
    {"id": 9001019, "name": "Anantnag", "admin1": "Jammu & Kashmir", "country": "India", "country_code": "IN", "lat": 33.7307, "lon": 75.1542, "tz": "Asia/Kolkata"},
    {"id": 9001020, "name": "Baramulla", "admin1": "Jammu & Kashmir", "country": "India", "country_code": "IN", "lat": 34.2090, "lon": 74.3429, "tz": "Asia/Kolkata"},
    {"id": 9001021, "name": "Leh", "admin1": "Ladakh", "country": "India", "country_code": "IN", "lat": 34.1526, "lon": 77.5771, "tz": "Asia/Kolkata"},
    {"id": 1255634, "name": "Srinagar", "admin1": "Jammu & Kashmir", "country": "India", "country_code": "IN", "lat": 34.0837, "lon": 74.7973, "tz": "Asia/Kolkata"},
    {"id": 1270260, "name": "Gurugram", "admin1": "Haryana", "country": "India", "country_code": "IN", "lat": 28.4595, "lon": 77.0266, "tz": "Asia/Kolkata"},
    {"id": 7279746, "name": "Noida", "admin1": "Uttar Pradesh", "country": "India", "country_code": "IN", "lat": 28.5355, "lon": 77.3910, "tz": "Asia/Kolkata"},
    {"id": 1271951, "name": "Faridabad", "admin1": "Haryana", "country": "India", "country_code": "IN", "lat": 28.4089, "lon": 77.3178, "tz": "Asia/Kolkata"},
    {"id": 1258526, "name": "Rajkot", "admin1": "Gujarat", "country": "India", "country_code": "IN", "lat": 22.3039, "lon": 70.8022, "tz": "Asia/Kolkata"},
    {"id": 1271439, "name": "Gwalior", "admin1": "Madhya Pradesh", "country": "India", "country_code": "IN", "lat": 26.2183, "lon": 78.1828, "tz": "Asia/Kolkata"},
    {"id": 1266114, "name": "Kota", "admin1": "Rajasthan", "country": "India", "country_code": "IN", "lat": 25.2138, "lon": 75.8648, "tz": "Asia/Kolkata"},
    {"id": 1270642, "name": "Gorakhpur", "admin1": "Uttar Pradesh", "country": "India", "country_code": "IN", "lat": 26.7606, "lon": 83.3732, "tz": "Asia/Kolkata"},
    {"id": 1263214, "name": "Meerut", "admin1": "Uttar Pradesh", "country": "India", "country_code": "IN", "lat": 28.9845, "lon": 77.7064, "tz": "Asia/Kolkata"},
    {"id": 1269920, "name": "Hubballi", "admin1": "Karnataka", "country": "India", "country_code": "IN", "lat": 15.3647, "lon": 75.1240, "tz": "Asia/Kolkata"},
    {"id": 1272013, "name": "Dhanbad", "admin1": "Jharkhand", "country": "India", "country_code": "IN", "lat": 23.7957, "lon": 86.4304, "tz": "Asia/Kolkata"},
    {"id": 1269300, "name": "Jamshedpur", "admin1": "Jharkhand", "country": "India", "country_code": "IN", "lat": 22.8046, "lon": 86.2029, "tz": "Asia/Kolkata"},
    {"id": 1269984, "name": "Ayodhya", "admin1": "Uttar Pradesh", "country": "India", "country_code": "IN", "lat": 26.7922, "lon": 82.1998, "tz": "Asia/Kolkata"},
    {"id": 1260087, "name": "Puri", "admin1": "Odisha", "country": "India", "country_code": "IN", "lat": 19.8135, "lon": 85.8312, "tz": "Asia/Kolkata"},
    {"id": 1264151, "name": "Tirupati", "admin1": "Andhra Pradesh", "country": "India", "country_code": "IN", "lat": 13.6288, "lon": 79.4192, "tz": "Asia/Kolkata"},
    {"id": 1260107, "name": "Panaji", "admin1": "Goa", "country": "India", "country_code": "IN", "lat": 15.4909, "lon": 73.8278, "tz": "Asia/Kolkata"},
    {"id": 1271665, "name": "Gangtok", "admin1": "Sikkim", "country": "India", "country_code": "IN", "lat": 27.3389, "lon": 88.6065, "tz": "Asia/Kolkata"},
    # South Asia & International Hubs
    {"id": 1283240, "name": "Kathmandu", "admin1": "Bagmati", "country": "Nepal", "country_code": "NP", "lat": 27.7172, "lon": 85.3240, "tz": "Asia/Kathmandu"},
    {"id": 1248991, "name": "Colombo", "admin1": "Western", "country": "Sri Lanka", "country_code": "LK", "lat": 6.9271, "lon": 79.8612, "tz": "Asia/Colombo"},
    {"id": 1185241, "name": "Dhaka", "admin1": "Dhaka", "country": "Bangladesh", "country_code": "BD", "lat": 23.8103, "lon": 90.4125, "tz": "Asia/Dhaka"},
    {"id": 1172451, "name": "Lahore", "admin1": "Punjab", "country": "Pakistan", "country_code": "PK", "lat": 31.5204, "lon": 74.3587, "tz": "Asia/Karachi"},
    {"id": 1174872, "name": "Karachi", "admin1": "Sindh", "country": "Pakistan", "country_code": "PK", "lat": 24.8607, "lon": 67.0011, "tz": "Asia/Karachi"},
    {"id": 292223, "name": "Dubai", "admin1": "Dubai", "country": "United Arab Emirates", "country_code": "AE", "lat": 25.2048, "lon": 55.2708, "tz": "Asia/Dubai"},
    {"id": 292968, "name": "Abu Dhabi", "admin1": "Abu Dhabi", "country": "United Arab Emirates", "country_code": "AE", "lat": 24.4539, "lon": 54.3773, "tz": "Asia/Dubai"},
    {"id": 1880252, "name": "Singapore", "admin1": "Central", "country": "Singapore", "country_code": "SG", "lat": 1.3521, "lon": 103.8198, "tz": "Asia/Singapore"},
    {"id": 1735161, "name": "Kuala Lumpur", "admin1": "Federal Territory", "country": "Malaysia", "country_code": "MY", "lat": 3.1390, "lon": 101.6869, "tz": "Asia/Kuala_Lumpur"},
    {"id": 1609350, "name": "Bangkok", "admin1": "Bangkok", "country": "Thailand", "country_code": "TH", "lat": 13.7563, "lon": 100.5018, "tz": "Asia/Bangkok"},
    {"id": 1850147, "name": "Tokyo", "admin1": "Tokyo", "country": "Japan", "country_code": "JP", "lat": 35.6762, "lon": 139.6503, "tz": "Asia/Tokyo"},
    {"id": 1819729, "name": "Hong Kong", "admin1": "Hong Kong", "country": "Hong Kong", "country_code": "HK", "lat": 22.3193, "lon": 114.1694, "tz": "Asia/Hong_Kong"},
    {"id": 2643743, "name": "London", "admin1": "England", "country": "United Kingdom", "country_code": "GB", "lat": 51.5074, "lon": -0.1278, "tz": "Europe/London"},
    {"id": 2655603, "name": "Birmingham", "admin1": "England", "country": "United Kingdom", "country_code": "GB", "lat": 52.4862, "lon": -1.8904, "tz": "Europe/London"},
    {"id": 2988507, "name": "Paris", "admin1": "Île-de-France", "country": "France", "country_code": "FR", "lat": 48.8566, "lon": 2.3522, "tz": "Europe/Paris"},
    {"id": 2950159, "name": "Berlin", "admin1": "Berlin", "country": "Germany", "country_code": "DE", "lat": 52.5200, "lon": 13.4050, "tz": "Europe/Berlin"},
    {"id": 2925533, "name": "Frankfurt", "admin1": "Hesse", "country": "Germany", "country_code": "DE", "lat": 50.1109, "lon": 8.6821, "tz": "Europe/Berlin"},
    {"id": 2759794, "name": "Amsterdam", "admin1": "North Holland", "country": "Netherlands", "country_code": "NL", "lat": 52.3676, "lon": 4.9041, "tz": "Europe/Amsterdam"},
    {"id": 2657896, "name": "Zurich", "admin1": "Zurich", "country": "Switzerland", "country_code": "CH", "lat": 47.3769, "lon": 8.5417, "tz": "Europe/Zurich"},
    {"id": 5128581, "name": "New York", "admin1": "New York", "country": "United States", "country_code": "US", "lat": 40.7128, "lon": -74.0060, "tz": "America/New_York"},
    {"id": 5391959, "name": "San Francisco", "admin1": "California", "country": "United States", "country_code": "US", "lat": 37.7749, "lon": -122.4194, "tz": "America/Los_Angeles"},
    {"id": 5368361, "name": "Los Angeles", "admin1": "California", "country": "United States", "country_code": "US", "lat": 34.0522, "lon": -118.2437, "tz": "America/Los_Angeles"},
    {"id": 4887398, "name": "Chicago", "admin1": "Illinois", "country": "United States", "country_code": "US", "lat": 41.8781, "lon": -87.6298, "tz": "America/Chicago"},
    {"id": 4699066, "name": "Houston", "admin1": "Texas", "country": "United States", "country_code": "US", "lat": 29.7604, "lon": -95.3698, "tz": "America/Chicago"},
    {"id": 4684888, "name": "Dallas", "admin1": "Texas", "country": "United States", "country_code": "US", "lat": 32.7767, "lon": -96.7970, "tz": "America/Chicago"},
    {"id": 5809844, "name": "Seattle", "admin1": "Washington", "country": "United States", "country_code": "US", "lat": 47.6062, "lon": -122.3321, "tz": "America/Los_Angeles"},
    {"id": 4930956, "name": "Boston", "admin1": "Massachusetts", "country": "United States", "country_code": "US", "lat": 42.3601, "lon": -71.0589, "tz": "America/New_York"},
    {"id": 4180439, "name": "Atlanta", "admin1": "Georgia", "country": "United States", "country_code": "US", "lat": 33.7490, "lon": -84.3880, "tz": "America/New_York"},
    {"id": 4140963, "name": "Washington, D.C.", "admin1": "District of Columbia", "country": "United States", "country_code": "US", "lat": 38.9072, "lon": -77.0369, "tz": "America/New_York"},
    {"id": 6167865, "name": "Toronto", "admin1": "Ontario", "country": "Canada", "country_code": "CA", "lat": 43.6532, "lon": -79.3832, "tz": "America/Toronto"},
    {"id": 6173331, "name": "Vancouver", "admin1": "British Columbia", "country": "Canada", "country_code": "CA", "lat": 49.2827, "lon": -123.1207, "tz": "America/Vancouver"},
    {"id": 2147714, "name": "Sydney", "admin1": "New South Wales", "country": "Australia", "country_code": "AU", "lat": -33.8688, "lon": 151.2093, "tz": "Australia/Sydney"},
    {"id": 2158177, "name": "Melbourne", "admin1": "Victoria", "country": "Australia", "country_code": "AU", "lat": -37.8136, "lon": 144.9631, "tz": "Australia/Melbourne"},
    {"id": 2193733, "name": "Auckland", "admin1": "Auckland", "country": "New Zealand", "country_code": "NZ", "lat": -36.8509, "lon": 174.7645, "tz": "Pacific/Auckland"},
    {"id": 993800, "name": "Johannesburg", "admin1": "Gauteng", "country": "South Africa", "country_code": "ZA", "lat": -26.2041, "lon": 28.0473, "tz": "Africa/Johannesburg"},
    {"id": 184745, "name": "Nairobi", "admin1": "Nairobi", "country": "Kenya", "country_code": "KE", "lat": -1.2921, "lon": 36.8219, "tz": "Africa/Nairobi"},
    {"id": 934154, "name": "Port Louis", "admin1": "Port Louis", "country": "Mauritius", "country_code": "MU", "lat": -20.1609, "lon": 57.5012, "tz": "Indian/Mauritius"},
    {"id": 3448439, "name": "São Paulo", "admin1": "São Paulo", "country": "Brazil", "country_code": "BR", "lat": -23.5505, "lon": -46.6333, "tz": "America/Sao_Paulo"},
    {"id": 108410, "name": "Riyadh", "admin1": "Riyadh", "country": "Saudi Arabia", "country_code": "SA", "lat": 24.7136, "lon": 46.6753, "tz": "Asia/Riyadh"},
    {"id": 290030, "name": "Doha", "admin1": "Doha", "country": "Qatar", "country_code": "QA", "lat": 25.2854, "lon": 51.5310, "tz": "Asia/Qatar"},
    {"id": 287286, "name": "Muscat", "admin1": "Muscat", "country": "Oman", "country_code": "OM", "lat": 23.5880, "lon": 58.3829, "tz": "Asia/Muscat"},
    {"id": 285787, "name": "Kuwait City", "admin1": "Al Asimah", "country": "Kuwait", "country_code": "KW", "lat": 29.3759, "lon": 47.9774, "tz": "Asia/Kuwait"},
    {"id": 290340, "name": "Manama", "admin1": "Capital", "country": "Bahrain", "country_code": "BH", "lat": 26.2285, "lon": 50.5860, "tz": "Asia/Bahrain"},
    {"id": 1277334, "name": "Bengaluru Rural", "admin1": "Karnataka", "country": "India", "country_code": "IN", "lat": 13.2846, "lon": 77.6078, "tz": "Asia/Kolkata"},
    {"id": 1252948, "name": "Warangal", "admin1": "Telangana", "country": "India", "country_code": "IN", "lat": 17.9689, "lon": 79.5941, "tz": "Asia/Kolkata"},
    {"id": 1254361, "name": "Thrissur", "admin1": "Kerala", "country": "India", "country_code": "IN", "lat": 10.5276, "lon": 76.2144, "tz": "Asia/Kolkata"},
    {"id": 1265911, "name": "Kozhikode", "admin1": "Kerala", "country": "India", "country_code": "IN", "lat": 11.2588, "lon": 75.7804, "tz": "Asia/Kolkata"},
    {"id": 1271157, "name": "Gaya", "admin1": "Bihar", "country": "India", "country_code": "IN", "lat": 24.7914, "lon": 85.0002, "tz": "Asia/Kolkata"},
    {"id": 1279087, "name": "Aligarh", "admin1": "Uttar Pradesh", "country": "India", "country_code": "IN", "lat": 27.8974, "lon": 78.0880, "tz": "Asia/Kolkata"},
    {"id": 1263364, "name": "Mathura", "admin1": "Uttar Pradesh", "country": "India", "country_code": "IN", "lat": 27.4924, "lon": 77.6737, "tz": "Asia/Kolkata"},
    {"id": 1254388, "name": "Thane", "admin1": "Maharashtra", "country": "India", "country_code": "IN", "lat": 19.2183, "lon": 72.9781, "tz": "Asia/Kolkata"},
    {"id": 1278149, "name": "Aurangabad", "admin1": "Maharashtra", "country": "India", "country_code": "IN", "lat": 19.8762, "lon": 75.3433, "tz": "Asia/Kolkata"},
    {"id": 1265873, "name": "Kolhapur", "admin1": "Maharashtra", "country": "India", "country_code": "IN", "lat": 16.7050, "lon": 74.2433, "tz": "Asia/Kolkata"},
    {"id": 1263968, "name": "Mangalore", "admin1": "Karnataka", "country": "India", "country_code": "IN", "lat": 12.9141, "lon": 74.8560, "tz": "Asia/Kolkata"},
    {"id": 1279209, "name": "Ajmer", "admin1": "Rajasthan", "country": "India", "country_code": "IN", "lat": 26.4499, "lon": 74.6399, "tz": "Asia/Kolkata"},
    {"id": 1275812, "name": "Bikaner", "admin1": "Rajasthan", "country": "India", "country_code": "IN", "lat": 28.0229, "lon": 73.3119, "tz": "Asia/Kolkata"},
    {"id": 1275645, "name": "Bilaspur", "admin1": "Chhattisgarh", "country": "India", "country_code": "IN", "lat": 22.0797, "lon": 82.1409, "tz": "Asia/Kolkata"},
    {"id": 1255373, "name": "Siliguri", "admin1": "West Bengal", "country": "India", "country_code": "IN", "lat": 26.7271, "lon": 88.3953, "tz": "Asia/Kolkata"},
    {"id": 1254661, "name": "Tiruchirappalli", "admin1": "Tamil Nadu", "country": "India", "country_code": "IN", "lat": 10.7905, "lon": 78.7047, "tz": "Asia/Kolkata"},
    {"id": 1257629, "name": "Salem", "admin1": "Tamil Nadu", "country": "India", "country_code": "IN", "lat": 11.6643, "lon": 78.1460, "tz": "Asia/Kolkata"},
    {"id": 1271477, "name": "Guntur", "admin1": "Andhra Pradesh", "country": "India", "country_code": "IN", "lat": 16.3067, "lon": 80.4365, "tz": "Asia/Kolkata"},
    {"id": 1255830, "name": "Solapur", "admin1": "Maharashtra", "country": "India", "country_code": "IN", "lat": 17.6599, "lon": 75.9064, "tz": "Asia/Kolkata"},
    {"id": 1273043, "name": "Cuttack", "admin1": "Odisha", "country": "India", "country_code": "IN", "lat": 20.4625, "lon": 85.8830, "tz": "Asia/Kolkata"},
    {"id": 1275126, "name": "Rishikesh", "admin1": "Uttarakhand", "country": "India", "country_code": "IN", "lat": 30.0869, "lon": 78.2676, "tz": "Asia/Kolkata"},
]


def _ascii_lower(text: str) -> str:
    norm = unicodedata.normalize("NFKD", text or "")
    return "".join(ch for ch in norm if not unicodedata.combining(ch)).strip().lower()


@lru_cache(maxsize=512)
def _fetch_open_meteo_places(query_clean: str, count: int = 30) -> tuple[dict, ...]:
    """Fetch worldwide matching settlements from Open-Meteo Geocoding API (no key required)."""
    if len(query_clean) < 2:
        return ()
    url = (
        "https://geocoding-api.open-meteo.com/v1/search"
        f"?name={urllib.parse.quote(query_clean)}&count={count}&language=en&format=json"
    )
    req = urllib.request.Request(url, headers={"User-Agent": "JyotishStudio/2.8"})
    try:
        with urllib.request.urlopen(req, timeout=3.5) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
    except Exception as exc:
        logger.warning("Open-Meteo geocoding failed for %r: %s", query_clean, exc)
        return ()

    out: list[dict] = []
    for item in payload.get("results") or []:
        lat = item.get("latitude")
        lon = item.get("longitude")
        tz = item.get("timezone")
        name = item.get("name")
        if lat is None or lon is None or not tz or not name:
            continue
        out.append({
            "id": int(item.get("id", 0)),
            "name": str(name),
            "admin2": str(item.get("admin2") or ""),
            "admin1": str(item.get("admin1") or ""),
            "country": str(item.get("country") or ""),
            "country_code": str(item.get("country_code") or ""),
            "lat": round(float(lat), 4),
            "lon": round(float(lon), 4),
            "tz": str(tz),
            "_pop": int(item.get("population") or 0),
        })
    return tuple(out)


def _match_tier(city: dict, q_norm: str, q_tokens: list[str]) -> int:
    name = _ascii_lower(city["name"])
    admin2 = _ascii_lower(city.get("admin2", ""))
    admin1 = _ascii_lower(city.get("admin1", ""))
    country = _ascii_lower(city.get("country", ""))
    haystack = f"{name} {admin2} {admin1} {country}"
    if name == q_norm:
        return 0
    if name.startswith(q_norm):
        return 1
    if q_norm in name:
        return 2
    if q_norm in admin2 or q_norm in admin1 or q_norm in country:
        return 3
    if q_tokens and all(tok in haystack for tok in q_tokens):
        return 3
    return 4


def search_places(query: str, limit: int = 15, use_remote: bool = True) -> list[dict]:
    """Hybrid search: instant curated local directory + live worldwide Open-Meteo geocoding."""
    raw = (query or "").strip()
    if not raw:
        return CITIES[:limit]

    # When user focuses/edits a pre-filled value like "Rajouri, Jammu & Kashmir, India",
    # query the leading settlement token against both local & remote directories.
    q_primary = raw.split(",")[0].strip()
    q_norm = _ascii_lower(q_primary)
    q_tokens = _ascii_lower(raw.replace(",", " ")).split()
    if not q_norm:
        return CITIES[:limit]

    candidates: list[tuple[tuple[int, int, int, str], dict]] = []
    seen_coords: list[tuple[str, str, float, float]] = []

    def try_add(city: dict, is_local: bool) -> None:
        c_name = _ascii_lower(city["name"])
        cc = city.get("country_code", "").upper()
        lat = float(city["lat"])
        lon = float(city["lon"])
        for s_name, s_cc, s_lat, s_lon in seen_coords:
            if s_name == c_name and s_cc == cc and abs(s_lat - lat) < 0.15 and abs(s_lon - lon) < 0.15:
                return
        tier = _match_tier(city, q_norm, q_tokens)
        if tier >= 4 and is_local:
            return
        seen_coords.append((c_name, cc, lat, lon))
        clean_city = {k: v for k, v in city.items() if not k.startswith("_")}
        in_boost = 0 if cc == "IN" else 1
        pop = int(city.get("_pop", 500_000 if is_local else 0))
        candidates.append(((tier, in_boost, -pop, c_name), clean_city))

    for city in CITIES:
        try_add(city, is_local=True)

    # Query worldwide geocoding whenever user types 2+ chars (returns towns, tehsils, villages globally)
    if use_remote and len(q_norm) >= 2:
        for city in _fetch_open_meteo_places(q_primary, count=30):
            try_add(city, is_local=False)

    candidates.sort(key=lambda item: item[0])
    return [c for _, c in candidates[:limit]]


def resolve_local_to_utc(birth_date: str, birth_time: str, iana_tz: str) -> dict:
    """
    Convert local civil date + time in an IANA timezone to exact historical UTC datetime.
    Returns UTC datetime, offset minutes, DST flag, and formatted offset string.
    """
    parts_d = [int(x) for x in birth_date.split("-")]
    parts_t = [int(x) for x in birth_time.split(":")]
    hour = parts_t[0]
    minute = parts_t[1] if len(parts_t) > 1 else 0
    second = parts_t[2] if len(parts_t) > 2 else 0

    tz = ZoneInfo(iana_tz)
    local_dt = datetime(parts_d[0], parts_d[1], parts_d[2], hour, minute, second, tzinfo=tz)
    utc_dt = local_dt.astimezone(timezone.utc)
    offset = local_dt.utcoffset()
    offset_minutes = int(offset.total_seconds() // 60) if offset is not None else 0
    sign = "+" if offset_minutes >= 0 else "-"
    abs_min = abs(offset_minutes)
    offset_str = f"UTC{sign}{abs_min // 60:02d}:{abs_min % 60:02d}"
    dst_delta = local_dt.dst()
    is_dst = bool(dst_delta and dst_delta.total_seconds() != 0)

    return {
        "local_iso": local_dt.isoformat(),
        "utc_dt": utc_dt,
        "utc_iso": utc_dt.isoformat(),
        "iana_timezone": iana_tz,
        "utc_offset_minutes": offset_minutes,
        "utc_offset_label": offset_str,
        "is_dst": is_dst,
    }
