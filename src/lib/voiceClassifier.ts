export type VoiceGender = "female" | "male" | "neutral";

export interface NeuralVoiceOption {
  id: string;
  name: string;
  subtitle: string;
  gender: "female" | "male";
  lang: string;
  countryCode: string;
  countryFlag: string;
  countryName: string;
  countryShortName: string;
  countryBadge: string;
  countryPillLabel: string;
  isDefault?: boolean;
}

export const DEFAULT_NEURAL_VOICE_ID = "en-GB-SoniaNeural";

export const NEURAL_VOICE_CATALOG: NeuralVoiceOption[] = [
  // United Kingdom
  {
    id: "en-GB-SoniaNeural",
    name: "Sonia",
    subtitle: "Warm · Storytelling",
    gender: "female",
    lang: "en-GB",
    countryCode: "GB",
    countryFlag: "🇬🇧",
    countryName: "United Kingdom",
    countryShortName: "UK",
    countryBadge: "🇬🇧 United Kingdom",
    countryPillLabel: "🇬🇧 UK",
    isDefault: true,
  },
  {
    id: "en-GB-LibbyNeural",
    name: "Libby",
    subtitle: "Clear · Expressive",
    gender: "female",
    lang: "en-GB",
    countryCode: "GB",
    countryFlag: "🇬🇧",
    countryName: "United Kingdom",
    countryShortName: "UK",
    countryBadge: "🇬🇧 United Kingdom",
    countryPillLabel: "🇬🇧 UK",
  },
  {
    id: "en-GB-MaisieNeural",
    name: "Maisie",
    subtitle: "Bright · Crisp",
    gender: "female",
    lang: "en-GB",
    countryCode: "GB",
    countryFlag: "🇬🇧",
    countryName: "United Kingdom",
    countryShortName: "UK",
    countryBadge: "🇬🇧 United Kingdom",
    countryPillLabel: "🇬🇧 UK",
  },
  {
    id: "en-GB-RyanNeural",
    name: "Ryan",
    subtitle: "Smooth · Narrative",
    gender: "male",
    lang: "en-GB",
    countryCode: "GB",
    countryFlag: "🇬🇧",
    countryName: "United Kingdom",
    countryShortName: "UK",
    countryBadge: "🇬🇧 United Kingdom",
    countryPillLabel: "🇬🇧 UK",
  },
  {
    id: "en-GB-ThomasNeural",
    name: "Thomas",
    subtitle: "Calm · Warm",
    gender: "male",
    lang: "en-GB",
    countryCode: "GB",
    countryFlag: "🇬🇧",
    countryName: "United Kingdom",
    countryShortName: "UK",
    countryBadge: "🇬🇧 United Kingdom",
    countryPillLabel: "🇬🇧 UK",
  },

  // United States
  {
    id: "en-US-AriaNeural",
    name: "Aria",
    subtitle: "Expressive · Storytelling",
    gender: "female",
    lang: "en-US",
    countryCode: "US",
    countryFlag: "🇺🇸",
    countryName: "United States",
    countryShortName: "US",
    countryBadge: "🇺🇸 United States",
    countryPillLabel: "🇺🇸 US",
  },
  {
    id: "en-US-JennyNeural",
    name: "Jenny",
    subtitle: "Friendly · Natural",
    gender: "female",
    lang: "en-US",
    countryCode: "US",
    countryFlag: "🇺🇸",
    countryName: "United States",
    countryShortName: "US",
    countryBadge: "🇺🇸 United States",
    countryPillLabel: "🇺🇸 US",
  },
  {
    id: "en-US-AvaNeural",
    name: "Ava",
    subtitle: "Engaging · Crisp",
    gender: "female",
    lang: "en-US",
    countryCode: "US",
    countryFlag: "🇺🇸",
    countryName: "United States",
    countryShortName: "US",
    countryBadge: "🇺🇸 United States",
    countryPillLabel: "🇺🇸 US",
  },
  {
    id: "en-US-EmmaNeural",
    name: "Emma",
    subtitle: "Warm · Clear",
    gender: "female",
    lang: "en-US",
    countryCode: "US",
    countryFlag: "🇺🇸",
    countryName: "United States",
    countryShortName: "US",
    countryBadge: "🇺🇸 United States",
    countryPillLabel: "🇺🇸 US",
  },
  {
    id: "en-US-MichelleNeural",
    name: "Michelle",
    subtitle: "Pleasant · Steady",
    gender: "female",
    lang: "en-US",
    countryCode: "US",
    countryFlag: "🇺🇸",
    countryName: "United States",
    countryShortName: "US",
    countryBadge: "🇺🇸 United States",
    countryPillLabel: "🇺🇸 US",
  },
  {
    id: "en-US-GuyNeural",
    name: "Guy",
    subtitle: "Rich · Narrative",
    gender: "male",
    lang: "en-US",
    countryCode: "US",
    countryFlag: "🇺🇸",
    countryName: "United States",
    countryShortName: "US",
    countryBadge: "🇺🇸 United States",
    countryPillLabel: "🇺🇸 US",
  },
  {
    id: "en-US-AndrewNeural",
    name: "Andrew",
    subtitle: "Warm · Confident",
    gender: "male",
    lang: "en-US",
    countryCode: "US",
    countryFlag: "🇺🇸",
    countryName: "United States",
    countryShortName: "US",
    countryBadge: "🇺🇸 United States",
    countryPillLabel: "🇺🇸 US",
  },
  {
    id: "en-US-ChristopherNeural",
    name: "Christopher",
    subtitle: "Steady · Reliable",
    gender: "male",
    lang: "en-US",
    countryCode: "US",
    countryFlag: "🇺🇸",
    countryName: "United States",
    countryShortName: "US",
    countryBadge: "🇺🇸 United States",
    countryPillLabel: "🇺🇸 US",
  },
  {
    id: "en-US-BrianNeural",
    name: "Brian",
    subtitle: "Approachable · Clear",
    gender: "male",
    lang: "en-US",
    countryCode: "US",
    countryFlag: "🇺🇸",
    countryName: "United States",
    countryShortName: "US",
    countryBadge: "🇺🇸 United States",
    countryPillLabel: "🇺🇸 US",
  },
  {
    id: "en-US-EricNeural",
    name: "Eric",
    subtitle: "Calm · Measured",
    gender: "male",
    lang: "en-US",
    countryCode: "US",
    countryFlag: "🇺🇸",
    countryName: "United States",
    countryShortName: "US",
    countryBadge: "🇺🇸 United States",
    countryPillLabel: "🇺🇸 US",
  },
  {
    id: "en-US-RogerNeural",
    name: "Roger",
    subtitle: "Lively · Crisp",
    gender: "male",
    lang: "en-US",
    countryCode: "US",
    countryFlag: "🇺🇸",
    countryName: "United States",
    countryShortName: "US",
    countryBadge: "🇺🇸 United States",
    countryPillLabel: "🇺🇸 US",
  },
  {
    id: "en-US-SteffanNeural",
    name: "Steffan",
    subtitle: "Mature · Smooth",
    gender: "male",
    lang: "en-US",
    countryCode: "US",
    countryFlag: "🇺🇸",
    countryName: "United States",
    countryShortName: "US",
    countryBadge: "🇺🇸 United States",
    countryPillLabel: "🇺🇸 US",
  },

  // India
  {
    id: "en-IN-NeerjaNeural",
    name: "Neerja",
    subtitle: "Clear · Storytelling",
    gender: "female",
    lang: "en-IN",
    countryCode: "IN",
    countryFlag: "🇮🇳",
    countryName: "India",
    countryShortName: "India",
    countryBadge: "🇮🇳 India",
    countryPillLabel: "🇮🇳 India",
  },
  {
    id: "en-IN-NeerjaExpressiveNeural",
    name: "Neerja Expressive",
    subtitle: "Expressive · Dynamic",
    gender: "female",
    lang: "en-IN",
    countryCode: "IN",
    countryFlag: "🇮🇳",
    countryName: "India",
    countryShortName: "India",
    countryBadge: "🇮🇳 India",
    countryPillLabel: "🇮🇳 India",
  },
  {
    id: "en-IN-PrabhatNeural",
    name: "Prabhat",
    subtitle: "Warm · Natural",
    gender: "male",
    lang: "en-IN",
    countryCode: "IN",
    countryFlag: "🇮🇳",
    countryName: "India",
    countryShortName: "India",
    countryBadge: "🇮🇳 India",
    countryPillLabel: "🇮🇳 India",
  },

  // Australia
  {
    id: "en-AU-NatashaNeural",
    name: "Natasha",
    subtitle: "Bright · Natural",
    gender: "female",
    lang: "en-AU",
    countryCode: "AU",
    countryFlag: "🇦🇺",
    countryName: "Australia",
    countryShortName: "Australia",
    countryBadge: "🇦🇺 Australia",
    countryPillLabel: "🇦🇺 Australia",
  },
  {
    id: "en-AU-WilliamNeural",
    name: "William",
    subtitle: "Warm · Clear",
    gender: "male",
    lang: "en-AU",
    countryCode: "AU",
    countryFlag: "🇦🇺",
    countryName: "Australia",
    countryShortName: "Australia",
    countryBadge: "🇦🇺 Australia",
    countryPillLabel: "🇦🇺 Australia",
  },

  // Canada
  {
    id: "en-CA-ClaraNeural",
    name: "Clara",
    subtitle: "Smooth · Natural",
    gender: "female",
    lang: "en-CA",
    countryCode: "CA",
    countryFlag: "🇨🇦",
    countryName: "Canada",
    countryShortName: "Canada",
    countryBadge: "🇨🇦 Canada",
    countryPillLabel: "🇨🇦 Canada",
  },
  {
    id: "en-CA-LiamNeural",
    name: "Liam",
    subtitle: "Friendly · Steady",
    gender: "male",
    lang: "en-CA",
    countryCode: "CA",
    countryFlag: "🇨🇦",
    countryName: "Canada",
    countryShortName: "Canada",
    countryBadge: "🇨🇦 Canada",
    countryPillLabel: "🇨🇦 Canada",
  },

  // Ireland
  {
    id: "en-IE-EmilyNeural",
    name: "Emily",
    subtitle: "Lyrical · Natural",
    gender: "female",
    lang: "en-IE",
    countryCode: "IE",
    countryFlag: "🇮🇪",
    countryName: "Ireland",
    countryShortName: "Ireland",
    countryBadge: "🇮🇪 Ireland",
    countryPillLabel: "🇮🇪 Ireland",
  },
  {
    id: "en-IE-ConnorNeural",
    name: "Connor",
    subtitle: "Warm · Storytelling",
    gender: "male",
    lang: "en-IE",
    countryCode: "IE",
    countryFlag: "🇮🇪",
    countryName: "Ireland",
    countryShortName: "Ireland",
    countryBadge: "🇮🇪 Ireland",
    countryPillLabel: "🇮🇪 Ireland",
  },

  // South Africa
  {
    id: "en-ZA-LeahNeural",
    name: "Leah",
    subtitle: "Clear · Natural",
    gender: "female",
    lang: "en-ZA",
    countryCode: "ZA",
    countryFlag: "🇿🇦",
    countryName: "South Africa",
    countryShortName: "South Africa",
    countryBadge: "🇿🇦 South Africa",
    countryPillLabel: "🇿🇦 South Africa",
  },
  {
    id: "en-ZA-LukeNeural",
    name: "Luke",
    subtitle: "Balanced · Calm",
    gender: "male",
    lang: "en-ZA",
    countryCode: "ZA",
    countryFlag: "🇿🇦",
    countryName: "South Africa",
    countryShortName: "South Africa",
    countryBadge: "🇿🇦 South Africa",
    countryPillLabel: "🇿🇦 South Africa",
  },

  // New Zealand
  {
    id: "en-NZ-MollyNeural",
    name: "Molly",
    subtitle: "Warm · Natural",
    gender: "female",
    lang: "en-NZ",
    countryCode: "NZ",
    countryFlag: "🇳🇿",
    countryName: "New Zealand",
    countryShortName: "New Zealand",
    countryBadge: "🇳🇿 New Zealand",
    countryPillLabel: "🇳🇿 New Zealand",
  },
  {
    id: "en-NZ-MitchellNeural",
    name: "Mitchell",
    subtitle: "Crisp · Steady",
    gender: "male",
    lang: "en-NZ",
    countryCode: "NZ",
    countryFlag: "🇳🇿",
    countryName: "New Zealand",
    countryShortName: "New Zealand",
    countryBadge: "🇳🇿 New Zealand",
    countryPillLabel: "🇳🇿 New Zealand",
  },

  // Singapore
  {
    id: "en-SG-LunaNeural",
    name: "Luna",
    subtitle: "Clear · Natural",
    gender: "female",
    lang: "en-SG",
    countryCode: "SG",
    countryFlag: "🇸🇬",
    countryName: "Singapore",
    countryShortName: "Singapore",
    countryBadge: "🇸🇬 Singapore",
    countryPillLabel: "🇸🇬 Singapore",
  },
  {
    id: "en-SG-WayneNeural",
    name: "Wayne",
    subtitle: "Smooth · Steady",
    gender: "male",
    lang: "en-SG",
    countryCode: "SG",
    countryFlag: "🇸🇬",
    countryName: "Singapore",
    countryShortName: "Singapore",
    countryBadge: "🇸🇬 Singapore",
    countryPillLabel: "🇸🇬 Singapore",
  },

  // Philippines
  {
    id: "en-PH-RosaNeural",
    name: "Rosa",
    subtitle: "Warm · Clear",
    gender: "female",
    lang: "en-PH",
    countryCode: "PH",
    countryFlag: "🇵🇭",
    countryName: "Philippines",
    countryShortName: "Philippines",
    countryBadge: "🇵🇭 Philippines",
    countryPillLabel: "🇵🇭 Philippines",
  },
  {
    id: "en-PH-JamesNeural",
    name: "James",
    subtitle: "Steady · Natural",
    gender: "male",
    lang: "en-PH",
    countryCode: "PH",
    countryFlag: "🇵🇭",
    countryName: "Philippines",
    countryShortName: "Philippines",
    countryBadge: "🇵🇭 Philippines",
    countryPillLabel: "🇵🇭 Philippines",
  },

  // Nigeria
  {
    id: "en-NG-EzinneNeural",
    name: "Ezinne",
    subtitle: "Rich · Natural",
    gender: "female",
    lang: "en-NG",
    countryCode: "NG",
    countryFlag: "🇳🇬",
    countryName: "Nigeria",
    countryShortName: "Nigeria",
    countryBadge: "🇳🇬 Nigeria",
    countryPillLabel: "🇳🇬 Nigeria",
  },
  {
    id: "en-NG-AbeoNeural",
    name: "Abeo",
    subtitle: "Warm · Narrative",
    gender: "male",
    lang: "en-NG",
    countryCode: "NG",
    countryFlag: "🇳🇬",
    countryName: "Nigeria",
    countryShortName: "Nigeria",
    countryBadge: "🇳🇬 Nigeria",
    countryPillLabel: "🇳🇬 Nigeria",
  },

  // Hong Kong
  {
    id: "en-HK-YanNeural",
    name: "Yan",
    subtitle: "Clear · Natural",
    gender: "female",
    lang: "en-HK",
    countryCode: "HK",
    countryFlag: "🇭🇰",
    countryName: "Hong Kong",
    countryShortName: "Hong Kong",
    countryBadge: "🇭🇰 Hong Kong",
    countryPillLabel: "🇭🇰 Hong Kong",
  },
  {
    id: "en-HK-SamNeural",
    name: "Sam",
    subtitle: "Calm · Steady",
    gender: "male",
    lang: "en-HK",
    countryCode: "HK",
    countryFlag: "🇭🇰",
    countryName: "Hong Kong",
    countryShortName: "Hong Kong",
    countryBadge: "🇭🇰 Hong Kong",
    countryPillLabel: "🇭🇰 Hong Kong",
  },
];

export function findNeuralVoice(voiceId: string | null | undefined): NeuralVoiceOption {
  if (voiceId) {
    const match = NEURAL_VOICE_CATALOG.find((v) => v.id === voiceId);
    if (match) return match;
  }
  return (
    NEURAL_VOICE_CATALOG.find((v) => v.id === DEFAULT_NEURAL_VOICE_ID) ??
    NEURAL_VOICE_CATALOG[0]
  );
}

export interface CountryFilterOption {
  code: string;
  label: string;
  shortLabel: string;
  count: number;
  isEnglish: boolean;
}

const PRIORITY_COUNTRIES = [
  "GB",
  "US",
  "IN",
  "AU",
  "CA",
  "IE",
  "ZA",
  "NZ",
  "SG",
  "PH",
  "NG",
  "HK",
];

export function getNeuralCountries(
  voices: NeuralVoiceOption[] = NEURAL_VOICE_CATALOG
): CountryFilterOption[] {
  const map = new Map<string, CountryFilterOption>();

  for (const v of voices) {
    const existing = map.get(v.countryCode);
    if (existing) {
      existing.count += 1;
    } else {
      map.set(v.countryCode, {
        code: v.countryCode,
        label: v.countryBadge,
        shortLabel: v.countryPillLabel,
        count: 1,
        isEnglish: true,
      });
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    const aPrio = PRIORITY_COUNTRIES.indexOf(a.code);
    const bPrio = PRIORITY_COUNTRIES.indexOf(b.code);
    if (aPrio !== -1 || bPrio !== -1) {
      if (aPrio === -1) return 1;
      if (bPrio === -1) return -1;
      return aPrio - bPrio;
    }
    return a.label.localeCompare(b.label);
  });
}

// --- Offline / Browser SpeechSynthesisVoice Classifier (Fallback Engine) ---

export interface ClassifiedVoice {
  voice: SpeechSynthesisVoice;
  voiceURI: string;
  name: string;
  lang: string;
  baseLang: string;
  isEnglish: boolean;
  countryCode: string;
  countryFlag: string;
  countryName: string;
  countryShortName: string;
  countryBadge: string;
  countryPillLabel: string;
  gender: VoiceGender;
  qualityScore: number;
  qualityTags: string[];
}

interface CountryInfo {
  flag: string;
  name: string;
  shortName: string;
}

const COUNTRY_MAP: Record<string, CountryInfo> = {
  US: { flag: "🇺🇸", name: "United States", shortName: "US" },
  GB: { flag: "🇬🇧", name: "United Kingdom", shortName: "UK" },
  UK: { flag: "🇬🇧", name: "United Kingdom", shortName: "UK" },
  IN: { flag: "🇮🇳", name: "India", shortName: "India" },
  AU: { flag: "🇦🇺", name: "Australia", shortName: "Australia" },
  CA: { flag: "🇨🇦", name: "Canada", shortName: "Canada" },
  IE: { flag: "🇮🇪", name: "Ireland", shortName: "Ireland" },
  ZA: { flag: "🇿🇦", name: "South Africa", shortName: "South Africa" },
  NZ: { flag: "🇳🇿", name: "New Zealand", shortName: "New Zealand" },
  SG: { flag: "🇸🇬", name: "Singapore", shortName: "Singapore" },
  PH: { flag: "🇵🇭", name: "Philippines", shortName: "Philippines" },
  NG: { flag: "🇳🇬", name: "Nigeria", shortName: "Nigeria" },
  KE: { flag: "🇰🇪", name: "Kenya", shortName: "Kenya" },
  HK: { flag: "🇭🇰", name: "Hong Kong", shortName: "Hong Kong" },
};

const FEMALE_NAMES = new Set([
  "samantha",
  "victoria",
  "karen",
  "moira",
  "veena",
  "lekha",
  "vaani",
  "heera",
  "neerja",
  "priya",
  "kavya",
  "tessa",
  "serena",
  "kate",
  "stephanie",
  "aria",
  "jenny",
  "michelle",
  "ava",
  "emma",
  "ana",
  "libby",
  "sonia",
  "maisie",
  "natasha",
  "clara",
  "emily",
  "zira",
  "hazel",
  "susan",
  "catherine",
  "fiona",
  "martha",
  "nicky",
  "allison",
  "joanna",
  "salli",
  "kendra",
  "kimberly",
  "ivy",
  "nicole",
  "amy",
  "leah",
  "molly",
  "luna",
  "rosa",
  "ezinne",
  "yan",
  "kathy",
  "shelley",
  "sandy",
  "flo",
  "grandma",
  "zoe",
  "joelle",
  "alice",
  "amelie",
  "ellen",
  "sara",
  "sarah",
  "laura",
  "paulina",
  "monica",
  "helen",
  "rachel",
  "claire",
  "hannah",
  "chloe",
  "grace",
  "olivia",
  "sophie",
  "julie",
]);

const MALE_NAMES = new Set([
  "daniel",
  "arthur",
  "oliver",
  "rishi",
  "ravi",
  "prabhat",
  "madhur",
  "ryan",
  "guy",
  "christopher",
  "andrew",
  "brian",
  "eric",
  "steffan",
  "liam",
  "thomas",
  "george",
  "alfie",
  "james",
  "william",
  "connor",
  "david",
  "mark",
  "alex",
  "fred",
  "aaron",
  "gordon",
  "lee",
  "matthew",
  "justin",
  "joey",
  "russell",
  "luke",
  "mitchell",
  "wayne",
  "abeo",
  "sam",
  "roger",
  "albert",
  "ralph",
  "junior",
  "eddy",
  "reed",
  "rocko",
  "grandpa",
]);

function regionCodeToFlag(region: string): string {
  const upper = region.toUpperCase();
  if (!/^[A-Z]{2}$/.test(upper)) return "🌐";
  return String.fromCodePoint(
    0x1f1e6 + upper.charCodeAt(0) - 65,
    0x1f1e6 + upper.charCodeAt(1) - 65
  );
}

export function classifyVoiceGender(voiceName: string): VoiceGender {
  const lower = voiceName.toLowerCase();
  if (/\b(female|woman|girl|feminine)\b/.test(lower)) return "female";
  if (/\b(male|man|boy|masculine)\b/.test(lower)) return "male";

  const tokens = lower
    .replace(/[()[\],._\-:/]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  for (const token of tokens) {
    if (FEMALE_NAMES.has(token)) return "female";
    if (MALE_NAMES.has(token)) return "male";
  }
  return "neutral";
}

export function classifyVoice(voice: SpeechSynthesisVoice): ClassifiedVoice {
  const normalized = (voice.lang || "en-US").replace(/_/g, "-").trim();
  const parts = normalized.split("-").filter(Boolean);
  const baseLang = (parts[0] || "en").toLowerCase();
  let region = "";
  for (let i = 1; i < parts.length; i += 1) {
    if (/^[A-Za-z]{2}$/.test(parts[i])) {
      region = parts[i].toUpperCase();
      break;
    }
  }
  if (region === "UK") region = "GB";

  const mapped = COUNTRY_MAP[region];
  const countryCode = region || `LANG_${baseLang.toUpperCase()}`;
  const countryFlag = mapped?.flag ?? (region ? regionCodeToFlag(region) : "🌐");
  const countryName = mapped?.name ?? (region || baseLang.toUpperCase());
  const countryShortName = mapped?.shortName ?? countryName;

  const gender = classifyVoiceGender(voice.name);
  let qualityScore = 0;
  const qualityTags: string[] = [];
  if (/\bnatural\b/i.test(voice.name)) {
    qualityScore += 50;
    qualityTags.push("Natural");
  }
  if (/\bneural\b/i.test(voice.name)) {
    qualityScore += 45;
    qualityTags.push("Neural");
  }
  if (/\bonline\b/i.test(voice.name)) {
    qualityScore += 25;
    qualityTags.push("Online");
  }
  if (/\bgoogle\b/i.test(voice.name)) {
    qualityScore += 25;
    qualityTags.push("Google");
  }
  if (/\benhanced\b/i.test(voice.name)) {
    qualityScore += 22;
    qualityTags.push("Enhanced");
  }
  if (!voice.localService) qualityScore += 10;

  return {
    voice,
    voiceURI: voice.voiceURI,
    name: voice.name,
    lang: region ? `${baseLang}-${region}` : baseLang,
    baseLang,
    isEnglish: baseLang === "en",
    countryCode,
    countryFlag,
    countryName,
    countryShortName,
    countryBadge: `${countryFlag} ${countryName}`,
    countryPillLabel: `${countryFlag} ${countryShortName}`,
    gender,
    qualityScore,
    qualityTags,
  };
}

export function classifyAndSortVoices(
  voices: SpeechSynthesisVoice[]
): ClassifiedVoice[] {
  const seen = new Set<string>();
  const unique: ClassifiedVoice[] = [];
  for (const voice of voices) {
    const key = `${voice.voiceURI}::${voice.name}::${voice.lang}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(classifyVoice(voice));
  }

  return unique.sort((a, b) => {
    if (a.isEnglish !== b.isEnglish) return a.isEnglish ? -1 : 1;
    if (a.qualityScore !== b.qualityScore) return b.qualityScore - a.qualityScore;
    return a.name.localeCompare(b.name);
  });
}

export function pickMatchingBrowserVoice(
  browserVoices: ClassifiedVoice[],
  neuralVoice: NeuralVoiceOption
): ClassifiedVoice | null {
  if (browserVoices.length === 0) return null;

  const exactRegionAndGender = browserVoices.find(
    (v) =>
      v.countryCode === neuralVoice.countryCode &&
      v.gender === neuralVoice.gender
  );
  if (exactRegionAndGender) return exactRegionAndGender;

  // Prefer matching gender in English over switching gender for regional accent
  // (e.g. avoid falling back from female Sonia en-GB to male Daniel en-GB).
  const exactGenderEn = browserVoices.find(
    (v) => v.isEnglish && v.gender === neuralVoice.gender
  );
  if (exactGenderEn) return exactGenderEn;

  const exactRegionNeutral = browserVoices.find(
    (v) => v.countryCode === neuralVoice.countryCode && v.gender === "neutral"
  );
  if (exactRegionNeutral) return exactRegionNeutral;

  const neutralEn = browserVoices.find(
    (v) => v.isEnglish && v.gender === "neutral"
  );
  if (neutralEn) return neutralEn;

  const exactRegion = browserVoices.find(
    (v) => v.countryCode === neuralVoice.countryCode
  );
  if (exactRegion) return exactRegion;

  return browserVoices.find((v) => v.isEnglish) ?? browserVoices[0];
}
