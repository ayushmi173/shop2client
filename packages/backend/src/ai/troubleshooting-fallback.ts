import type { TroubleshootingGuidance } from './troubleshooting.dto';

/**
 * Safe first steps used when the AI model is rate limited, times out, or its
 * output cannot be used. These steps are written in advance and checked
 * against the same safety rules as model output. They are deliberately
 * generic: no tools, no disassembly, no gas or wiring work.
 */
type FallbackSteps = {
  en: TroubleshootingGuidance;
  hi: TroubleshootingGuidance;
};

const FALLBACK_BY_PROFESSION: Record<string, FallbackSteps> = {
  plumber: {
    en: {
      caution:
        'If water is flowing fast and cannot be stopped, close the main water valve.',
      steps: [
        {
          title: 'Turn the tap fully off',
          detail: 'Close the tap handle completely and see if the leak stops.',
        },
        {
          title: 'Close the nearest valve',
          detail:
            'Find the small shut-off valve below the sink or near the tap and turn it clockwise.',
        },
        {
          title: 'Keep the floor dry',
          detail:
            'Put a bucket under the leak and wipe the floor so no one slips.',
        },
      ],
      followUp: 'If the leak continues, a plumber can check it safely.',
    },
    hi: {
      caution:
        'अगर पानी तेज़ बह रहा है और रुक नहीं रहा, तो मुख्य पानी का वाल्व बंद करें।',
      steps: [
        {
          title: 'नल पूरी तरह बंद करें',
          detail: 'नल का हैंडल पूरा बंद करें और देखें कि लीक रुकता है या नहीं।',
        },
        {
          title: 'पास का वाल्व बंद करें',
          detail:
            'सिंक के नीचे या नल के पास वाल्व ढूँढें और उसे घड़ी की दिशा में घुमाएँ।',
        },
        {
          title: 'फर्श सूखा रखें',
          detail: 'लीक के नीचे बाल्टी रखें और फर्श पोंछें ताकि कोई फिसले नहीं।',
        },
      ],
      followUp: 'अगर लीक रुकता नहीं, तो प्लंबर सुरक्षित तरीके से देख सकता है।',
    },
  },
  electrician: {
    en: {
      caution: 'Do not touch wet switches, sockets, or bare wires.',
      steps: [
        {
          title: 'Switch off at the wall',
          detail: 'Use the normal wall switch for the light or fan.',
        },
        {
          title: 'Check the main switch',
          detail:
            'See if the main switch has tripped, without touching any wires.',
        },
        {
          title: 'Keep the area dry',
          detail: 'Dry your hands and keep water away from the switch area.',
        },
      ],
      followUp: 'If the problem stays, an electrician can check it safely.',
    },
    hi: {
      caution: 'गीले स्विच, सॉकेट या खुले तारों को न छुएँ।',
      steps: [
        {
          title: 'दीवार से स्विच बंद करें',
          detail: 'लाइट या पंखे का सामान्य दीवार स्विच बंद करें।',
        },
        {
          title: 'मुख्य स्विच देखें',
          detail: 'देखें कि मुख्य स्विच गिरा है या नहीं, बिना किसी तार को छुए।',
        },
        {
          title: 'आसपास सूखा रखें',
          detail: 'हाथ सुखाएँ और स्विच के पास पानी न आने दें।',
        },
      ],
      followUp:
        'अगर समस्या रहती है, तो इलेक्ट्रीशियन सुरक्षित तरीके से देख सकता है।',
    },
  },
  'ac-technician': {
    en: {
      caution: 'Do not open the outdoor unit or touch the refrigerant lines.',
      steps: [
        {
          title: 'Check the remote settings',
          detail:
            'Set the mode to cool and keep the temperature below room temperature.',
        },
        {
          title: 'Clean the front filter',
          detail:
            'Take out the front filter, wash it with water, dry it, and put it back.',
        },
        {
          title: 'Keep the outdoor unit clear',
          detail: 'Remove cloth or plants that block the air around it.',
        },
      ],
      followUp:
        'If the AC still does not cool, a technician can check it safely.',
    },
    hi: {
      caution: 'बाहरी यूनिट न खोलें और गैस लाइन को न छुएँ।',
      steps: [
        {
          title: 'रिमोट की सेटिंग देखें',
          detail: 'मोड को कूल पर रखें और तापमान कमरे से कम रखें।',
        },
        {
          title: 'सामने का फिल्टर साफ करें',
          detail: 'सामने का फिल्टर निकालें, पानी से धोएँ, सुखाएँ और फिर लगाएँ।',
        },
        {
          title: 'बाहरी यूनिट के आसपास जगह दें',
          detail: 'उसके आसपास कपड़ा या पौधे हटाएँ ताकि हवा बहे।',
        },
      ],
      followUp:
        'अगर एसी ठंडा नहीं करता, तो तकनीशियन सुरक्षित तरीके से देख सकता है।',
    },
  },
  carpenter: {
    en: {
      caution: null,
      steps: [
        {
          title: 'Find the rubbing spot',
          detail:
            'Move the door or drawer slowly and see where it rubs or sticks.',
        },
        {
          title: 'Check for loose parts',
          detail: 'Gently shake the door or handle to see what feels loose.',
        },
        {
          title: 'Keep the area clear',
          detail:
            'Remove items from the floor near the door so it can move freely.',
        },
      ],
      followUp: 'If it still sticks, a carpenter can fix it safely.',
    },
    hi: {
      caution: null,
      steps: [
        {
          title: 'रगड़ की जगह ढूँढें',
          detail:
            'दरवाज़ा या दराज़ धीरे चलाएँ और देखें कि कहाँ रगड़ता या अटकता है।',
        },
        {
          title: 'ढीले हिस्से देखें',
          detail: 'दरवाज़े या हैंडल को हल्का हिलाकर देखें कि क्या ढीला है।',
        },
        {
          title: 'रास्ता खाली रखें',
          detail: 'दरवाज़े के पास फर्श से सामान हटाएँ ताकि वह खुल सके।',
        },
      ],
      followUp:
        'अगर फिर भी अटकता है, तो बढ़ई सुरक्षित तरीके से ठीक कर सकता है।',
    },
  },
  painter: {
    en: {
      caution: null,
      steps: [
        {
          title: 'Check for damp',
          detail:
            'Look for wet patches. Paint does not stick well on damp walls.',
        },
        {
          title: 'Move and cover things',
          detail:
            'Shift small furniture away and cover it with a cloth before work starts.',
        },
        {
          title: 'Note the colour',
          detail:
            'Write down the shade name or keep a sample so the new paint matches.',
        },
      ],
      followUp: 'A painter can check the wall and suggest the right repair.',
    },
    hi: {
      caution: null,
      steps: [
        {
          title: 'नमी देखें',
          detail:
            'दीवार पर गीले धब्बे देखें। गीली दीवार पर पेंट अच्छे से नहीं टिकता।',
        },
        {
          title: 'सामान हटाएँ और ढकें',
          detail: 'छोटा फर्नीचर हटाएँ और काम शुरू होने से पहले कपड़े से ढकें।',
        },
        {
          title: 'रंग लिख लें',
          detail: 'शेड का नाम लिख लें या नमूना रखें ताकि नया पेंट मिल जाए।',
        },
      ],
      followUp: 'पेंटर दीवार देखकर सही मरम्मत बता सकता है।',
    },
  },
  'home-cleaning': {
    en: {
      caution: null,
      steps: [
        {
          title: 'Clear small items',
          detail: 'Pick up clothes, toys, and loose things from the floor.',
        },
        {
          title: 'Keep valuables safe',
          detail: 'Put cash, jewellery, and papers in a closed room or locker.',
        },
        {
          title: 'Note the problem areas',
          detail:
            'Make a short list of the rooms or stains that need extra care.',
        },
      ],
      followUp: 'A cleaning pro can check the space and plan the work.',
    },
    hi: {
      caution: null,
      steps: [
        {
          title: 'छोटा सामान हटाएँ',
          detail: 'फर्श से कपड़े, खिलौने और छोटी चीज़ें उठा लें।',
        },
        {
          title: 'कीमती सामान सुरक्षित रखें',
          detail: 'नकदी, गहने और कागज़ बंद कमरे या लॉकर में रखें।',
        },
        {
          title: 'जरूरी जगहें लिखें',
          detail:
            'जिन कमरों या दाग पर ज़्यादा ध्यान चाहिए, उनकी छोटी सूची बनाएँ।',
        },
      ],
      followUp: 'सफाई वाला व्यक्ति जगह देखकर काम की योजना बता सकता है।',
    },
  },
  gardener: {
    en: {
      caution: null,
      steps: [
        {
          title: 'Check the soil',
          detail:
            'Put a finger in the soil. Water only if the top layer is dry.',
        },
        {
          title: 'Water in the morning',
          detail: 'Water early so the leaves dry before evening.',
        },
        {
          title: 'Look for pests',
          detail:
            'Check the underside of leaves for small insects or white marks.',
        },
      ],
      followUp: 'A gardener can check the plant and suggest care.',
    },
    hi: {
      caution: null,
      steps: [
        {
          title: 'मिट्टी जाँचें',
          detail: 'मिट्टी में उँगली डालें। पानी तभी दें जब ऊपरी परत सूखी हो।',
        },
        {
          title: 'सुबह पानी दें',
          detail: 'सुबह पानी दें ताकि शाम से पहले पत्ते सूख जाएँ।',
        },
        {
          title: 'कीड़े देखें',
          detail: 'पत्तों के नीचे छोटे कीड़े या सफेद निशान देखें।',
        },
      ],
      followUp: 'माली पौधा देखकर देखभाल बता सकता है।',
    },
  },
  laundry: {
    en: {
      caution: null,
      steps: [
        {
          title: 'Read the care label',
          detail: 'Follow the wash and iron settings printed on the label.',
        },
        {
          title: 'Sort the clothes',
          detail: 'Keep dark and light colours in separate piles.',
        },
        {
          title: 'Point out stains',
          detail: 'Show the stains before washing so they get extra care.',
        },
      ],
      followUp: 'A laundry pro can check the fabric and clean it safely.',
    },
    hi: {
      caution: null,
      steps: [
        {
          title: 'कपड़े का लेबल पढ़ें',
          detail: 'लेबल पर लिखे धोने और इस्त्री की सेटिंग अपनाएँ।',
        },
        {
          title: 'कपड़े अलग करें',
          detail: 'गहरे और हल्के रंग के कपड़े अलग रखें।',
        },
        {
          title: 'दाग दिखाएँ',
          detail: 'धुलाई से पहले दाग दिखाएँ ताकि उन पर ज़्यादा ध्यान दिया जाए।',
        },
      ],
      followUp: 'धोबी कपड़ा देखकर सुरक्षित सफाई बता सकता है।',
    },
  },
  mechanic: {
    en: {
      caution: 'Do not open the engine or touch hot parts.',
      steps: [
        {
          title: 'Note the warning light',
          detail: 'Write down which light is on and when it appears.',
        },
        {
          title: 'Check the tyre pressure',
          detail: 'Check the tyres when they are cold, at a nearby air pump.',
        },
        {
          title: 'Listen for the sound',
          detail: 'Note when the sound or vibration starts, such as braking.',
        },
      ],
      followUp: 'A mechanic can check the vehicle safely.',
    },
    hi: {
      caution: 'इंजन न खोलें और गरम हिस्सों को न छुएँ।',
      steps: [
        {
          title: 'वार्निंग लाइट लिखें',
          detail: 'कौन सी लाइट जल रही है और कब जलती है, यह लिख लें।',
        },
        {
          title: 'टायर का दबाव देखें',
          detail: 'ठंडे टायर का दबाव पास के एयर पंप पर जाँचें।',
        },
        {
          title: 'आवाज़ सुनें',
          detail: 'आवाज़ या कंपन कब शुरू होता है, जैसे ब्रेक लगाते समय, लिखें।',
        },
      ],
      followUp: 'मैकेनिक गाड़ी सुरक्षित तरीके से देख सकता है।',
    },
  },
};

const NOTE_EN =
  'Safe first steps are not available for this problem. A professional can check it safely.';
const NOTE_HI =
  'इस समस्या के लिए सुरक्षित पहले कदम उपलब्ध नहीं हैं। कोई पेशेवर इसे सुरक्षित तरीके से देख सकता है।';

export function fallbackTroubleshooting(
  professionSlug: string | null,
  language?: string,
): TroubleshootingGuidance | null {
  if (!professionSlug) return null;
  const entry = FALLBACK_BY_PROFESSION[professionSlug];
  if (!entry) return null;
  return language === 'hi' ? entry.hi : entry.en;
}

export function troubleshootingUnavailableNote(language?: string): string {
  return language === 'hi' ? NOTE_HI : NOTE_EN;
}
