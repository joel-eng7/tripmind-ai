import type { LocalPhrase } from '../types/trip'

export const LOCAL_PHRASES_BY_COUNTRY: Record<
  string,
  { language: string; emergencyNumber: string; emergencySource: string; embassyNote: string; phrases: LocalPhrase[] }
> = {
  italy: {
    language: 'Italian',
    emergencyNumber: '112 (EU Universal Emergency), 118 (Medical), 113 (Police)',
    emergencySource: 'Verified European Emergency Standards (112 EU)',
    embassyNote: 'Contact your country’s Embassy or Consulate in Rome (Via Veneto / Parioli) or Consulate in Milan.',
    phrases: [
      { phrase: 'Dov’è la stazione?', pronunciation: 'doh-veh lah stah-tsyoh-neh', meaning: 'Where is the station?', context: 'Transit' },
      { phrase: 'Quanto costa?', pronunciation: 'kwan-toh koh-stah', meaning: 'How much does this cost?', context: 'Shopping & Dining' },
      { phrase: 'Il conto, per favore.', pronunciation: 'eel kohn-toh pehr fah-voh-reh', meaning: 'The bill, please.', context: 'Restaurants' },
      { phrase: 'Ho bisogno di un medico.', pronunciation: 'oh bee-zoh-nyoh dee oon meh-dee-koh', meaning: 'I need a doctor.', context: 'Emergency' },
      { phrase: 'Parla inglese?', pronunciation: 'par-lah een-gleh-zeh', meaning: 'Do you speak English?', context: 'General' },
      { phrase: 'Può portarmi a questo indirizzo?', pronunciation: 'pwoh por-tar-mee ah kweh-stoh een-dee-reet-soh', meaning: 'Can you take me to this address?', context: 'Taxi' },
    ],
  },
  japan: {
    language: 'Japanese',
    emergencyNumber: '110 (Police), 119 (Fire / Ambulance)',
    emergencySource: 'Verified National Police Agency & FDMA Japan',
    embassyNote: 'Embassies are concentrated around Minato-ku (Akasaka / Roppongi / Hiroo) in Tokyo.',
    phrases: [
      { phrase: 'Sumimasen, eki wa doko desu ka?', pronunciation: 'soo-mee-mah-sen, eh-kee wah doh-koh dess kah', meaning: 'Excuse me, where is the station?', context: 'Transit' },
      { phrase: 'Ikura desu ka?', pronunciation: 'ee-koo-rah dess kah', meaning: 'How much is it?', context: 'Shopping' },
      { phrase: 'Okaikei onegaishimasu.', pronunciation: 'oh-kai-kay oh-neh-gai-shee-mahss', meaning: 'Check/bill please.', context: 'Dining' },
      { phrase: 'Tasukete kudasai / Kyuukyuusha!', pronunciation: 'tah-soo-keh-teh koo-dah-sai / kyuu-kyuu-shah', meaning: 'Please help / Ambulance!', context: 'Emergency' },
      { phrase: 'Kono juusho made onegaishimasu.', pronunciation: 'koh-noh juu-shoh mah-deh oh-neh-gai-shee-mahss', meaning: 'Please take me to this address.', context: 'Taxi' },
      { phrase: 'Eigo wa hanasemasu ka?', pronunciation: 'eh-goh wah hah-nah-seh-mahss kah', meaning: 'Do you speak English?', context: 'General' },
    ],
  },
  france: {
    language: 'French',
    emergencyNumber: '112 (EU Universal), 15 (SAMU Medical), 17 (Police)',
    emergencySource: 'Verified French Interior & Health Emergency Baseline',
    embassyNote: 'Most national embassies in Paris sit in the 8th, 7th, or 16th arrondissements.',
    phrases: [
      { phrase: 'Où est la gare / le métro ?', pronunciation: 'oo eh lah gar / luh meh-troh', meaning: 'Where is the train / metro station?', context: 'Transit' },
      { phrase: 'L’addition, s’il vous plaît.', pronunciation: 'lah-dee-syon seel voo pleh', meaning: 'The bill, please.', context: 'Dining' },
      { phrase: 'Appelez une ambulance, s’il vous plaît.', pronunciation: 'ah-play oon ohm-byoo-lahns', meaning: 'Please call an ambulance.', context: 'Emergency' },
      { phrase: 'Parlez-vous anglais ?', pronunciation: 'par-lay voo ahn-gleh', meaning: 'Do you speak English?', context: 'General' },
      { phrase: 'Pouvez-vous m’emmener à cette adresse ?', pronunciation: 'poo-vay voo mahm-nay ah set ah-dress', meaning: 'Can you take me to this address?', context: 'Taxi' },
    ],
  },
  uae: {
    language: 'Arabic (English widely spoken)',
    emergencyNumber: '999 (Police), 998 (Ambulance), 997 (Fire)',
    emergencySource: 'Verified UAE Ministry of Interior Standards',
    embassyNote: 'Embassies are primarily located in Abu Dhabi (Diplomatic Area) with Consulates General in Dubai (Bur Dubai / Al Seef).',
    phrases: [
      { phrase: 'Kam hatha? (بكم هذا؟)', pronunciation: 'kam haa-thaa', meaning: 'How much is this?', context: 'Shopping' },
      { phrase: 'Ayna al-mahatta? (أين المحطة؟)', pronunciation: 'ay-na al-ma-hat-ta', meaning: 'Where is the station?', context: 'Transit' },
      { phrase: 'Al-hisab min fadlak. (الحساب من فضلك)', pronunciation: 'al-hee-saab min fad-lak', meaning: 'The bill, please.', context: 'Dining' },
      { phrase: 'Shukran jazeelan. (شكراً جزيلاً)', pronunciation: 'shook-ran ja-zee-lan', meaning: 'Thank you very much.', context: 'General' },
    ],
  },
  thailand: {
    language: 'Thai',
    emergencyNumber: '191 (Police), 1669 (Medical Emergency), 1155 (Tourist Police)',
    emergencySource: 'Verified Thai Emergency & Tourist Police Lines',
    embassyNote: 'Most Embassies in Bangkok are located along Wireless Road (Witthayu) and Sathorn.',
    phrases: [
      { phrase: 'Sathani rot-fai yu thi nai?', pronunciation: 'sa-taa-nee rot-fai yoo tee nai', meaning: 'Where is the train station?', context: 'Transit' },
      { phrase: 'Thao-rai khrap / kha?', pronunciation: 'tao-rai krap / kaa', meaning: 'How much?', context: 'Markets' },
      { phrase: 'Mai phet khrap / kha.', pronunciation: 'mai pet krap / kaa', meaning: 'Not spicy, please.', context: 'Food' },
      { phrase: 'Chuey duay!', pronunciation: 'choo-ay doo-ay', meaning: 'Help!', context: 'Emergency' },
    ],
  },
  india: {
    language: 'Hindi / Regional (English widely understood in cities)',
    emergencyNumber: '112 (All-in-One National Emergency), 100 (Police), 108 (Ambulance)',
    emergencySource: 'Verified Government of India ERSS-112 Standard',
    embassyNote: 'Foreign Embassies are centered in Chanakyapuri, New Delhi, with Consulates in Mumbai, Chennai & Bengaluru.',
    phrases: [
      { phrase: 'Yeh jagah kahan hai?', pronunciation: 'yeh ja-gah ka-haan hai', meaning: 'Where is this place?', context: 'Directions' },
      { phrase: 'Kitne paise hue?', pronunciation: 'kit-neh pai-seh hu-eh', meaning: 'How much does it cost?', context: 'Shopping' },
      { phrase: 'Kripya mujhe is pate par le chaliye.', pronunciation: 'krip-yaa muj-heh is pa-teh par leh cha-li-yeh', meaning: 'Please take me to this address.', context: 'Taxi / Auto' },
      { phrase: 'Madad kijiye!', pronunciation: 'ma-dad kee-ji-yeh', meaning: 'Please help!', context: 'Emergency' },
    ],
  },
  uk: {
    language: 'English',
    emergencyNumber: '999 or 112 (Police, Ambulance, Fire), 111 (Non-emergency NHS)',
    emergencySource: 'Verified UK Emergency Services Standard',
    embassyNote: 'High Commissions and Embassies in London cluster in Belgravia, Mayfair, and Nine Elms.',
    phrases: [
      { phrase: 'Where is the nearest Underground / National Rail station?', pronunciation: 'English', meaning: 'Ask station staff or locals for Tube/Rail access', context: 'Transit' },
      { phrase: 'Could we have the bill, please?', pronunciation: 'English', meaning: 'Standard polite dining check request', context: 'Dining' },
    ],
  },
  singapore: {
    language: 'English / Mandarin / Malay / Tamil',
    emergencyNumber: '999 (Police), 995 (Fire & Ambulance)',
    emergencySource: 'Verified Singapore Police Force & SCDF Lines',
    embassyNote: 'Embassies are concentrated along Tanglin Road and Napier Road near Orchard.',
    phrases: [
      { phrase: 'Where is the nearest MRT exit?', pronunciation: 'English', meaning: 'English is primary across all transit & hawker centres', context: 'Transit' },
      { phrase: 'Dabao (打包) — takeaway, please', pronunciation: 'daa-bow', meaning: 'Pack food to go at hawker stalls', context: 'Hawker Centres' },
    ],
  },
  usa: {
    language: 'English',
    emergencyNumber: '911 (Police, Ambulance, Fire)',
    emergencySource: 'Verified US 911 Public Safety Standard',
    embassyNote: 'Embassies are in Washington D.C.; UN Missions and Consulates General are in Midtown Manhattan, NYC.',
    phrases: [
      { phrase: 'Which subway line goes uptown / downtown?', pronunciation: 'English', meaning: 'Clarify Express vs Local platforms in NYC', context: 'Transit' },
      { phrase: 'Check, please.', pronunciation: 'English', meaning: 'Standard restaurant check request (tipping 18–20% customary)', context: 'Dining' },
    ],
  },
  indonesia: {
    language: 'Indonesian (Bahasa Indonesia)',
    emergencyNumber: '112 (Unified Emergency), 110 (Police), 118 (Ambulance)',
    emergencySource: 'Verified Indonesia National Emergency Baseline',
    embassyNote: 'Embassies sit in Jakarta (Kuningan/Menteng); several countries keep Honorary Consulates in Denpasar/Sanur, Bali.',
    phrases: [
      { phrase: 'Berapa harganya?', pronunciation: 'be-rah-pah har-gah-nya', meaning: 'How much does this cost?', context: 'Markets' },
      { phrase: 'Tolong antarkan ke alamat ini.', pronunciation: 'toh-long ahn-tar-kan ke ah-lah-mat ee-nee', meaning: 'Please take me to this address.', context: 'Taxi' },
      { phrase: 'Tolong! Panggil ambulans.', pronunciation: 'toh-long pahng-gil ahm-boo-lahns', meaning: 'Help! Call an ambulance.', context: 'Emergency' },
    ],
  },
}

export function getOfflinePhrasesForCountry(countryIdOrName: string) {
  const key = countryIdOrName.trim().toLowerCase()
  if (LOCAL_PHRASES_BY_COUNTRY[key]) return LOCAL_PHRASES_BY_COUNTRY[key]
  if (key.includes('united states') || key === 'us') return LOCAL_PHRASES_BY_COUNTRY.usa
  if (key.includes('united kingdom') || key === 'gb') return LOCAL_PHRASES_BY_COUNTRY.uk
  if (key.includes('united arab') || key === 'ae' || key.includes('dubai')) return LOCAL_PHRASES_BY_COUNTRY.uae
  if (key.includes('bali')) return LOCAL_PHRASES_BY_COUNTRY.indonesia
  return {
    language: 'English + Local Phrasebook',
    emergencyNumber: '112 (International GSM) / Check local municipal police/medical line once connected',
    emergencySource: 'International GSM Standard (verify local municipal dispatch number)',
    embassyNote: 'Verify your embassy/consulate street address offline in My Documents before departure.',
    phrases: LOCAL_PHRASES_BY_COUNTRY.uk.phrases,
  }
}
