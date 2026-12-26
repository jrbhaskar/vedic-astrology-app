"""Classical Vedic astrology constants, lookup tables, and BPHS rules."""

from __future__ import annotations


def ordinal(n: int) -> str:
    """Return English ordinal string (1 -> '1st', 2 -> '2nd', 3 -> '3rd', 11 -> '11th')."""
    if 10 <= (n % 100) <= 20:
        suffix = "th"
    else:
        suffix = {1: "st", 2: "nd", 3: "rd"}.get(n % 10, "th")
    return f"{n}{suffix}"


SIGNS = [
    {"index": 0, "name": "Aries", "sanskrit": "Mesha", "lord": "Mars", "element": "Fire", "modality": "Movable", "abbr": "Ar"},
    {"index": 1, "name": "Taurus", "sanskrit": "Vrishabha", "lord": "Venus", "element": "Earth", "modality": "Fixed", "abbr": "Ta"},
    {"index": 2, "name": "Gemini", "sanskrit": "Mithuna", "lord": "Mercury", "element": "Air", "modality": "Dual", "abbr": "Ge"},
    {"index": 3, "name": "Cancer", "sanskrit": "Karka", "lord": "Moon", "element": "Water", "modality": "Movable", "abbr": "Cn"},
    {"index": 4, "name": "Leo", "sanskrit": "Simha", "lord": "Sun", "element": "Fire", "modality": "Fixed", "abbr": "Le"},
    {"index": 5, "name": "Virgo", "sanskrit": "Kanya", "lord": "Mercury", "element": "Earth", "modality": "Dual", "abbr": "Vi"},
    {"index": 6, "name": "Libra", "sanskrit": "Tula", "lord": "Venus", "element": "Air", "modality": "Movable", "abbr": "Li"},
    {"index": 7, "name": "Scorpio", "sanskrit": "Vrishchika", "lord": "Mars", "element": "Water", "modality": "Fixed", "abbr": "Sc"},
    {"index": 8, "name": "Sagittarius", "sanskrit": "Dhanu", "lord": "Jupiter", "element": "Fire", "modality": "Dual", "abbr": "Sg"},
    {"index": 9, "name": "Capricorn", "sanskrit": "Makara", "lord": "Saturn", "element": "Earth", "modality": "Movable", "abbr": "Cp"},
    {"index": 10, "name": "Aquarius", "sanskrit": "Kumbha", "lord": "Saturn", "element": "Air", "modality": "Fixed", "abbr": "Aq"},
    {"index": 11, "name": "Pisces", "sanskrit": "Meena", "lord": "Jupiter", "element": "Water", "modality": "Dual", "abbr": "Pi"},
]

PLANETS = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"]
SEVEN_PLANETS = ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"]

PLANET_META = {
    "Sun": {"sanskrit": "Surya", "abbr": "Su", "color": "#d97706", "natural": "Malefic"},
    "Moon": {"sanskrit": "Chandra", "abbr": "Mo", "color": "#64748b", "natural": "Benefic"},
    "Mars": {"sanskrit": "Mangal", "abbr": "Ma", "color": "#dc2626", "natural": "Malefic"},
    "Mercury": {"sanskrit": "Budha", "abbr": "Me", "color": "#059669", "natural": "Neutral"},
    "Jupiter": {"sanskrit": "Guru", "abbr": "Ju", "color": "#b45309", "natural": "Benefic"},
    "Venus": {"sanskrit": "Shukra", "abbr": "Ve", "color": "#db2777", "natural": "Benefic"},
    "Saturn": {"sanskrit": "Shani", "abbr": "Sa", "color": "#334155", "natural": "Malefic"},
    "Rahu": {"sanskrit": "Rahu", "abbr": "Ra", "color": "#475569", "natural": "Malefic"},
    "Ketu": {"sanskrit": "Ketu", "abbr": "Ke", "color": "#7c2d12", "natural": "Malefic"},
}

# Vimshottari Dasha sequence and duration in years (sum = 120)
VIMSHOTTARI_ORDER = [
    ("Ketu", 7),
    ("Venus", 20),
    ("Sun", 6),
    ("Moon", 10),
    ("Mars", 7),
    ("Rahu", 18),
    ("Jupiter", 16),
    ("Saturn", 19),
    ("Mercury", 17),
]
VIMSHOTTARI_YEARS = dict(VIMSHOTTARI_ORDER)

# 27 Nakshatras with lords, ganas, yoni, nadi for Matchmaking & Panchnag
NAKSHATRAS = [
    {"index": 0, "name": "Ashwini", "lord": "Ketu", "deity": "Ashwini Kumaras", "gana": "Deva", "yoni": "Horse", "nadi": "Adi"},
    {"index": 1, "name": "Bharani", "lord": "Venus", "deity": "Yama", "gana": "Manushya", "yoni": "Elephant", "nadi": "Madhya"},
    {"index": 2, "name": "Krittika", "lord": "Sun", "deity": "Agni", "gana": "Rakshasa", "yoni": "Sheep", "nadi": "Antya"},
    {"index": 3, "name": "Rohini", "lord": "Moon", "deity": "Brahma", "gana": "Manushya", "yoni": "Serpent", "nadi": "Antya"},
    {"index": 4, "name": "Mrigashira", "lord": "Mars", "deity": "Soma", "gana": "Deva", "yoni": "Serpent", "nadi": "Madhya"},
    {"index": 5, "name": "Ardra", "lord": "Rahu", "deity": "Rudra", "gana": "Manushya", "yoni": "Dog", "nadi": "Adi"},
    {"index": 6, "name": "Punarvasu", "lord": "Jupiter", "deity": "Aditi", "gana": "Deva", "yoni": "Cat", "nadi": "Adi"},
    {"index": 7, "name": "Pushya", "lord": "Saturn", "deity": "Brihaspati", "gana": "Deva", "yoni": "Sheep", "nadi": "Madhya"},
    {"index": 8, "name": "Ashlesha", "lord": "Mercury", "deity": "Nagas", "gana": "Rakshasa", "yoni": "Cat", "nadi": "Antya"},
    {"index": 9, "name": "Magha", "lord": "Ketu", "deity": "Pitris", "gana": "Rakshasa", "yoni": "Rat", "nadi": "Antya"},
    {"index": 10, "name": "Purva Phalguni", "lord": "Venus", "deity": "Bhaga", "gana": "Manushya", "yoni": "Rat", "nadi": "Madhya"},
    {"index": 11, "name": "Uttara Phalguni", "lord": "Sun", "deity": "Aryaman", "gana": "Manushya", "yoni": "Cow", "nadi": "Adi"},
    {"index": 12, "name": "Hasta", "lord": "Moon", "deity": "Savitar", "gana": "Deva", "yoni": "Buffalo", "nadi": "Adi"},
    {"index": 13, "name": "Chitra", "lord": "Mars", "deity": "Vishwakarma", "gana": "Rakshasa", "yoni": "Tiger", "nadi": "Madhya"},
    {"index": 14, "name": "Swati", "lord": "Rahu", "deity": "Vayu", "gana": "Deva", "yoni": "Buffalo", "nadi": "Antya"},
    {"index": 15, "name": "Vishakha", "lord": "Jupiter", "deity": "Indra-Agni", "gana": "Rakshasa", "yoni": "Tiger", "nadi": "Antya"},
    {"index": 16, "name": "Anuradha", "lord": "Saturn", "deity": "Mitra", "gana": "Deva", "yoni": "Deer", "nadi": "Madhya"},
    {"index": 17, "name": "Jyeshtha", "lord": "Mercury", "deity": "Indra", "gana": "Rakshasa", "yoni": "Deer", "nadi": "Adi"},
    {"index": 18, "name": "Mula", "lord": "Ketu", "deity": "Nirriti", "gana": "Rakshasa", "yoni": "Dog", "nadi": "Adi"},
    {"index": 19, "name": "Purva Ashadha", "lord": "Venus", "deity": "Apas", "gana": "Manushya", "yoni": "Monkey", "nadi": "Madhya"},
    {"index": 20, "name": "Uttara Ashadha", "lord": "Sun", "deity": "Vishvedevas", "gana": "Manushya", "yoni": "Mongoose", "nadi": "Antya"},
    {"index": 21, "name": "Shravana", "lord": "Moon", "deity": "Vishnu", "gana": "Deva", "yoni": "Monkey", "nadi": "Antya"},
    {"index": 22, "name": "Dhanishta", "lord": "Mars", "deity": "Vasus", "gana": "Rakshasa", "yoni": "Lion", "nadi": "Madhya"},
    {"index": 23, "name": "Shatabhisha", "lord": "Rahu", "deity": "Varuna", "gana": "Rakshasa", "yoni": "Horse", "nadi": "Adi"},
    {"index": 24, "name": "Purva Bhadrapada", "lord": "Jupiter", "deity": "Aja Ekapada", "gana": "Manushya", "yoni": "Lion", "nadi": "Adi"},
    {"index": 25, "name": "Uttara Bhadrapada", "lord": "Saturn", "deity": "Ahir Budhnya", "gana": "Manushya", "yoni": "Cow", "nadi": "Madhya"},
    {"index": 26, "name": "Revati", "lord": "Mercury", "deity": "Pushan", "gana": "Deva", "yoni": "Elephant", "nadi": "Antya"},
]

# Classical Exaltation (sign, deep exaltation degree), Debilitation (sign, deep deg), Own signs
EXALTATION = {
    "Sun": (0, 10.0),
    "Moon": (1, 3.0),
    "Mars": (9, 28.0),
    "Mercury": (5, 15.0),
    "Jupiter": (3, 5.0),
    "Venus": (11, 27.0),
    "Saturn": (6, 20.0),
    "Rahu": (1, 20.0),   # Common Parashari/traditional convention
    "Ketu": (7, 20.0),
}

DEBILITATION = {
    "Sun": (6, 10.0),
    "Moon": (7, 3.0),
    "Mars": (3, 28.0),
    "Mercury": (11, 15.0),
    "Jupiter": (9, 5.0),
    "Venus": (5, 27.0),
    "Saturn": (0, 20.0),
    "Rahu": (7, 20.0),
    "Ketu": (1, 20.0),
}

OWN_SIGNS = {
    "Sun": [4],
    "Moon": [3],
    "Mars": [0, 7],
    "Mercury": [2, 5],
    "Jupiter": [8, 11],
    "Venus": [1, 6],
    "Saturn": [9, 10],
    "Rahu": [10],
    "Ketu": [7],
}

MOOLATRIKONA = {
    "Sun": (4, 0.0, 20.0),
    "Moon": (1, 3.0, 30.0),
    "Mars": (0, 0.0, 12.0),
    "Mercury": (5, 15.0, 20.0),
    "Jupiter": (8, 0.0, 10.0),
    "Venus": (6, 0.0, 15.0),
    "Saturn": (10, 0.0, 20.0),
}

# Combustion orbs (degrees from Sun, retrograde slightly tighter for Mercury/Venus)
COMBUSTION_ORBS = {
    "Moon": (12.0, 12.0),
    "Mars": (17.0, 17.0),
    "Mercury": (14.0, 12.0),  # (direct, retro)
    "Jupiter": (11.0, 11.0),
    "Venus": (10.0, 8.0),     # (direct, retro)
    "Saturn": (15.0, 15.0),
}

# Naisargika Maitri (Natural friendships, BPHS)
NATURAL_FRIENDS = {
    "Sun": {"friends": {"Moon", "Mars", "Jupiter"}, "neutrals": {"Mercury"}, "enemies": {"Venus", "Saturn"}},
    "Moon": {"friends": {"Sun", "Mercury"}, "neutrals": {"Mars", "Jupiter", "Venus", "Saturn"}, "enemies": set()},
    "Mars": {"friends": {"Sun", "Moon", "Jupiter"}, "neutrals": {"Venus", "Saturn"}, "enemies": {"Mercury"}},
    "Mercury": {"friends": {"Sun", "Venus"}, "neutrals": {"Mars", "Jupiter", "Saturn"}, "enemies": {"Moon"}},
    "Jupiter": {"friends": {"Sun", "Moon", "Mars"}, "neutrals": {"Saturn"}, "enemies": {"Mercury", "Venus"}},
    "Venus": {"friends": {"Mercury", "Saturn"}, "neutrals": {"Mars", "Jupiter"}, "enemies": {"Sun", "Moon"}},
    "Saturn": {"friends": {"Mercury", "Venus"}, "neutrals": {"Jupiter"}, "enemies": {"Sun", "Moon", "Mars"}},
    "Rahu": {"friends": {"Venus", "Saturn", "Mercury"}, "neutrals": {"Jupiter"}, "enemies": {"Sun", "Moon", "Mars"}},
    "Ketu": {"friends": {"Mars", "Venus", "Saturn"}, "neutrals": {"Mercury", "Jupiter"}, "enemies": {"Sun", "Moon"}},
}

# Parashari Graha Drishti (special aspects as house offsets 1-indexed from planet)
PLANET_ASPECTS = {
    "Sun": [7],
    "Moon": [7],
    "Mars": [4, 7, 8],
    "Mercury": [7],
    "Jupiter": [5, 7, 9],
    "Venus": [7],
    "Saturn": [3, 7, 10],
    "Rahu": [5, 7, 9],
    "Ketu": [5, 7, 9],
}

# Classical BPHS Directional Strength (Digbala) strongest house
DIGBALA_HOUSE = {
    "Sun": 10,
    "Mars": 10,
    "Jupiter": 1,
    "Mercury": 1,
    "Moon": 4,
    "Venus": 4,
    "Saturn": 7,
}

# Panchang tables
TITHI_NAMES = [
    "Pratipada", "Dwitiya", "Tritiya", "Chaturthi", "Panchami",
    "Shashthi", "Saptami", "Ashtami", "Navami", "Dashami",
    "Ekadashi", "Dwadashi", "Trayodashi", "Chaturdashi", "Purnima",
    "Pratipada", "Dwitiya", "Tritiya", "Chaturthi", "Panchami",
    "Shashthi", "Saptami", "Ashtami", "Navami", "Dashami",
    "Ekadashi", "Dwadashi", "Trayodashi", "Chaturdashi", "Amavasya",
]

PANCHANG_YOGAS = [
    "Vishkambha", "Priti", "Ayushman", "Saubhagya", "Shobhana", "Atiganda",
    "Sukarma", "Dhriti", "Shula", "Ganda", "Vriddhi", "Dhruva", "Vyaghata",
    "Harshana", "Vajra", "Siddhi", "Vyatipata", "Variyan", "Parigha", "Shiva",
    "Siddha", "Sadhya", "Shubha", "Shukla", "Brahma", "Indra", "Vaidhriti",
]

KARANA_MOVABLE = ["Bava", "Balava", "Kaulava", "Taitila", "Garaja", "Vanija", "Vishti (Bhadra)"]

VARA_NAMES = [
    {"name": "Monday", "sanskrit": "Somavara", "lord": "Moon"},
    {"name": "Tuesday", "sanskrit": "Mangalavara", "lord": "Mars"},
    {"name": "Wednesday", "sanskrit": "Budhavara", "lord": "Mercury"},
    {"name": "Thursday", "sanskrit": "Guruvara", "lord": "Jupiter"},
    {"name": "Friday", "sanskrit": "Shukravara", "lord": "Venus"},
    {"name": "Saturday", "sanskrit": "Shanivara", "lord": "Saturn"},
    {"name": "Sunday", "sanskrit": "Ravivara", "lord": "Sun"},
]

# Classical BPHS Bhinnashtakavarga benefic house positions (1-indexed from contributor)
# Total bindus: Sun=48, Moon=49, Mars=39, Mercury=54, Jupiter=56, Venus=52, Saturn=39 (Grand total = 337)
ASHTAKAVARGA_RULES = {
    "Sun": {
        "Sun": [1, 2, 4, 7, 8, 9, 10, 11],
        "Moon": [3, 6, 10, 11],
        "Mars": [1, 2, 4, 7, 8, 9, 10, 11],
        "Mercury": [3, 5, 6, 9, 10, 11, 12],
        "Jupiter": [5, 6, 9, 11],
        "Venus": [6, 7, 12],
        "Saturn": [1, 2, 4, 7, 8, 9, 10, 11],
        "Ascendant": [3, 4, 6, 10, 11, 12],
    },
    "Moon": {
        "Sun": [3, 6, 7, 8, 10, 11],
        "Moon": [1, 3, 6, 7, 10, 11],
        "Mars": [2, 3, 5, 6, 9, 10, 11],
        "Mercury": [1, 3, 4, 5, 7, 8, 10, 11],
        "Jupiter": [1, 4, 7, 8, 10, 11, 12],
        "Venus": [3, 4, 5, 7, 9, 10, 11],
        "Saturn": [3, 5, 6, 11],
        "Ascendant": [3, 6, 10, 11],
    },
    "Mars": {
        "Sun": [3, 5, 6, 10, 11],
        "Moon": [3, 6, 11],
        "Mars": [1, 2, 4, 7, 8, 10, 11],
        "Mercury": [3, 5, 6, 11],
        "Jupiter": [6, 10, 11, 12],
        "Venus": [6, 8, 11, 12],
        "Saturn": [1, 4, 7, 8, 9, 10, 11],
        "Ascendant": [1, 3, 6, 10, 11],
    },
    "Mercury": {
        "Sun": [5, 6, 9, 11, 12],
        "Moon": [2, 4, 6, 8, 10, 11],
        "Mars": [1, 2, 4, 7, 8, 9, 10, 11],
        "Mercury": [1, 3, 5, 6, 9, 10, 11, 12],
        "Jupiter": [6, 8, 11, 12],
        "Venus": [1, 2, 3, 4, 5, 8, 9, 11],
        "Saturn": [1, 2, 4, 7, 8, 9, 10, 11],
        "Ascendant": [1, 2, 4, 6, 8, 10, 11],
    },
    "Jupiter": {
        "Sun": [1, 2, 3, 4, 7, 8, 9, 10, 11],
        "Moon": [2, 5, 7, 9, 11],
        "Mars": [1, 2, 4, 7, 8, 10, 11],
        "Mercury": [1, 2, 4, 5, 6, 9, 10, 11],
        "Jupiter": [1, 2, 3, 4, 7, 8, 10, 11],
        "Venus": [2, 5, 6, 9, 10, 11],
        "Saturn": [3, 5, 6, 12],
        "Ascendant": [1, 2, 4, 5, 6, 7, 9, 10, 11],
    },
    "Venus": {
        "Sun": [8, 11, 12],
        "Moon": [1, 2, 3, 4, 5, 8, 9, 11, 12],
        "Mars": [3, 5, 6, 9, 11, 12],
        "Mercury": [3, 5, 6, 9, 11],
        "Jupiter": [5, 8, 9, 10, 11],
        "Venus": [1, 2, 3, 4, 5, 8, 9, 10, 11],
        "Saturn": [3, 4, 5, 8, 9, 10, 11],
        "Ascendant": [1, 2, 3, 4, 5, 8, 9, 11],
    },
    "Saturn": {
        "Sun": [1, 2, 4, 7, 8, 10, 11],
        "Moon": [3, 6, 11],
        "Mars": [3, 5, 6, 10, 11, 12],
        "Mercury": [6, 8, 9, 10, 11, 12],
        "Jupiter": [5, 6, 11, 12],
        "Venus": [6, 11, 12],
        "Saturn": [3, 5, 6, 11],
        "Ascendant": [1, 3, 4, 6, 10, 11],
    },
}

# Gochara (Transit) auspicious houses from natal Moon (classical Phaladeepika)
TRANSIT_GOOD_HOUSES = {
    "Sun": {3, 6, 10, 11},
    "Moon": {1, 3, 6, 7, 10, 11},
    "Mars": {3, 6, 11},
    "Mercury": {2, 4, 6, 8, 10, 11},
    "Jupiter": {2, 5, 7, 9, 11},
    "Venus": {1, 2, 3, 4, 5, 8, 9, 11, 12},
    "Saturn": {3, 6, 11},
    "Rahu": {3, 6, 10, 11},
    "Ketu": {3, 6, 10, 11},
}

# Classical Vedha (obstruction) pairs from natal Moon: good_house -> obstructing_house
# Note: Sun-Saturn and Moon-Mercury do NOT cause Vedha to each other
TRANSIT_VEDHA = {
    "Sun": {3: 9, 6: 12, 10: 4, 11: 5},
    "Moon": {1: 5, 3: 9, 6: 12, 7: 2, 10: 4, 11: 8},
    "Mars": {3: 12, 6: 9, 11: 5},
    "Mercury": {2: 5, 4: 3, 6: 9, 8: 1, 10: 8, 11: 12},
    "Jupiter": {2: 12, 5: 4, 7: 3, 9: 10, 11: 8},
    "Venus": {1: 8, 2: 7, 3: 1, 4: 10, 5: 9, 8: 5, 9: 11, 11: 6, 12: 3},
    "Saturn": {3: 12, 6: 9, 11: 5},
    "Rahu": {3: 12, 6: 9, 10: 4, 11: 5},
    "Ketu": {3: 12, 6: 9, 10: 4, 11: 5},
}

# Lal Kitab Pacca Ghar (Permanent House of each planet)
LAL_KITAB_PACCA_GHAR = {
    "Sun": [1],
    "Moon": [4],
    "Mars": [3, 8],
    "Mercury": [7],
    "Jupiter": [2, 5, 9, 12],
    "Venus": [7],
    "Saturn": [8, 10, 11],
    "Rahu": [12],
    "Ketu": [6],
}

# Life Domain Configuration for Problem Diagnosis Engine
LIFE_DOMAINS = {
    "CAREER": {
        "label": "Career & Profession",
        "houses": [10, 6, 11, 2],
        "karakas": ["Saturn", "Sun", "Mercury"],
        "varga": "D10",
        "keywords": ["job", "career", "work", "promotion", "boss", "business", "office", "unemployed", "switch", "transfer", "profession"],
    },
    "FINANCE": {
        "label": "Wealth & Finances",
        "houses": [2, 11, 5, 8],
        "karakas": ["Jupiter", "Venus", "Mercury"],
        "varga": "D2",
        "keywords": ["money", "finance", "debt", "loan", "salary", "income", "savings", "loss", "wealth", "investment", "financial"],
    },
    "MARRIAGE": {
        "label": "Marriage & Relationships",
        "houses": [7, 2, 8, 12],
        "karakas": ["Venus", "Jupiter"],
        "varga": "D9",
        "keywords": ["marriage", "wife", "husband", "spouse", "love", "relationship", "divorce", "delay", "partner", "wedding", "family"],
    },
    "HEALTH": {
        "label": "Health & Vitality",
        "houses": [1, 6, 8, 12],
        "karakas": ["Sun", "Moon", "Saturn"],
        "varga": "D6",
        "keywords": ["health", "illness", "disease", "pain", "surgery", "energy", "fatigue", "hospital", "body", "medical", "sick"],
    },
    "MIND_EDUCATION": {
        "label": "Mind, Stress & Education",
        "houses": [4, 5, 1, 9],
        "karakas": ["Moon", "Mercury", "Jupiter"],
        "varga": "D24",
        "keywords": ["stress", "anxiety", "peace", "depression", "mind", "sleep", "study", "exam", "education", "focus", "clarity", "mental"],
    },
    "OBSTACLES_LEGAL": {
        "label": "Obstacles, Property & Legal",
        "houses": [6, 8, 12, 4],
        "karakas": ["Mars", "Saturn", "Rahu"],
        "varga": "D4",
        "keywords": ["legal", "court", "case", "enemy", "property", "home", "house", "obstacle", "delay", "conflict", "dispute", "litigation", "visa", "travel"],
    },
}

AVAILABLE_SYSTEMS = {
    "siddhantas": [
        {"id": "DRIK", "name": "Drik Siddhanta (Drigganita)", "status": "ACTIVE", "description": "Modern observational ephemeris via Swiss Ephemeris"},
        {"id": "SURYA", "name": "Surya Siddhanta (Ayanamsa Mode)", "status": "ACTIVE", "description": "Selectable SIDM_SURYASIDDHANTA reference frame via Swiss Ephemeris"},
        {"id": "VAKYA", "name": "Vakya Siddhanta (Ahargana Comparison)", "status": "ACTIVE", "description": "Kaliyuga Ahargana mean-longitude comparison against Drik Siddhanta"},
    ],
    "ayanamsas": [
        {"id": "LAHIRI", "name": "Lahiri (Chitrapaksha)", "status": "ACTIVE"},
        {"id": "TRUE_CITRA", "name": "True Chitrapaksha", "status": "ACTIVE"},
        {"id": "KP", "name": "Krishnamurti (KP Old)", "status": "ACTIVE"},
        {"id": "KP_NEW", "name": "Krishnamurti (KP New / VP291)", "status": "ACTIVE"},
        {"id": "RAMAN", "name": "B.V. Raman", "status": "ACTIVE"},
        {"id": "YUKTESWAR", "name": "Sri Yukteswar", "status": "ACTIVE"},
        {"id": "SURYA_SIDDHANTA", "name": "Surya Siddhanta", "status": "ACTIVE"},
        {"id": "PUSHYA_PAKSHA", "name": "Pushya Paksha", "status": "ACTIVE"},
        {"id": "FAGAN_BRADLEY", "name": "Fagan-Bradley", "status": "ACTIVE"},
    ],
    "paddhatis": [
        {"id": "PARASHARI", "name": "Parashari (BPHS)", "status": "ACTIVE", "description": "D1-D60, 6-fold Shadbala (Rupas), Ashtakavarga, Vimshottari/Yogini/Ashtottari, Yogas & Doshas"},
        {"id": "KP", "name": "KP (Krishnamurti Paddhati)", "status": "ACTIVE", "description": "Placidus cusps, Star/Sub/Sub-Sub Lords, Significators, Ruling Planets"},
        {"id": "JAIMINI", "name": "Jaimini Upadesha Sutras", "status": "ACTIVE", "description": "Chara Karakas, Arudha Lagna, Upapada, Karakamsha, Chara Dasha"},
        {"id": "LAL_KITAB", "name": "Lal Kitab", "status": "ACTIVE", "description": "Kaal Purush house map, Pacca Ghar, Rins & practical Upayas"},
        {"id": "MATCHMAKING", "name": "Ashta Koota (Gun Milan)", "status": "ACTIVE", "description": "36-point compatibility + Nadi/Bhakoot cancellation + Mangal check"},
        {"id": "TAJIKA", "name": "Tajika / Varshaphal", "status": "ACTIVE", "description": "Exact Solar Return, Muntha, Varshesh, Tajika Yogas, Mudda Dasha"},
        {"id": "MUHURTA", "name": "Muhurta Scanner", "status": "ACTIVE", "description": "Tarabala, Chandrabala, Abhijit Muhurta, Rahu Kaal, Bhadra/Panchak scanner"},
        {"id": "BNN", "name": "Bhrigu Nandi Nadi (BNN)", "status": "ACTIVE", "description": "Directional trine combinations (1-5-9) & Karaka transit triggers"},
        {"id": "PRASHNA", "name": "Prashna (KP Horary 1–249)", "status": "ACTIVE", "description": "Classical 249-entry sub-lord table & Cuspal Sub-Lord verdict"},
        {"id": "SBC", "name": "Sarvatobhadra Chakra", "status": "ACTIVE", "description": "28-Nakshatra (incl. Abhijit) Vedha sensitivity grid"},
        {"id": "SUDARSHANA", "name": "Sudarshana Chakra", "status": "ACTIVE", "description": "Synchronized Lagna + Moon + Sun 3-ring house overlay"},
    ],
}
