import { AiIntakeResult } from './ai.dto';

const PROFESSION_TERMS: Record<string, string[]> = {
  plumber: [
    'plumb',
    'tap',
    'faucet',
    'leak',
    'pipe',
    'drain',
    'toilet',
    'flush',
    'water tank',
    'nal',
    'nalka',
    'nali',
    'paani',
    'pani',
    'plumber',
    'नल',
    'टोंटी',
    'पानी',
    'पाइप',
    'नाली',
    'टंकी',
    'लीक',
    'प्लंबर',
  ],
  electrician: [
    'electric',
    'wiring',
    'wire',
    'switch',
    'socket',
    'fan',
    'fan awaaj',
    'fan awaz',
    'fan aawaz',
    'fan noise',
    'fan sound',
    'fan making noise',
    'fan making sound',
    'fan se awaaj',
    'fan se awaz',
    'awaaj kar',
    'awaz kar',
    'light',
    'power cut',
    'short circuit',
    'bijli',
    'current',
    ' तार',
    'बिजली',
    'तार',
    'स्विच',
    'पंखा',
    'पंखे की आवाज',
    'पंखे की आवाज़',
    'पंखा आवाज',
    'पंखा आवाज़',
    'पंखे से आवाज',
    'पंखे से आवाज़',
    'लाइट',
    'करंट',
    'इलेक्ट्रीशियन',
  ],
  carpenter: [
    'carpenter',
    'furniture',
    'wood',
    'door',
    'cupboard',
    'wardrobe',
    'bed',
    'table',
    'lakdi',
    'darwaza',
    'almari',
    'बढ़ई',
    'लकड़ी',
    'दरवाजा',
    'अलमारी',
    'फर्नीचर',
  ],
  painter: [
    'painter',
    'painting',
    'paint',
    'wall colour',
    'wall color',
    'putty',
    'rangai',
    'रंग',
    'पेंट',
    'पेंटिंग',
    'दीवार',
  ],
  mechanic: [
    'mechanic',
    'car repair',
    'bike repair',
    'scooter',
    'engine',
    'puncture',
    'vehicle',
    'gaadi',
    'गाड़ी',
    'मोटरसाइकिल',
    'मैकेनिक',
  ],
  maid: [
    'maid',
    'house help',
    'cleaning',
    'cleaner',
    'safai',
    'jhadu',
    'pocha',
    'कामवाली',
    'सफाई',
    'झाड़ू',
    'पोछा',
  ],
  cook: [
    'cook',
    'cooking',
    'chef',
    'khana banana',
    'रसोइया',
    'खाना बनाना',
    'कुक',
  ],
  milkman: ['milk delivery', 'milkman', 'doodh wala', 'दूधवाला', 'दूध'],
  'garbage-collector': [
    'garbage',
    'waste collection',
    'kachra',
    'कचरा',
    'कूड़ा',
  ],
  laundry: [
    'laundry',
    'dhobi',
    'ironing',
    'dry cleaning',
    'कपड़े धोना',
    'धोबी',
    'इस्त्री',
  ],
  gardener: [
    'gardener',
    'garden',
    'lawn',
    'plants',
    'maali',
    'माली',
    'बगीचा',
    'पौधे',
  ],
  'ac-technician': [
    'ac technician',
    'air conditioner',
    'air conditioning',
    'ac repair',
    'cooling',
    'split ac',
    'एसी',
    'एयर कंडीशनर',
    'कूलिंग',
  ],
  driver: [
    'driver',
    'driving',
    'chauffeur',
    'driver chahiye',
    'ड्राइवर',
    'गाड़ी चलाना',
  ],
  'security-guard': [
    'security guard',
    'watchman',
    'guard',
    'चौकीदार',
    'सुरक्षा गार्ड',
  ],
  tutor: [
    'tutor',
    'tuition',
    'teacher',
    'homework',
    'padhai',
    'ट्यूटर',
    'ट्यूशन',
    'पढ़ाई',
  ],
};

const EMERGENCY_TERMS = [
  'gas leak',
  'smell of gas',
  'gas smell',
  'gas ki smell',
  'gas ki gandh',
  'गैस लीक',
  'गैस की गंध',
  'house is on fire',
  'आग लगी',
  'आग लग गई',
  'electric shock',
  'getting shocked',
  'करंट लग',
  'live wire',
  'खुला तार',
  'wire is sparking',
  'sparking wire',
  'चिंगारी निकल',
  'smoke from wire',
];

const URGENT_TERMS = [
  'urgent',
  'emergency',
  'asap',
  'right now',
  'immediately',
  'flooding',
  'water everywhere',
  'abhi',
  'jaldi',
  'bahut zaroori',
  'तुरंत',
  'अभी',
  'बहुत जरूरी',
  'पानी भर',
];

const normalize = (text: string) =>
  text
    .toLocaleLowerCase()
    .normalize('NFKC')
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const hasTerm = (text: string, term: string) => {
  const normalizedTerm = normalize(term);
  if (normalizedTerm.length <= 3) {
    return new RegExp(
      `(^|\\s)${normalizedTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|\\s)`,
      'u',
    ).test(text);
  }
  return text.includes(normalizedTerm);
};

export function classifyIntake(
  rawText: string,
  professions: Array<{ slug: string; name: string }>,
  language?: string,
): AiIntakeResult {
  const text = normalize(rawText);
  const ranked = professions
    .map((profession) => {
      const terms = [
        ...(PROFESSION_TERMS[profession.slug] ?? []),
        profession.name,
        profession.slug.replace(/-/g, ' '),
      ];
      const matches = terms.filter((term) => hasTerm(text, term));
      const score = matches.reduce(
        (sum, term) => sum + (normalize(term).length > 3 ? 2 : 1),
        0,
      );
      return { profession, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  const emergency = EMERGENCY_TERMS.some((term) => hasTerm(text, term));
  const urgent = URGENT_TERMS.some((term) => hasTerm(text, term));
  const chosen = ranked[0];
  const isAmbiguous =
    !chosen ||
    chosen.score < 2 ||
    (ranked[1] != null && ranked[1].score === chosen.score);
  const professionSlug = isAmbiguous ? null : chosen.profession.slug;
  const urgency = emergency ? 'EMERGENCY' : urgent ? 'URGENT' : 'NORMAL';
  const confidenceBand =
    !chosen || isAmbiguous ? 'LOW' : chosen.score >= 4 ? 'HIGH' : 'MEDIUM';
  const questions =
    professionSlug === null
      ? [
          language === 'hi'
            ? 'आपको किस सेवा की आवश्यकता है, या घर का कौन सा हिस्सा प्रभावित है?'
            : 'Which service do you think you need, or what part of the home is affected?',
        ]
      : [];

  return {
    professionSlug,
    confidenceBand,
    summary: rawText.trim().slice(0, 240),
    urgency,
    questions,
  };
}

export function scrubPersonalData(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, '[email]')
    .replace(/(?:\+?\d[\d\s().-]{7,}\d)/g, '[phone]')
    .replace(/\b\d{6,}\b/g, '[number]');
}
