export interface HeritageEntry {
  title: string;
  subtitle?: string;
  region?: string;
  summary: string;
  highlights?: string[];
}

export const VRAT_KATHAS: HeritageEntry[] = [
  {
    title: 'Ekadashi Vrat Katha (Overview)',
    subtitle: 'Observed twice every lunar month (Shukla & Krishna Ekadashi)',
    summary:
      'Ekadashi honors Lord Vishnu as the preserver of cosmic order. Classical Puranas narrate how each of the 24 annual Ekadashis carries a distinct name and teaching—centered on restraint in food, truthfulness, charity, and remembrance. Fasting concludes with Parana on Dwadashi after sunrise during the prescribed window.',
    highlights: ['Focus: devotion, sattvic diet, charity, evening lamp', 'Note: Vaishnava / ISKCON traditions avoid Dashami-viddha at Arunodaya'],
  },
  {
    title: 'Pradosham Vrat Katha',
    subtitle: 'Trayodashi twilight (~1.5 hours around local sunset)',
    summary:
      'Pradosham recalls Lord Shiva stabilizing the universe after the churning of the cosmic ocean (Samudra Manthan). Devotees offer bilva leaves, water, and lamps to Shiva and Parvati during the evening twilight. Soma (Monday), Bhauma (Tuesday), and Shani (Saturday) Pradoshams hold special significance.',
  },
  {
    title: 'Sankashti Chaturthi Katha',
    subtitle: 'Krishna Paksha Chaturthi — moonrise observance',
    summary:
      'Dedicated to Lord Ganesha as the remover of obstacles, Sankashti is observed until local moonrise. After offering arghya and durva grass, devotees break the fast. When Sankashti falls on a Tuesday, it is revered as Angarki Sankashti Chaturthi.',
  },
  {
    title: 'Satyanarayana Vrat Katha',
    subtitle: 'Purnima evening worship of Lord Vishnu',
    summary:
      'Traditionally recited in family gatherings on full moon evenings or auspicious milestones, the five-chapter Satyanarayana Katha emphasizes keeping one’s promises, humility, gratitude, and sharing prasad equally with neighbors and guests.',
  },
  {
    title: 'Maha Shivaratri & Masik Shivaratri',
    subtitle: 'Krishna Paksha Chaturdashi — Nishita Kaal vigil',
    summary:
      'Observed on the fourteenth night of every waning moon, culminating in the annual Maha Shivaratri in Phalguna (Magha Amanta). Devotees keep a peaceful night vigil with abhishekam and mantra contemplation symbolizing stillness of mind.',
  },
  {
    title: 'Karwa Chauth Vrat',
    subtitle: 'Kartika Krishna Chaturthi (Purnimanta)',
    summary:
      'A dawn-to-moonrise fast observed across North India for the health and longevity of a spouse. Devotees listen to the traditional story of Veeravati in the afternoon and offer water arghya to the rising moon through a sieve.',
  },
  {
    title: 'Somvar (Monday) Vrat',
    subtitle: 'Weekly observance honoring Lord Shiva & Chandra',
    summary:
      'Observed on Mondays—especially during Shravana—seeking emotional balance, clarity, and peaceful family life. Simple offerings of water, raw milk, white flowers, and silent contemplation are customary.',
  },
];

export const DASHAVATARA: HeritageEntry[] = [
  { title: '1. Matsya (The Fish)', subtitle: 'Satya Yuga', summary: 'Rescued sacred knowledge (Vedas) and the lineage of life during the primordial flood.' },
  { title: '2. Kurma (The Tortoise)', subtitle: 'Satya Yuga', summary: 'Supported Mount Mandara during Samudra Manthan (the churning of the ocean of milk) to reveal timeless wisdom and nectar.' },
  { title: '3. Varaha (The Boar)', subtitle: 'Satya Yuga', summary: 'Lifted Bhudevi (the Earth) from cosmic depths and restored balance.' },
  { title: '4. Narasimha (Half-Lion, Half-Human)', subtitle: 'Satya Yuga', summary: 'Protected young devotee Prahlada, symbolizing courage, integrity, and divine protection beyond fixed boundaries.' },
  { title: '5. Vamana (The Dwarf Sage)', subtitle: 'Treta Yuga', summary: 'Humbled King Mahabali’s pride while honoring his generosity through three cosmic steps (Trivikrama).' },
  { title: '6. Parashurama', subtitle: 'Treta Yuga', summary: 'Sixth avatar, warrior-sage devoted to restoring restraint and dharma against abuse of power.' },
  { title: '7. Sri Rama', subtitle: 'Treta Yuga', summary: 'Ideal king of Ayodhya (Maryada Purushottama), exemplifying duty, compassion, truth, and righteous governance.' },
  { title: '8. Sri Krishna', subtitle: 'Dvapara Yuga', summary: 'Teacher of the Bhagavad Gita at Kurukshetra, uniting devotion (bhakti), knowledge (jnana), and selfless action (karma).' },
  { title: '9. Buddha / Balarama', subtitle: 'Regional tradition varies', summary: 'Honored across traditions for ahimsa (non-violence), awakening, and steadfast strength.' },
  { title: '10. Kalki', subtitle: 'End of Kali Yuga', summary: 'Foretold future incarnation representing eventual renewal of dharma and clarity.' },
];

export const NAVDURGA: HeritageEntry[] = [
  { title: 'Day 1 · Shailaputri', subtitle: 'Daughter of the Mountain (Root / Grounding)', summary: 'Worshipped on Pratipada with pure ghee offerings; embodies steadiness, humility, and new beginnings.' },
  { title: 'Day 2 · Brahmacharini', subtitle: 'The Ascetic Student (Discipline & Patience)', summary: 'Worshipped on Dwitiya; symbolizes devotion, tapasya, and steady inner resolve.' },
  { title: 'Day 3 · Chandraghanta', subtitle: 'Bell-Shaped Crescent (Courage & Grace)', summary: 'Worshipped on Tritiya; represents quiet bravery, alertness, and serenity amid challenges.' },
  { title: 'Day 4 · Kushmanda', subtitle: 'Creator of Cosmic Warmth (Vitality)', summary: 'Worshipped on Chaturthi; associated with radiance, health, and creative energy.' },
  { title: 'Day 5 · Skandamata', subtitle: 'Mother of Skanda (Nurturing Wisdom)', summary: 'Worshipped on Panchami; honors protective care, family harmony, and focused intellect.' },
  { title: 'Day 6 · Katyayani', subtitle: 'Fierce Protector (Decisive Action)', summary: 'Worshipped on Shashthi; revered for overcoming inertia, fear, and obstacles.' },
  { title: 'Day 7 · Kalaratri', subtitle: 'Dark Night of Transformation (Fearlessness)', summary: 'Worshipped on Saptami; clears illusion and negativity to make space for peace.' },
  { title: 'Day 8 · Mahagauri', subtitle: 'Pure Radiance (Clarity & Compassion)', summary: 'Worshipped on Maha Ashtami; honors forgiveness, inner purity, and renewal (Kanya Pujan).' },
  { title: 'Day 9 · Siddhidatri', subtitle: 'Giver of Accomplishment (Fulfillment)', summary: 'Worshipped on Maha Navami; brings balanced wisdom and completion of the nine-night sadhana.' },
];

export const PUJA_VIDHIS: HeritageEntry[] = [
  {
    title: 'Everyday Home Panchopachara Puja',
    subtitle: '5 essential offerings (10 minutes)',
    summary: 'Clean the altar, light a diya, sit calmly, take a brief sankalpa (date, place, intention), and offer five symbolic elements: Gandha (sandalwood/kumkum), Pushpa (flowers), Dhoopa (incense), Deepa (lamp), and Naivedya (fruit/prasad), concluding with Aarti and silent gratitude.',
  },
  {
    title: 'Ganesha Puja Vidhi',
    subtitle: 'Performed before any new beginning or festival',
    summary: 'Place an idol or supari on a clean cloth, meditate with Vakratunda Mahakaya, offer kumkum, durva grass, marigold/red flowers, and modak or jaggery prasad, then recite Ganesha Aarti.',
  },
  {
    title: 'Lakshmi Puja Vidhi (Diwali / Friday)',
    subtitle: 'Evening Pradosha / Sthira Lagna observance',
    summary: 'Clean and illuminate the home entrance and ledger desk, install a Kalasha and Lakshmi-Ganesha images, draw a small swastika or lotus, offer lotus/yellow flowers, kheer or sweets, and conclude with gentle lamps and family prayers.',
  },
  {
    title: 'Navratri Ghatasthapana Vidhi',
    subtitle: 'Chaitra & Sharad Shukla Pratipada morning',
    summary: 'Sow barley grains in a clean earthen vessel, place a water-filled Kalasha adorned with mango leaves and coconut, invoke Maa Durga and Ganesha, and maintain the lamp morning and evening for nine days.',
  },
  {
    title: 'Shiva Abhishekam Vidhi',
    subtitle: 'Monday, Pradosham & Shivaratri',
    summary: 'Offer clean water (optionally milk, curd, honey in moderation) gently over the Shiva Linga with Om Namah Shivaya, apply bhasma/sandalwood tripundra, offer unbroken bilva leaves, and sit quietly in reflection.',
  },
];

export const HINDU_DEITIES: HeritageEntry[] = [
  { title: 'Brahma, Vishnu & Shiva (Trimurti)', summary: 'Creation, preservation, and transformation—representing the recurring cosmic cycle of birth, sustenance, and renewal.' },
  { title: 'Lord Ganesha', summary: 'First-worshipped deity of wisdom, auspicious beginnings, and obstacle removal.' },
  { title: 'Maa Durga, Lakshmi & Saraswati (Tridevi)', summary: 'Strength/protection (Durga), abundance/grace (Lakshmi), and knowledge/arts/speech (Saraswati).' },
  { title: 'Lord Hanuman', summary: 'Embodiment of selfless service (seva), courage, strength, and steadfast devotion to Sri Rama.' },
  { title: 'Lord Kartikeya (Murugan / Skanda)', summary: 'Commander of the devas; honored for discipline, sharp intellect, and victorious perseverance.' },
  { title: 'Surya Narayana & Navagraha', summary: 'The Sun as visible source of life energy, framed alongside the nine classical planetary forces (Surya, Chandra, Mangala, Budha, Guru, Shukra, Shani, Rahu, Ketu).' },
];

export const REGIONAL_DEITIES: HeritageEntry[] = [
  { title: 'Sri Venkateswara (Balaji)', region: 'Andhra Pradesh / Telangana', summary: 'Presiding deity of Tirumala Tirupati, widely revered across South India and globally as the bestower of grace in Kali Yuga.' },
  { title: 'Lord Jagannath', region: 'Odisha & Eastern India', summary: 'Lord of the Universe worshipped alongside Balabhadra and Subhadra in Puri; famous for the annual Rath Yatra.' },
  { title: 'Mata Vaishno Devi', region: 'Jammu & Kashmir (Katra)', summary: 'Revered Trikuta hill shrine uniting Maha Kali, Maha Lakshmi, and Maha Saraswati; central pilgrimage of Jammu & Rajouri households.' },
  { title: 'Lord Ayyappa', region: 'Kerala (Sabarimala)', summary: 'Honored through the disciplined 41-day Mandala vratham, simplicity, equality, and winter pilgrimage.' },
  { title: 'Lord Murugan (Arupadai Veedu)', region: 'Tamil Nadu', summary: 'Celebrated across six sacred abodes with Thaipusam, Panguni Uthiram, and Skanda Sashti.' },
  { title: 'Meenakshi Sundareswarar', region: 'Madurai, Tamil Nadu', summary: 'Twin presiding deities of Madurai symbolizing harmony of power and stillness.' },
  { title: 'Khandoba & Vitthala', region: 'Maharashtra / Karnataka', summary: 'Beloved folk and Bhakti traditions centered at Jejuri and Pandharpur (Warkari pilgrimage).' },
  { title: 'Maa Kamakhya', region: 'Assam', summary: 'Historic Shakti Peetha overlooking the Brahmaputra, celebrated during Ambubachi Mela.' },
  { title: 'Banke Bihari', region: 'Vrindavan / Braj', summary: 'Playful, compassionate form of Sri Krishna beloved across North Indian Pushtimarg and Gaudiya traditions.' },
];

export const GURUS_AND_SAINTS: HeritageEntry[] = [
  { title: 'Adi Shankaracharya', subtitle: '8th c. CE', summary: 'Consolidated Advaita Vedanta and established the four cardinal Mathas at Sringeri, Dwarka, Puri, and Joshimath.' },
  { title: 'Ramanujacharya', subtitle: '1017–1137 CE', summary: 'Exponent of Vishishtadvaita Vedanta and champion of inclusive temple devotion.' },
  { title: 'Madhvacharya', subtitle: '1238–1317 CE', summary: 'Founder of Dvaita Vedanta at Udupi, emphasizing humble, joyful devotion.' },
  { title: 'Guru Nanak Dev Ji', subtitle: '1469–1539 CE', summary: 'Founder of Sikhism teaching Ik Onkar (One Creator), honest living, contemplation, and selfless sharing (seva).' },
  { title: 'Sant Kabir & Goswami Tulsidas', subtitle: '15th–16th c. CE', summary: 'Poet-saints whose Dohas and Ramcharitmanas brought ethical wisdom and devotion into everyday Indian homes.' },
  { title: 'Sant Mirabai & Sant Tukaram', subtitle: '16th–17th c. CE', summary: 'Bhakti luminaries whose timeless bhajans and abhangas express fearless devotion and compassion.' },
  { title: 'Basavanna & Saint Thyagaraja', subtitle: '12th c. / 1767–1847', summary: 'Vachana reformer upholding dignity of labor (Kayaka) and Carnatic composer-saint celebrating devotion through music.' },
  { title: 'Sri Ramakrishna & Swami Vivekananda', subtitle: '19th c. CE', summary: 'Modern spiritual teachers uniting harmony of faiths, inner discipline, and practical service to humanity.' },
];

export const PILGRIM_PLACES: HeritageEntry[] = [
  { title: 'Char Dham', region: 'India (4 Cardinal Directions)', summary: 'Badrinath (North), Dwarka (West), Puri Jagannath (East), and Rameswaram (South) — uniting the sacred geography of India.' },
  { title: '12 Jyotirlingas', region: 'Pan-India Shiva Shrines', summary: 'Somnath, Mallikarjuna, Mahakaleshwar, Omkareshwar, Kedarnath, Bhimashankar, Kashi Vishwanath, Trimbakeshwar, Vaidyanath, Nageshwar, Rameswaram, and Grishneshwar.' },
  { title: 'Sapta Puri (7 Sacred Cities)', region: 'Pan-India', summary: 'Ayodhya, Mathura, Haridwar (Maya), Varanasi (Kashi), Kanchipuram, Ujjain (Avantika), and Dwarka.' },
  { title: 'Mata Vaishno Devi & Amarnath', region: 'Jammu & Kashmir', summary: 'Major Himalayan pilgrimages cherished by Jammu, Rajouri, Kashmiri, and pan-India devotees.' },
  { title: 'Tirupati, Sabarimala & Madurai', region: 'South India', summary: 'Major temple centers preserving classical Agama rituals, architecture, and daily Panchangam traditions.' },
  { title: 'Shakti Peethas (Overview)', region: 'South Asia', summary: 'Revered shrines dedicated to the Divine Feminine across India, Nepal, and Bangladesh, including Kamakhya, Kalighat, Vaishno Devi, Jwala Ji, and Kanchipuram.' },
];
