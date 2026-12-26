"""Multi-tradition Indian festival catalog & rule evaluator for Panchang.

Covers 10 major traditions with exact lunar (Amanta/Purnimanta), solar (Sankranti/Nakshatra),
and Sampradaya (Smarta vs Vaishnava Arunodaya Shuddha Ekadashi) astronomical rules.
"""

from __future__ import annotations

TRADITIONS: list[dict[str, str]] = [
    {"id": "NORTH_INDIA", "label": "North Indian (Purnimanta)", "short_label": "North India", "region": "J&K, Punjab, Delhi, UP, Rajasthan, MP, Bihar", "calendar_system": "Purnimanta"},
    {"id": "JAMMU_KASHMIR", "label": "Jammu, Rajouri & Kashmiri", "short_label": "J&K / Rajouri", "region": "Rajouri, Poonch, Jammu, Srinagar", "calendar_system": "Purnimanta / Kashmiri"},
    {"id": "TELUGU_KANNADA", "label": "Telugu & Kannada (Amanta)", "short_label": "Telugu / Kannada", "region": "Telangana, Andhra Pradesh, Karnataka", "calendar_system": "Amanta (Kanchi / Ugadi)"},
    {"id": "TAMIL", "label": "Tamil (Solar)", "short_label": "Tamil", "region": "Tamil Nadu, Sri Lanka, Diaspora", "calendar_system": "Solar (Chithirai–Panguni)"},
    {"id": "MALAYALAM", "label": "Malayalam (Kerala Solar)", "short_label": "Malayalam", "region": "Kerala", "calendar_system": "Solar (Chingam–Karkidakam)"},
    {"id": "MARATHI_GUJARATI", "label": "Marathi & Gujarati (Amanta)", "short_label": "Marathi / Gujarati", "region": "Maharashtra, Gujarat", "calendar_system": "Amanta"},
    {"id": "BENGALI_ODIA_ASSAMESE", "label": "Bengali, Odia & Assamese", "short_label": "East India", "region": "West Bengal, Odisha, Assam", "calendar_system": "Solar / Panjika"},
    {"id": "SIKH", "label": "Sikh (Punjab & J&K)", "short_label": "Sikh", "region": "Punjab, J&K, Global", "calendar_system": "Nanakshahi / Lunar"},
    {"id": "JAIN", "label": "Jain (Shwetambara & Digambara)", "short_label": "Jain", "region": "Pan-India", "calendar_system": "Veer Nirvana / Lunar"},
    {"id": "VAISHNAVA", "label": "Vaishnava / ISKCON", "short_label": "Vaishnava", "region": "Pan-India & Global", "calendar_system": "Shuddha Tithi (Arunodaya)"},
]

TRADITION_MAP: dict[str, dict[str, str]] = {t["id"]: t for t in TRADITIONS}
ALL_TRADITION_IDS: tuple[str, ...] = tuple(t["id"] for t in TRADITIONS)

_PAN_HINDU = ("NORTH_INDIA", "JAMMU_KASHMIR", "TELUGU_KANNADA", "TAMIL", "MALAYALAM", "MARATHI_GUJARATI", "BENGALI_ODIA_ASSAMESE", "VAISHNAVA")

# Lunar festival rules keyed by (amanta_month_idx, tithi_idx_0_29, timing_rule, title, detail, traditions)
# timing_rule: "SUNRISE" (Udaya Tithi), "SUNSET" (Pradosh/evening), "MIDNIGHT" (Nishita Kaal)
LUNAR_TRADITION_FESTIVALS: list[tuple[int, int, str, str, str, tuple[str, ...]]] = [
    # Chaitra (0)
    (0, 0, "SUNRISE", "Chaitra Navratri / Ugadi / Gudi Padwa / Navreh", "Hindu New Year (Shaka/Vikram) — Ugadi (Telugu/Kannada), Gudi Padwa (Marathi), Navreh (Kashmiri), Chaitra Navratri (North)", ("NORTH_INDIA", "JAMMU_KASHMIR", "TELUGU_KANNADA", "MARATHI_GUJARATI")),
    (0, 8, "SUNRISE", "Rama Navami", "Appearance day of Lord Sri Rama", _PAN_HINDU),
    (0, 12, "SUNRISE", "Mahavir Janma Kalyanak", "Birth anniversary of Bhagavan Mahavir (Chaitra Shukla Trayodashi)", ("JAIN",)),
    (0, 14, "SUNRISE", "Hanuman Jayanti (North / Marathi)", "Chaitra Purnima birth festival of Lord Hanuman (Telugu tradition observes Vaishakha Krishna 10)", ("NORTH_INDIA", "JAMMU_KASHMIR", "MARATHI_GUJARATI")),

    # Vaishakha (1)
    (1, 2, "SUNRISE", "Akshaya Tritiya", "Auspicious day of enduring prosperity, charity & Jain Varshi Tapa Parana", (*_PAN_HINDU, "JAIN")),
    (1, 13, "SUNSET", "Narasimha Chaturdashi (Narasimha Jayanti)", "Appearance day of Lord Narasimha (dusk observance)", ("VAISHNAVA", "TELUGU_KANNADA", "NORTH_INDIA")),
    (1, 14, "SUNRISE", "Buddha Purnima / Vaishakha Purnima", "Sacred full moon honoring Bhagavan Buddha's birth, enlightenment & Mahaparinirvana", ("NORTH_INDIA", "JAMMU_KASHMIR", "TELUGU_KANNADA", "MARATHI_GUJARATI")),
    (1, 24, "SUNRISE", "Telugu Hanuman Jayanti", "Vaishakha Krishna Dashami observance in Andhra Pradesh & Telangana", ("TELUGU_KANNADA",)),

    # Jyeshtha (2)
    (2, 5, "SUNRISE", "Jamai Sashti", "Bengali family festival honoring sons-in-law", ("BENGALI_ODIA_ASSAMESE",)),
    (2, 7, "SUNRISE", "Zyeath Atham (Kheer Bhawani Mela)", "Sacred Kashmiri festival of Mata Ragnya Devi (Jyeshtha Shukla Ashtami)", ("JAMMU_KASHMIR",)),
    (2, 14, "SUNRISE", "Vat Purnima / Snana Yatra", "Savitri vrat (Maharashtra/Gujarat) & Jagannath Snana Yatra (Odisha/Bengal)", ("MARATHI_GUJARATI", "BENGALI_ODIA_ASSAMESE")),

    # Ashadha (3)
    (3, 1, "SUNRISE", "Rath Yatra", "Chariot festival of Lord Jagannath (Puri & pan-India)", ("BENGALI_ODIA_ASSAMESE", "NORTH_INDIA", "VAISHNAVA", "MARATHI_GUJARATI")),
    (3, 10, "SUNRISE", "Ashadhi Ekadashi (Devshayani)", "Pandharpur Wari Ekadashi — beginning of Chaturmas", ("MARATHI_GUJARATI", "TELUGU_KANNADA", "NORTH_INDIA", "VAISHNAVA")),
    (3, 14, "SUNRISE", "Guru Purnima / Vyasa Purnima", "Sacred day honoring spiritual & academic teachers", ("NORTH_INDIA", "JAMMU_KASHMIR", "TELUGU_KANNADA", "MARATHI_GUJARATI", "BENGALI_ODIA_ASSAMESE", "JAIN")),

    # Shravana (4)
    (4, 4, "SUNRISE", "Nag Panchami", "Shravana Shukla Panchami observance", ("NORTH_INDIA", "JAMMU_KASHMIR", "TELUGU_KANNADA", "MARATHI_GUJARATI")),
    (4, 14, "SUNRISE", "Raksha Bandhan / Narali Purnima / Avani Avittam / Balarama Purnima", "Shravana Purnima — Rakhi (North/J&K, Amarnath Yatra conclusion), Narali Purnima (Marathi), Avani Avittam (Tamil), Balarama Purnima (Vaishnava)", _PAN_HINDU),
    (4, 22, "MIDNIGHT", "Krishna Janmashtami", "Nishita-kaal observance of Lord Krishna's birth (Vaishnava/ISKCON may shift 1 day if Rohini-combined)", _PAN_HINDU),
    (4, 26, "SUNRISE", "Paryushan Parva Begins (Shwetambara)", "8-day Jain festival of reflection, fasting & forgiveness", ("JAIN",)),

    # Bhadrapada (5)
    (5, 2, "SUNRISE", "Hartalika Teej", "Shukla Tritiya vrat dedicated to Shiva–Parvati (North/Marathi)", ("NORTH_INDIA", "MARATHI_GUJARATI")),
    (5, 3, "SUNRISE", "Ganesh Chaturthi / Vinayaka Chavithi / Samvatsari (Jain)", "Arrival of Lord Ganesha (pan-India) & Shwetambara Jain Day of Forgiveness", ("NORTH_INDIA", "JAMMU_KASHMIR", "TELUGU_KANNADA", "TAMIL", "MARATHI_GUJARATI", "JAIN")),
    (5, 4, "SUNRISE", "Rishi Panchami / Das Lakshan Begins (Digambara)", "10-day Digambara Jain observance (Bhadrapada Shukla Panchami)", ("JAIN", "NORTH_INDIA")),
    (5, 7, "SUNRISE", "Radhashtami", "Appearance day of Srimati Radharani", ("VAISHNAVA", "NORTH_INDIA")),
    (5, 13, "SUNRISE", "Anant Chaturdashi / Kshamavani", "Conclusion of Ganeshotsav & Digambara Das Lakshan Parva", ("MARATHI_GUJARATI", "NORTH_INDIA", "TELUGU_KANNADA", "JAIN")),
    (5, 29, "SUNRISE", "Mahalaya Amavasya (Pitru Paksha Ends)", "Sarva Pitru Amavasya & onset of Devi Paksha in Bengal/Odisha", ("BENGALI_ODIA_ASSAMESE", "NORTH_INDIA", "TELUGU_KANNADA", "TAMIL", "MARATHI_GUJARATI", "MALAYALAM")),

    # Ashwin (6) — NOTE: Purnimanta Kartika Krishna falls inside Amanta Ashwin!
    (6, 0, "SUNRISE", "Sharad Navratri Begins / Ghatasthapana", "Nine nights of Devi worship & Gujarati Garba begins", ("NORTH_INDIA", "JAMMU_KASHMIR", "TELUGU_KANNADA", "MARATHI_GUJARATI", "TAMIL", "MALAYALAM")),
    (6, 5, "SUNRISE", "Durga Puja — Maha Shashthi", "Bodhon & unveiling of Goddess Durga pandals", ("BENGALI_ODIA_ASSAMESE",)),
    (6, 6, "SUNRISE", "Durga Puja — Maha Saptami", "Kola Bou snan & Saptami puja", ("BENGALI_ODIA_ASSAMESE",)),
    (6, 7, "SUNRISE", "Maha Ashtami (Durga Ashtami)", "Eighth day of Sharad Navratri & Sandhi Puja", _PAN_HINDU),
    (6, 8, "SUNRISE", "Maha Navami / Ayudha Poojai", "Ninth day of Navratri & worship of instruments/tools", _PAN_HINDU),
    (6, 9, "SUNRISE", "Vijayadashami (Dussehra / Bijoya Dashami / Vidyarambham)", "Victory of Dharma, immersion in Bengal & learning initiation in Kerala", _PAN_HINDU),
    (6, 14, "SUNRISE", "Sharad Purnima (Kojagiri Lakshmi Puja)", "Autumn harvest full moon & evening Lakshmi worship in Bengal", ("NORTH_INDIA", "JAMMU_KASHMIR", "MARATHI_GUJARATI", "BENGALI_ODIA_ASSAMESE")),
    (6, 17, "SUNSET", "Atla Tadde (Telugu)", "Traditional Andhra/Telangana women's moonrise vrat (Ashwin Krishna Tritiya)", ("TELUGU_KANNADA",)),
    (6, 18, "SUNSET", "Karwa Chauth", "Evening moonrise vrat (Kartika Krishna 4 Purnimanta / Ashwin Krishna 4 Amanta)", ("NORTH_INDIA", "JAMMU_KASHMIR", "SIKH")),
    (6, 26, "SUNSET", "Vagh Baras / Govatsa Dwadashi", "Opening day of Gujarati & Marathi Diwali week", ("MARATHI_GUJARATI",)),
    (6, 27, "SUNSET", "Dhanteras (Dhanatrayodashi)", "Worship of Lord Dhanvantari & Lakshmi (Diwali week)", ("NORTH_INDIA", "JAMMU_KASHMIR", "MARATHI_GUJARATI", "TELUGU_KANNADA", "BENGALI_ODIA_ASSAMESE")),
    (6, 28, "SUNRISE", "Naraka Chaturdashi (Chhoti Diwali)", "Fourteenth day of Kartika Krishna (Ashwin Amanta)", ("NORTH_INDIA", "JAMMU_KASHMIR", "TELUGU_KANNADA", "TAMIL", "MARATHI_GUJARATI", "MALAYALAM")),
    (6, 29, "SUNSET", "Diwali / Kali Puja / Bandi Chhor Divas / Mahavir Nirvana", "Lakshmi Puja (pan-India), Kali/Shyama Puja (Bengal), Bandi Chhor Divas (Sikh), Mahavir Nirvana (Jain)", (*_PAN_HINDU, "SIKH", "JAIN")),

    # Kartika (7)
    (7, 0, "SUNRISE", "Govardhan Puja / Bestu Varas (Gujarati New Year)", "Annakut in North/Vaishnava & Vikram Samvat New Year in Gujarat", ("NORTH_INDIA", "JAMMU_KASHMIR", "MARATHI_GUJARATI", "VAISHNAVA")),
    (7, 1, "SUNRISE", "Bhai Dooj (Yama Dwitiya / Bhau Beej)", "Sister–brother blessing festival", ("NORTH_INDIA", "JAMMU_KASHMIR", "MARATHI_GUJARATI", "BENGALI_ODIA_ASSAMESE")),
    (7, 4, "SUNRISE", "Gyan Panchami (Labh Panchami)", "Jain day honoring sacred knowledge & Gujarati Labh Panchami", ("JAIN", "MARATHI_GUJARATI")),
    (7, 5, "SUNRISE", "Chhath Puja / Skanda Sashti (Soorasamharam)", "Surya Shashthi (North/Bihar) & 6th-day Murugan victory (Tamil Aippasi)", ("NORTH_INDIA", "TAMIL")),
    (7, 8, "SUNRISE", "Jagaddhatri Puja", "Bengali autumn worship of Goddess Jagaddhatri (Kartika Shukla Navami)", ("BENGALI_ODIA_ASSAMESE",)),
    (7, 14, "SUNRISE", "Kartika Purnima / Dev Deepawali / Guru Nanak Gurpurab", "Sacred full moon lamp festival & Prakash Parb of Sri Guru Nanak Dev Ji", ("NORTH_INDIA", "JAMMU_KASHMIR", "TELUGU_KANNADA", "MARATHI_GUJARATI", "BENGALI_ODIA_ASSAMESE", "SIKH", "JAIN")),

    # Pausha (9)
    (9, 6, "SUNRISE", "Guru Gobind Singh Ji Prakash Parb (Lunar)", "Pausha Shukla Saptami (note: Nanakshahi fixed calendar also observes Jan 5)", ("SIKH",)),

    # Magha (10)
    (10, 4, "SUNRISE", "Vasant Panchami / Saraswati Puja", "Worship of Goddess Saraswati & arrival of spring", ("NORTH_INDIA", "JAMMU_KASHMIR", "BENGALI_ODIA_ASSAMESE", "MARATHI_GUJARATI")),
    (10, 27, "MIDNIGHT", "Herath (Kashmiri Maha Shivaratri)", "Traditional Kashmiri observance on Phalguna Krishna Trayodashi night (1 day before Maha Shivaratri)", ("JAMMU_KASHMIR",)),
    (10, 28, "MIDNIGHT", "Maha Shivaratri", "Great night vigil dedicated to Lord Shiva (Nishita Kaal)", _PAN_HINDU),

    # Phalguna (11)
    (11, 14, "SUNSET", "Holika Dahan / Dol Purnima / Gaura Purnima", "Bonfire eve (North/J&K), Dol Yatra (Bengal/Odisha) & appearance of Chaitanya Mahaprabhu (Vaishnava)", ("NORTH_INDIA", "JAMMU_KASHMIR", "MARATHI_GUJARATI", "BENGALI_ODIA_ASSAMESE", "VAISHNAVA")),
    (11, 15, "SUNRISE", "Rangwali Holi (Dhulandi) / Hola Mohalla", "Festival of colors (North/J&K) & Sikh martial festival at Anandpur Sahib", ("NORTH_INDIA", "JAMMU_KASHMIR", "MARATHI_GUJARATI", "SIKH")),
]

# Sankranti regional titles (sign_index -> (title, detail, traditions))
SANKRANTI_TRADITION_MAP: dict[int, tuple[str, str, tuple[str, ...]]] = {
    0: (
        "Mesha Sankranti (Baisakhi / Vishu / Puthandu / Pohela Boishakh / Bohag Bihu / Pana Sankranti)",
        "Solar New Year across Jammu/Punjab (Baisakhi), Kerala (Vishu), Tamil Nadu (Puthandu), Bengal (Pohela Boishakh), Assam (Bohag Bihu) & Odisha",
        ("NORTH_INDIA", "JAMMU_KASHMIR", "TAMIL", "MALAYALAM", "BENGALI_ODIA_ASSAMESE", "SIKH", "TELUGU_KANNADA"),
    ),
    1: ("Vrishabha Sankranti", "Sun enters Taurus (Vaikasi begins in Tamil solar calendar)", ("TAMIL", "BENGALI_ODIA_ASSAMESE", "NORTH_INDIA")),
    2: ("Mithuna Sankranti (Raja Parba)", "Sun enters Gemini — 3-day agrarian festival in Odisha", ("BENGALI_ODIA_ASSAMESE", "NORTH_INDIA", "TAMIL", "MALAYALAM")),
    3: ("Karka Sankranti (Dakshinayana)", "Sun enters Cancer — Vedic Dakshinayana & Tamil Aadi month begin", ("NORTH_INDIA", "TELUGU_KANNADA", "TAMIL", "MALAYALAM", "BENGALI_ODIA_ASSAMESE")),
    4: ("Simha Sankranti (Chingam 1)", "Sun enters Leo — Malayalam New Year (Chingam) begins", ("MALAYALAM", "TAMIL", "NORTH_INDIA")),
    5: ("Kanya Sankranti (Vishwakarma Puja)", "Sun enters Virgo — Vishwakarma Puja in Bengal/Odisha/North", ("BENGALI_ODIA_ASSAMESE", "NORTH_INDIA", "TAMIL")),
    6: ("Tula Sankranti", "Sun enters Libra — Kaveri Tula Snanam & Tamil Aippasi begins", ("TAMIL", "TELUGU_KANNADA", "NORTH_INDIA")),
    7: ("Vrishchika Sankranti (Mandala Kalam)", "Sun enters Scorpio — Sabarimala Mandala Kalam & Tamil Karthigai begin", ("MALAYALAM", "TAMIL", "NORTH_INDIA")),
    8: ("Dhanu Sankranti (Dhanurmas / Kharmas)", "Sun enters Sagittarius — Dhanurmasam / Margazhi devotional month begins", ("NORTH_INDIA", "TELUGU_KANNADA", "TAMIL", "MALAYALAM", "BENGALI_ODIA_ASSAMESE")),
    9: (
        "Makara Sankranti (Thai Pongal / Uttarayan / Magh Bihu / Maghi)",
        "Major solar harvest festival — Pongal (Tamil), Uttarayan (Gujarat), Magh Bihu (Assam), Maghi (Sikh/Punjab/J&K), Makaravilakku (Kerala)",
        ("NORTH_INDIA", "JAMMU_KASHMIR", "TELUGU_KANNADA", "TAMIL", "MALAYALAM", "MARATHI_GUJARATI", "BENGALI_ODIA_ASSAMESE", "SIKH"),
    ),
    10: ("Kumbha Sankranti", "Sun enters Aquarius — Tamil Maasi & Malayalam Kumbham begin", ("TAMIL", "MALAYALAM", "NORTH_INDIA")),
    11: ("Meena Sankranti", "Sun enters Pisces — Tamil Panguni & Malayalam Meenam begin", ("TAMIL", "MALAYALAM", "NORTH_INDIA")),
}


def format_tradition_labels(ids: list[str]) -> list[str]:
    return [TRADITION_MAP[t]["short_label"] for t in ids if t in TRADITION_MAP]
