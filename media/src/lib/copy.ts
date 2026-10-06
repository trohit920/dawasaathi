/**
 * @file On-screen text for the films in English and Hindi (Hindi PENDING NATIVE REVIEW).
 * Contains no numbers: every figure is inserted from facts.ts at render time.
 */

/** A text in both languages. */
export interface Bi {
  readonly en: string;
  readonly hi: string;
}

/** Pick the language variant. */
export function say(text: Bi, language: string): string {
  return language === "hi" ? text.hi : text.en;
}

/** Shared labels. */
export const COMMON = {
  placeholderVoice: { en: "Placeholder voice", hi: "Placeholder voice · अस्थायी आवाज़" },
  demoBadge: { en: "Illustrative demo: synthetic image", hi: "Illustrative demo: synthetic image · उदाहरण डेमो: कृत्रिम चित्र" },
  safety: { en: "Confirm with your doctor or pharmacist before switching.", hi: "बदलने से पहले अपने डॉक्टर या फ़ार्मासिस्ट से पुष्टि करें।" },
  disclaimer: { en: "Independent project, not affiliated with PMBI or the Government of India.", hi: "स्वतंत्र परियोजना, PMBI या भारत सरकार से संबद्ध नहीं।" },
  pending: { en: "pending", hi: "जाँच बाकी" },
  notDeployed: { en: "Not deployed yet: awaiting data permission", hi: "अभी शुरू नहीं: डेटा की अनुमति का इंतज़ार" },
  openSource: { en: "Open source. Free to use.", hi: "ओपन-सोर्स। मुफ़्त।" },
  illustrativeMrp: { en: "Saving shown against an illustrative MRP (demo strip, not a real price)", hi: "बचत एक उदाहरण MRP पर दिखाई गई है (डेमो पट्टी, असली दाम नहीं)" },
  resultsSource: { en: "Source: evals/results.json (measured on structured inputs, not photos)", hi: "स्रोत: evals/results.json (संरचित इनपुट पर मापा गया, फ़ोटो पर नहीं)" },
} as const satisfies Record<string, Bi>;

/** Proof tiles (hero S6, authority G). */
export const PROOF = {
  tests: { en: "automated tests", hi: "स्वचालित टेस्ट" },
  wrongMatches: { en: "wrong matches", hi: "ग़लत मिलान" },
  inChecks: { en: "synthetic checks", hi: "कृत्रिम जाँचें" },
  realPhoto: { en: "Accuracy on real photos", hi: "असली फ़ोटो पर सटीकता" },
  costPerScan: { en: "Cost per scan", hi: "प्रति स्कैन लागत" },
  precision: { en: "Safe-match precision on real photos", hi: "असली फ़ोटो पर सुरक्षित मिलान की सटीकता" },
} as const satisfies Record<string, Bi>;

/** Flow step labels. */
export const STEPS = {
  photograph: { en: "Photograph", hi: "फ़ोटो" },
  confirm: { en: "Confirm", hi: "पुष्टि" },
  exact: { en: "Exact generic", hi: "ठीक वही जेनेरिक" },
  kendras: { en: "Nearby Kendras", hi: "पास के केंद्र" },
} as const satisfies Record<string, Bi>;

/** Safety design (authority E, hero S5). */
export const SAFETY = {
  reads: { en: "The model reads", hi: "मॉडल पढ़ता है" },
  confirms: { en: "The person confirms", hi: "व्यक्ति पुष्टि करता है" },
  decides: { en: "The code decides", hi: "कोड तय करता है" },
  noSafe: { en: "No safe match", hi: "सुरक्षित मिलान नहीं" },
  askPharmacist: { en: "Please ask your pharmacist", hi: "कृपया अपने फ़ार्मासिस्ट से पूछें" },
  identical: { en: "Same salts, salt forms, strengths, release type and dosage form", hi: "वही साल्ट, साल्ट का रूप, मात्रा, रिलीज़ का प्रकार और दवा का रूप" },
  neverGuesses: { en: "It never guesses.", hi: "यह कभी अनुमान नहीं लगाता।" },
} as const satisfies Record<string, Bi>;

/** Privacy (authority F). */
export const PRIVACY = {
  photo: { en: "Photo", hi: "फ़ोटो" },
  outside: { en: "AI service outside India (user is told)", hi: "भारत के बाहर AI सेवा (उपयोगकर्ता को बताया जाता है)" },
  notStored: { en: "Not stored", hi: "सहेजी नहीं जाती" },
  noAccounts: { en: "No accounts", hi: "कोई खाता नहीं" },
  noTracking: { en: "No tracking", hi: "कोई ट्रैकिंग नहीं" },
} as const satisfies Record<string, Bi>;

/** Problem and Kendra scenes. */
export const PROBLEM = {
  oopTitle: { en: "Out-of-pocket spending, share of India's total health expenditure", hi: "भारत के कुल स्वास्थ्य व्यय में जेब से ख़र्च का हिस्सा" },
  medicines: { en: "Medicines are a large part of what families pay.", hi: "इसमें दवाइयों का बड़ा हिस्सा है।" },
  kendras: { en: "Jan Aushadhi Kendras", hi: "जन औषधि केंद्र" },
  ourList: { en: "Dots: Kendras with a verified location in our fetched list", hi: "बिंदु: हमारी सूची में सत्यापित स्थान वाले केंद्र" },
  priceGap: { en: "lower than branded, according to the government", hi: "ब्रांडेड से कम, सरकार के अनुसार" },
  knowName: { en: "Jan Aushadhi Sugam, PMBI's official app, already searches generics and compares prices. This prototype explores one step next to it: from a photo to the exact generic.", hi: "PMBI का आधिकारिक जन औषधि सुगम ऐप पहले से जेनेरिक खोजता है और दाम मिलाता है। यह प्रोटोटाइप उसके साथ एक कदम आज़माता है: फ़ोटो से ठीक वही जेनेरिक।" },
} as const satisfies Record<string, Bi>;

/** Authority title and ask. */
export const AUTHORITY = {
  title: { en: "DawaSaathi: an open-source medicine lookup", hi: "दवासाथी: एक ओपन-सोर्स दवा खोज" },
  askTitle: { en: "Our request", hi: "हमारा अनुरोध" },
  askData: { en: "Permission to reuse the official product and Kendra lists, with attribution", hi: "आधिकारिक दवा और केंद्र सूची का, स्रोत के उल्लेख के साथ, उपयोग करने की अनुमति" },
  askPilot: { en: "A small pilot with pharmacist review", hi: "फ़ार्मासिस्ट समीक्षा के साथ एक छोटा पायलट" },
  contact: { en: "Contact: to be added by the project owner", hi: "संपर्क: परियोजना के स्वामी द्वारा जोड़ा जाएगा" },
  openCode: { en: "Open code. Every DawaSaathi number on screen is measured; public statistics are cited.", hi: "खुला कोड। दवासाथी का हर आँकड़ा मापा हुआ है; सार्वजनिक आँकड़े स्रोत सहित हैं।" },
} as const satisfies Record<string, Bi>;

/** Tour scenes (new ways in, My list, Kendra areas, stock reports, report a problem). */
export const TOUR = {
  type: { en: "No photo? Type the medicine.", hi: "फ़ोटो नहीं? दवा का नाम लिखिए।" },
  sameGate: { en: "The same confirm step comes first.", hi: "पहले वही पुष्टि का कदम।" },
  list: { en: "My list: one slip for the whole prescription.", hi: "मेरी सूची: पूरे पर्चे के लिए एक पर्ची।" },
  area: { en: "The area for your PIN code, and the distance to each Kendra.", hi: "आपके पिन कोड का इलाका, और हर केंद्र की दूरी।" },
  straightLine: { en: "Distances are in a straight line, not by road.", hi: "दूरी सीधी रेखा में है, सड़क से नहीं।" },
  userReports: { en: "User reports, not verified", hi: "उपयोगकर्ताओं की जानकारी, जाँची नहीं गई" },
  officialReady: { en: "Official stock feed: ready if PMBI agrees. Not live.", hi: "आधिकारिक स्टॉक जानकारी: PMBI सहमत हो तो तैयार। अभी चालू नहीं।" },
  report: { en: "Something wrong? Report it.", hi: "कुछ ग़लत? बताइए।" },
  noPersonal: { en: "No name, no phone number.", hi: "न नाम, न फ़ोन नंबर।" },
} as const satisfies Record<string, Bi>;
