// Urdu script → Roman Urdu (the way people type Urdu in Latin letters,
// e.g. "آپ کیسے ہیں" → "aap kaise hain"). Toolora's own code, no external API.
//
// Urdu script usually omits short vowels, so letter-by-letter conversion alone
// reads badly ("میں" → "myn"). Three layers, in order:
//   1. a dictionary of the most common words, spelled as people write them;
//   2. vowel marks (zabar/zer/pesh) when the text has them;
//   3. letter rules that add the missing "a" between consonants.

// ---------------------------------------------------------------- dictionary
const WORDS = {
  // pronouns
  میں: "main", ہم: "hum", تم: "tum", آپ: "aap", وہ: "woh", یہ: "yeh", وہی: "wohi", یہی: "yehi",
  مجھے: "mujhe", مجھ: "mujh", ہمیں: "hamein", تمہیں: "tumhein", آپکو: "aapko", انہیں: "unhein", اسے: "isay",
  اس: "is", اسی: "isi", ان: "un", انہوں: "unhon", جس: "jis", جن: "jin", کس: "kis", کسی: "kisi", کوئی: "koi",
  میرا: "mera", میری: "meri", میرے: "mere", ہمارا: "hamara", ہماری: "hamari", ہمارے: "hamare",
  تمہارا: "tumhara", تمہاری: "tumhari", تمہارے: "tumhare", آپکا: "aapka", اپنا: "apna", اپنی: "apni", اپنے: "apne",
  "ان کا": "un ka", اسکا: "iska", اسکی: "iski", اسکے: "iske", انکا: "unka", انکی: "unki", انکے: "unke",
  سب: "sab", کچھ: "kuch", خود: "khud",
  // be / have / common verbs
  ہے: "hai", ہیں: "hain", ہوں: "hoon", ہو: "ho", تھا: "tha", تھی: "thi", تھے: "thay", تھیں: "theen",
  ہوا: "hua", ہوئی: "hui", ہوئے: "huay", ہوگا: "hoga", ہوگی: "hogi", ہونگے: "honge", "ہوں گے": "hon ge", ہونا: "hona",
  گا: "ga", گی: "gi", گے: "ge", رہا: "raha", رہی: "rahi", رہے: "rahe", رہیں: "rahein",
  کر: "kar", کرو: "karo", کریں: "karein", کرنا: "karna", کرتا: "karta", کرتی: "karti", کرتے: "karte",
  کی: "ki", کے: "ke", کا: "ka", کو: "ko", سے: "se", نے: "ne", پر: "par", پہ: "pe", تک: "tak", والا: "wala", والی: "wali", والے: "wale",
  جا: "ja", جاتا: "jata", جاتی: "jati", جاتے: "jate", جانا: "jana", گیا: "gaya", گئی: "gayi", گئے: "gaye",
  آ: "aa", آتا: "aata", آتی: "aati", آتے: "aate", آنا: "aana", آیا: "aaya", آئی: "aayi", آئے: "aaye", آئیں: "aayein",
  دے: "de", دو: "do", دیں: "dein", دیا: "diya", دی: "di", دیتا: "deta", دیتی: "deti", دیتے: "dete", دینا: "dena",
  لے: "le", لو: "lo", لیں: "lein", لیا: "liya", لی: "li", لیتا: "leta", لیتے: "lete", لینا: "lena",
  کہ: "keh", کہا: "kaha", کہتے: "kehte", کہتا: "kehta", کہتی: "kehti", کہیں: "kahin", بول: "bol", بولا: "bola", بولے: "bole",
  دیکھ: "dekh", دیکھو: "dekho", دیکھیں: "dekhein", دیکھا: "dekha", دیکھنا: "dekhna", سن: "sun", سنو: "suno", سنیں: "sunein",
  سکتا: "sakta", سکتی: "sakti", سکتے: "sakte", چاہیے: "chahiye", چاہتا: "chahta", چاہتی: "chahti", چاہتے: "chahte",
  بتا: "bata", بتاؤ: "batao", بتائیں: "bataein", بتایا: "bataya", سمجھ: "samajh", سمجھو: "samjho", سمجھیں: "samjhein",
  مل: "mil", ملا: "mila", ملی: "mili", ملے: "mile", رکھ: "rakh", رکھا: "rakha", چل: "chal", چلو: "chalo", چلیں: "chalein",
  پتا: "pata", پتہ: "pata", لگ: "lag", لگا: "laga", لگتا: "lagta", لگتی: "lagti", لگتے: "lagte",
  // question & connecting words
  کیا: "kya", کیوں: "kyun", کیسے: "kaise", کیسا: "kaisa", کیسی: "kaisi", کب: "kab", کہاں: "kahan", کون: "kaun", کتنا: "kitna",
  کتنی: "kitni", کتنے: "kitne", جب: "jab", تب: "tab", اب: "ab", پھر: "phir", اور: "aur", یا: "ya", لیکن: "lekin", مگر: "magar",
  اگر: "agar", تو: "to", بھی: "bhi", ہی: "hi", نہ: "na", نہیں: "nahi", ناں: "naan", جی: "ji", ہاں: "haan", بس: "bas",
  کیونکہ: "kyunke", تاکہ: "taa ke", جیسے: "jaise", ویسے: "waise", ایسے: "aise", ایسا: "aisa", ایسی: "aisi", ویسا: "waisa",
  بہت: "bohat", زیادہ: "zyada", کم: "kam", تھوڑا: "thora", تھوڑی: "thori", صرف: "sirf", ابھی: "abhi", کبھی: "kabhi",
  یہاں: "yahan", وہاں: "wahan", ادھر: "idhar", اُدھر: "udhar", اندر: "andar", باہر: "bahar", ساتھ: "saath", بعد: "baad", پہلے: "pehle",
  لئے: "liye", لیے: "liye", طرح: "tarah", بارے: "baare", وقت: "waqt", دن: "din", رات: "raat", آج: "aaj", کل: "kal",
  // everyday nouns / adjectives
  اچھا: "acha", اچھی: "achi", اچھے: "ache", برا: "bura", بڑا: "bara", بڑی: "bari", بڑے: "bare", چھوٹا: "chota", چھوٹی: "choti",
  نیا: "naya", نئی: "nayi", نئے: "naye", پرانا: "purana", ٹھیک: "theek", سچ: "sach", غلط: "ghalat", صحیح: "sahi",
  بات: "baat", باتیں: "baatein", کام: "kaam", گھر: "ghar", لوگ: "log", لوگوں: "logon", دوست: "dost", بھائی: "bhai", بہن: "behan",
  ماں: "maan", باپ: "baap", بچہ: "bacha", بچے: "bache", پیسے: "paise", پانی: "paani", کھانا: "khana", زندگی: "zindagi",
  دنیا: "duniya", ملک: "mulk", شہر: "shehar", پاکستان: "Pakistan", اللہ: "Allah", شکریہ: "shukriya", سلام: "salaam",
  السلام: "Assalam", علیکم: "alaikum", ویڈیو: "video", چینل: "channel", سبسکرائب: "subscribe", لائک: "like", شیئر: "share",
  ایک: "aik", تین: "teen", چار: "chaar", پانچ: "paanch", سو: "sau", ہزار: "hazaar", پہلا: "pehla", آخری: "aakhri",
  ضرور: "zaroor", شاید: "shayad", مشکل: "mushkil", آسان: "aasaan", خیال: "khayal", سوال: "sawal", جواب: "jawab",
  کتاب: "kitab", اسکول: "school", کالج: "college", محنت: "mehnat", کراچی: "Karachi", لاہور: "Lahore", اسلام: "Islam",
  ملتان: "Multan", حکومت: "hukumat", مسئلہ: "masla", طریقہ: "tareeqa", ضروری: "zaroori", شروع: "shuru", ختم: "khatam",
  محبت: "mohabbat", دل: "dil", انسان: "insaan", مہربانی: "meharbani", معلومات: "maloomat", استعمال: "istemaal",
  مزیدار: "mazedaar", پڑھ: "parh", پڑھنا: "parhna", لکھ: "likh", لکھنا: "likhna", سیکھ: "seekh", سیکھنا: "seekhna",
};

// ---------------------------------------------------------------- letters
const CONSONANTS = {
  ب: "b", پ: "p", ت: "t", ٹ: "t", ث: "s", ج: "j", چ: "ch", ح: "h", خ: "kh", د: "d", ڈ: "d", ذ: "z", ر: "r", ڑ: "r",
  ز: "z", ژ: "zh", س: "s", ش: "sh", ص: "s", ض: "z", ط: "t", ظ: "z", غ: "gh", ف: "f", ق: "q", ک: "k", ك: "k", گ: "g",
  ل: "l", م: "m", ن: "n", ں: "n", ہ: "h", ه: "h", ھ: "h", ة: "h",
};
const MARKS = { "َ": "a", "ِ": "i", "ُ": "u", "ٰ": "a", "ً": "an", "ٍ": "in", "ٌ": "un" };
const SILENT = /[ّْٕٔـ‌‍]/g; // shadd, sukun, hamza marks, tatweel, joiners
const DIGITS = { "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4", "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9" };
const PUNCT = { "،": ",", "؟": "?", "۔": ".", "؛": ";", "٪": "%" };

const ARABIC_SCRIPT = /[؀-ۿ]/;
export const hasUrduScript = (s) => ARABIC_SCRIPT.test(s || "");

function letters(word) {
  const chars = [...word.replace(SILENT, "")];
  let out = "";
  let lastWasConsonant = false;
  let consonantsSinceVowel = 0;
  const startsWithConsonant = Boolean(CONSONANTS[chars[0]]);
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    const next = chars[i + 1];
    const first = i === 0;
    const last = i === chars.length - 1;
    if (MARKS[c]) {
      out += MARKS[c];
      lastWasConsonant = false;
      consonantsSinceVowel = 0;
      continue;
    }
    if (c === "آ") {
      out += "aa";
      lastWasConsonant = false;
      consonantsSinceVowel = 0;
      continue;
    }
    if (c === "ا") {
      out += "a";
      lastWasConsonant = false;
      consonantsSinceVowel = 0;
      continue;
    }
    if (c === "ع") {
      if (first) out += "a";
      lastWasConsonant = false;
      continue;
    }
    if (c === "ء" || c === "ئ") {
      out += last ? "" : "i";
      lastWasConsonant = false;
      continue;
    }
    if (c === "ۓ") {
      out += "ay";
      lastWasConsonant = false;
      continue;
    }
    if (c === "ے") {
      out += "e";
      lastWasConsonant = false;
      consonantsSinceVowel = 0;
      continue;
    }
    if (c === "ی" || c === "ي" || c === "ى") {
      if (first || (!lastWasConsonant && !last)) out += "y";
      else out += !last && (next === "ا" || next === "و") ? "y" : "i";
      lastWasConsonant = false;
      consonantsSinceVowel = 0;
      continue;
    }
    if (c === "و") {
      if (first || (!lastWasConsonant && !last)) out += "w";
      else out += "o";
      lastWasConsonant = false;
      consonantsSinceVowel = 0;
      continue;
    }
    if (c === "ھ") {
      out += "h"; // aspiration: کھ → kh, بھ → bh
      continue;
    }
    if (c === "ہ" && last && lastWasConsonant && i > 0) {
      out += "a"; // final he after a consonant is usually a vowel: بچہ → bacha
      lastWasConsonant = false;
      continue;
    }
    const r = CONSONANTS[c];
    if (r) {
      // Missing short vowel: two consonants in a row at the start of a word
      // almost always have an "a" between them (کرنا → karna, لڑکا → larka).
      if (startsWithConsonant && lastWasConsonant && consonantsSinceVowel === 1 && out.length <= 2) out += "a";
      out += r;
      lastWasConsonant = true;
      consonantsSinceVowel += 1;
      continue;
    }
    out += DIGITS[c] ?? PUNCT[c] ?? c;
    lastWasConsonant = false;
  }
  return out;
}

function word(w) {
  if (!ARABIC_SCRIPT.test(w)) return w;
  const clean = w.replace(SILENT, "");
  const bare = clean.replace(/[ً-ِٰ]/g, "");
  if (WORDS[bare]) return WORDS[bare];
  return letters(clean);
}

/** Convert a line of Urdu script to Roman Urdu. Non-Urdu text is kept as is. */
export function toRomanUrdu(text) {
  if (!hasUrduScript(text)) return text;
  let s = String(text);
  // Two-word dictionary entries first ("ہوں گے" → "hon ge").
  for (const [k, v] of Object.entries(WORDS)) {
    if (k.includes(" ")) s = s.replace(new RegExp(`(^|\\s)${k}(?=$|[\\s،؟۔؛.,!?])`, "g"), `$1${v}`);
  }
  s = s
    .split(/(\s+)/)
    .map((part) => (/\s/.test(part) ? part : part.replace(/[^\s،؟۔؛٪.,!?:;"'()[\]-]+/g, word)))
    .join("");
  s = s.replace(/[،؟۔؛٪]/g, (c) => PUNCT[c]).replace(/[۰-۹]/g, (c) => DIGITS[c]);
  // Capitalise the first letter of each sentence.
  return s.replace(/(^|[.?!]\s+)([a-z])/g, (_, p, c) => p + c.toUpperCase());
}
