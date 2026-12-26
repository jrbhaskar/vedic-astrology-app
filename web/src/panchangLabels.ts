export type PanchangLang = 'EN' | 'TE' | 'HI';

type BiLabel = { te: string; hi: string };

const PAKSHA_LABELS: Record<string, BiLabel> = {
  Shukla: { te: 'శుక్ల', hi: 'शुक्ल' },
  Krishna: { te: 'కృష్ణ', hi: 'कृष्ण' },
};

const TITHI_LABELS: Record<string, BiLabel> = {
  Pratipada: { te: 'పాడ్యమి', hi: 'प्रतिपदा' },
  Dwitiya: { te: 'విదియ', hi: 'द्वितीया' },
  Tritiya: { te: 'తదియ', hi: 'तृतीया' },
  Chaturthi: { te: 'చవితి', hi: 'चतुर्थी' },
  Panchami: { te: 'పంచమి', hi: 'पंचमी' },
  Shashthi: { te: 'షష్ఠి', hi: 'षष्ठी' },
  Saptami: { te: 'సప్తమి', hi: 'सप्तमी' },
  Ashtami: { te: 'అష్టమి', hi: 'अष्टमी' },
  Navami: { te: 'నవమి', hi: 'नवमी' },
  Dashami: { te: 'దశమి', hi: 'दशमी' },
  Ekadashi: { te: 'ఏకాదశి', hi: 'एकादशी' },
  Dwadashi: { te: 'ద్వాదశి', hi: 'द्वादशी' },
  Trayodashi: { te: 'త్రయోదశి', hi: 'त्रयोदशी' },
  Chaturdashi: { te: 'చతుర్దశి', hi: 'चतुर्दशी' },
  Purnima: { te: 'పౌర్ణమి', hi: 'पूर्णिमा' },
  Amavasya: { te: 'అమావాస్య', hi: 'अमावस्या' },
};

const NAKSHATRA_LABELS: Record<string, BiLabel> = {
  Ashwini: { te: 'అశ్విని', hi: 'अश्विनी' },
  Bharani: { te: 'భరణి', hi: 'भरणी' },
  Krittika: { te: 'కృత్తిక', hi: 'कृत्तिका' },
  Rohini: { te: 'రోహిణి', hi: 'रोहिणी' },
  Mrigashira: { te: 'మృగశిర', hi: 'मृगशिरा' },
  Ardra: { te: 'ఆరుద్ర', hi: 'आर्द्रा' },
  Punarvasu: { te: 'పునర్వసు', hi: 'पुनर्वसु' },
  Pushya: { te: 'పుష్యమి', hi: 'पुष्य' },
  Ashlesha: { te: 'ఆశ్లేష', hi: 'आश्लेषा' },
  Magha: { te: 'మఘ', hi: 'मघा' },
  'Purva Phalguni': { te: 'పుబ్బ', hi: 'पूर्वा फाल्गुनी' },
  'Uttara Phalguni': { te: 'ఉత్తర', hi: 'उत्तरा फाल्गुनी' },
  Hasta: { te: 'హస్త', hi: 'हस्त' },
  Chitra: { te: 'చిత్త', hi: 'चित्रा' },
  Swati: { te: 'స్వాతి', hi: 'स्वाति' },
  Vishakha: { te: 'విశాఖ', hi: 'विशाखा' },
  Anuradha: { te: 'అనూరాధ', hi: 'अनुराधा' },
  Jyeshtha: { te: 'జ్యేష్ఠ', hi: 'ज्येष्ठा' },
  Mula: { te: 'మూల', hi: 'मूल' },
  'Purva Ashadha': { te: 'పూర్వాషాఢ', hi: 'पूर्वाषाढ़ा' },
  'Uttara Ashadha': { te: 'ఉత్తరాషాఢ', hi: 'उत्तराषाढ़ा' },
  Shravana: { te: 'శ్రవణం', hi: 'श्रवण' },
  Dhanishta: { te: 'ధనిష్ఠ', hi: 'धनिष्ठा' },
  Shatabhisha: { te: 'శతభిషం', hi: 'शतभिषा' },
  'Purva Bhadrapada': { te: 'పూర్వాభాద్ర', hi: 'पूर्वभाद्रपद' },
  'Uttara Bhadrapada': { te: 'ఉత్తరాభాద్ర', hi: 'उत्तरभाद्रपद' },
  Revati: { te: 'రేవతి', hi: 'रेवती' },
};

const YOGA_LABELS: Record<string, BiLabel> = {
  Vishkambha: { te: 'విష్కంభం', hi: 'विष्कुम्भ' },
  Priti: { te: 'ప్రీతి', hi: 'प्रीति' },
  Ayushman: { te: 'ఆయుష్మాన్', hi: 'आयुष्मान' },
  Saubhagya: { te: 'సౌభాగ్యం', hi: 'सौभाग्य' },
  Shobhana: { te: 'శోభనం', hi: 'शोभन' },
  Atiganda: { te: 'అతిగండం', hi: 'अतिगण्ड' },
  Sukarma: { te: 'సుకర్మ', hi: 'सुकर्मा' },
  Dhriti: { te: 'ధృతి', hi: 'धृति' },
  Shula: { te: 'శూలం', hi: 'शूल' },
  Ganda: { te: 'గండం', hi: 'गण्ड' },
  Vriddhi: { te: 'వృద్ధి', hi: 'वृद्धि' },
  Dhruva: { te: 'ధ్రువం', hi: 'ध्रुव' },
  Vyaghata: { te: 'వ్యాఘాతం', hi: 'व्याघात' },
  Harshana: { te: 'హర్షణం', hi: 'हर्षण' },
  Vajra: { te: 'వజ్రం', hi: 'वज्र' },
  Siddhi: { te: 'సిద్ధి', hi: 'सिद्धि' },
  Vyatipata: { te: 'వ్యతీపాతం', hi: 'व्यतीपात' },
  Variyan: { te: 'వరీయాన్', hi: 'वरीयान' },
  Parigha: { te: 'పరిఘం', hi: 'परिघ' },
  Shiva: { te: 'శివం', hi: 'शिव' },
  Siddha: { te: 'సిద్ధం', hi: 'सिद्ध' },
  Sadhya: { te: 'సాధ్యం', hi: 'साध्य' },
  Shubha: { te: 'శుభం', hi: 'शुभ' },
  Shukla: { te: 'శుక్లం', hi: 'शुक्ल' },
  Brahma: { te: 'బ్రహ్మం', hi: 'ब्रह्म' },
  Indra: { te: 'ఇంద్రం', hi: 'इन्द्र' },
  Vaidhriti: { te: 'వైధృతి', hi: 'वैधृति' },
};

const WEEKDAY_LABELS: Record<string, BiLabel> = {
  Sunday: { te: 'ఆదివారం', hi: 'रविवार' },
  Monday: { te: 'సోమవారం', hi: 'सोमवार' },
  Tuesday: { te: 'మంగళవారం', hi: 'मंगलवार' },
  Wednesday: { te: 'బుధవారం', hi: 'बुधवार' },
  Thursday: { te: 'గురువారం', hi: 'गुरुवार' },
  Friday: { te: 'శుక్రవారం', hi: 'शुक्रवार' },
  Saturday: { te: 'శనివారం', hi: 'शनिवार' },
};

const SIGN_LABELS: Record<string, BiLabel> = {
  Aries: { te: 'మేషం', hi: 'मेष' },
  Taurus: { te: 'వృషభం', hi: 'वृषभ' },
  Gemini: { te: 'మిథునం', hi: 'मिथुन' },
  Cancer: { te: 'కర్కాటకం', hi: 'कर्क' },
  Leo: { te: 'సింహం', hi: 'सिंह' },
  Virgo: { te: 'కన్య', hi: 'कन्या' },
  Libra: { te: 'తుల', hi: 'तुला' },
  Scorpio: { te: 'వృశ్చికం', hi: 'वृश्चिक' },
  Sagittarius: { te: 'ధనుస్సు', hi: 'धनु' },
  Capricorn: { te: 'మకరం', hi: 'मकर' },
  Aquarius: { te: 'కుంభం', hi: 'कुम्भ' },
  Pisces: { te: 'మీనం', hi: 'मीन' },
};

const MONTH_LABELS: Record<string, BiLabel> = {
  Chaitra: { te: 'చైత్రం', hi: 'चैत्र' },
  Vaishakha: { te: 'వైశాఖం', hi: 'वैशाख' },
  Jyeshtha: { te: 'జ్యేష్ఠం', hi: 'ज्येष्ठ' },
  Ashadha: { te: 'ఆషాఢం', hi: 'आषाढ़' },
  Shravana: { te: 'శ్రావణం', hi: 'श्रावण' },
  Bhadrapada: { te: 'భాద్రపదం', hi: 'भाद्रपद' },
  Ashwin: { te: 'ఆశ్వయుజం', hi: 'आश्विन' },
  Kartika: { te: 'కార్తీకం', hi: 'कार्तिक' },
  Margashirsha: { te: 'మార్గశిరం', hi: 'मार्गशीर्ष' },
  Pausha: { te: 'పుష్యం', hi: 'पौष' },
  Magha: { te: 'మాఘం', hi: 'माघ' },
  Phalguna: { te: 'ఫాల్గుణం', hi: 'फाल्गुन' },
};

const UI_LABELS: Record<string, BiLabel> = {
  tithi: { te: 'తిథి', hi: 'तिथि' },
  nakshatra: { te: 'నక్షత్రం', hi: 'नक्षत्र' },
  yoga: { te: 'యోగం', hi: 'योग' },
  karana: { te: 'కరణం', hi: 'करण' },
  sunrise: { te: 'సూర్యోదయం', hi: 'सूर्योदय' },
  sunset: { te: 'సూర్యాస్తమయం', hi: 'सूर्यास्त' },
  moonrise: { te: 'చంద్రోదయం', hi: 'चन्द्रोदय' },
  moonset: { te: 'చంద్రాస్తమయం', hi: 'चन्द्रास्त' },
  rahu_kalam: { te: 'రాహుకాలం', hi: 'राहुकाल' },
  auspicious: { te: 'శుభ ముహూర్తాలు', hi: 'शुभ मुहूर्त' },
  inauspicious: { te: 'అశుభ ముహూర్తాలు', hi: 'अशुभ मुहूर्त' },
  amanta: { te: 'అమాంత మాసం', hi: 'अमान्त मास' },
  purnimanta: { te: 'పూర్ణిమాంత మాసం', hi: 'पूर्णिमान्त मास' },
  paksha: { te: 'పక్షం', hi: 'पक्ष' },
  daily: { te: 'రోజువారీ', hi: 'दैनिक' },
  monthly: { te: 'నెలవారీ క్యాలెండర్', hi: 'मासिक पंचांग' },
  festivals: { te: 'పండుగలు & వ్రతాలు', hi: 'त्योहार व व्रत' },
};

function pick(en: string, dict: Record<string, BiLabel>, lang: PanchangLang): string {
  if (lang === 'EN') return en;
  const entry = dict[en];
  if (!entry) return en;
  return `${en} (${lang === 'TE' ? entry.te : entry.hi})`;
}

export function trWeekday(en: string, lang: PanchangLang): string {
  return pick(en, WEEKDAY_LABELS, lang);
}

export function trNakshatra(en: string, lang: PanchangLang): string {
  return pick(en, NAKSHATRA_LABELS, lang);
}

export function trYoga(en: string, lang: PanchangLang): string {
  return pick(en, YOGA_LABELS, lang);
}

export function trSign(en: string, lang: PanchangLang): string {
  return pick(en, SIGN_LABELS, lang);
}

export function trPaksha(en: string, lang: PanchangLang): string {
  return pick(en, PAKSHA_LABELS, lang);
}

export function trMonth(en: string, lang: PanchangLang): string {
  if (lang === 'EN') return en;
  const isAdhika = en.startsWith('Adhika ');
  const base = isAdhika ? en.slice(7) : en;
  const entry = MONTH_LABELS[base];
  if (!entry) return en;
  const prefix = lang === 'TE' ? 'అధిక ' : 'अधिक ';
  const loc = lang === 'TE' ? entry.te : entry.hi;
  return `${en} (${isAdhika ? prefix : ''}${loc})`;
}

export function trTithi(full: string, lang: PanchangLang): string {
  if (lang === 'EN') return full;
  const parts = full.split(' ');
  if (parts.length === 2) {
    const p = PAKSHA_LABELS[parts[0]];
    const t = TITHI_LABELS[parts[1]];
    if (p && t) {
      return `${full} (${lang === 'TE' ? `${p.te} ${t.te}` : `${p.hi} ${t.hi}`})`;
    }
  }
  return pick(full, TITHI_LABELS, lang);
}

export function trTithiShort(short: string, lang: PanchangLang): string {
  return pick(short, TITHI_LABELS, lang);
}

export function trUi(key: string, en: string, lang: PanchangLang): string {
  if (lang === 'EN') return en;
  const entry = UI_LABELS[key];
  if (!entry) return en;
  return `${en} · ${lang === 'TE' ? entry.te : entry.hi}`;
}
