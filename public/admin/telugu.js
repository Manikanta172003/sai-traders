// Writes the Telugu for you. Shop words come from the list below (always right, works without internet);
// anything else goes to the translator on the server, and if that is not reachable, to the one inside Chrome.
// Add a word here and every box on the owner page knows it.
const WORDS = {
  // rice names
  "hmt": "HMT", "sona masoori": "సోనా మసూరి", "sona masuri": "సోనా మసూరి", "sona": "సోనా", "masoori": "మసూరి", "masuri": "మసూరి", "samba masoori": "సాంబ మసూరి", "samba masuri": "సాంబ మసూరి", "samba": "సాంబ",
  "bpt": "బిపిటి", "nellore": "నెల్లూరు", "nellore sannalu": "నెల్లూరు సన్నాలు", "sannalu": "సన్నాలు", "molagolukulu": "మొలగొలుకులు", "kurnool": "కర్నూలు", "kurnool sona": "కర్నూలు సోనా", "jai sriram": "జై శ్రీరామ్", "jai shri ram": "జై శ్రీరామ్",
  "lachkari": "లచ్కరి", "kolam": "కోలం", "lachkari kolam": "లచ్కరి కోలం", "swarna": "స్వర్ణ", "akshaya": "అక్షయ", "rnr": "RNR", "basmati": "బాస్మతి", "ponni": "పొన్ని", "chitti mutyalu": "చిట్టి ముత్యాలు", "jeera": "జీరా", "jeera samba": "జీరక సాంబ", "gobindobhog": "గోబిందో భోగ్",
  // kinds of rice
  "rice": "బియ్యం", "raw rice": "పచ్చి బియ్యం", "raw": "పచ్చి", "boiled rice": "ఉప్పుడు బియ్యం", "boiled": "ఉప్పుడు", "steam rice": "స్టీమ్ బియ్యం", "steam": "స్టీమ్", "old rice": "పాత బియ్యం", "new rice": "కొత్త బియ్యం", "old": "పాత", "new": "కొత్త",
  "idli rice": "ఇడ్లీ బియ్యం", "idli": "ఇడ్లీ", "dosa rice": "దోశ బియ్యం", "dosa": "దోశ", "biryani rice": "బిర్యానీ బియ్యం", "biryani": "బిర్యానీ", "pulao": "పులావ్", "broken rice": "నూకలు", "brown rice": "దంపుడు బియ్యం",
  "white rice": "తెల్ల బియ్యం", "white": "తెల్ల", "red rice": "ఎర్ర బియ్యం", "red": "ఎర్ర", "black rice": "నల్ల బియ్యం", "black": "నల్ల", "fine rice": "సన్న బియ్యం", "fine": "సన్న", "thick rice": "లావు బియ్యం", "thick": "లావు",
  "ration rice": "రేషన్ బియ్యం", "organic": "సేంద్రియ", "single polish": "సింగిల్ పాలిష్", "double polish": "డబుల్ పాలిష్", "hotel rice": "హోటల్ బియ్యం", "hotel": "హోటల్", "rice flour": "బియ్యపు పిండి",
  "premium": "ప్రీమియం", "daily": "డైలీ", "special": "స్పెషల్", "super": "సూపర్", "best": "మేలైన", "gold": "గోల్డ్", "quality": "క్వాలిటీ", "bag": "బస్తా", "bags": "బస్తాలు", "other": "ఇతరాలు", "colour chalks": "రంగు చాక్‌పీసులు", "color chalks": "రంగు చాక్‌పీసులు", "chalk": "చాక్‌పీసు", "chalks": "చాక్‌పీసులు",
  // address
  "old market": "ఓల్డ్ మార్కెట్", "mandi bazaar": "మండీ బజార్", "mandi bazar": "మండీ బజార్", "kadapa": "కడప", "andhra pradesh": "ఆంధ్రప్రదేశ్"
};
const LONG = 4; // longest entry above, in words

// Every word known: join them. One unknown word: null, and the translator gets the whole text.
export function fromList(text) {
  const parts = text.trim().split(/([,()]|\s+)/).filter(p => p && p.trim()); let out = "", i = 0;
  while (i < parts.length) {
    if (/^[,()]$/.test(parts[i])) { out = parts[i] === "(" ? out + "(" : out.trimEnd() + parts[i] + " "; i++; continue; }
    if (/^\d[\d.]*$/.test(parts[i])) { out += parts[i++] + " "; continue; }
    let n = Math.min(LONG, parts.length - i), hit;
    for (; n > 0; n--) if ((hit = WORDS[parts.slice(i, i + n).join(" ").toLowerCase()])) break;
    if (!hit) return null;
    out += hit + " "; i += n;
  }
  return out.trim() || null;
}

let own; // Chrome's translator, kept once made
async function fromChrome(text) {
  if (!("Translator" in self)) return "";
  own ??= Translator.create({sourceLanguage: "en", targetLanguage: "te"});
  try { return (await (await own).translate(text)).replace(/ముడి బియ్య/g, "పచ్చి బియ్య"); } catch { own = undefined; return ""; }
}

// Returns the Telugu, or "" when no translator could be reached
export async function toTelugu(text, api) {
  text = text.replace(/\s+/g, " ").trim(); if (!text) return "";
  if (/[\u0C00-\u0C7F]/.test(text)) return text; // typed in Telugu already
  const known = fromList(text); if (known) return known;
  try { const {te} = await api("POST", "/api/admin/translate", {texts: [text]}); if (te[0]) return te[0]; } catch { /* try the browser's own */ }
  return fromChrome(text);
}

/* Joins an English box to its Telugu box. The Telugu fills in by itself a moment after typing stops,
   and is left alone as soon as the owner has changed it by hand. The button writes it again on request. */
export function pair(en, te, api, after) {
  const label = te.closest("label"), box = document.createElement("div"), bar = document.createElement("span"), btn = document.createElement("button"), say = document.createElement("small");
  bar.className = "tel"; btn.type = "button"; btn.className = "tel-btn"; btn.textContent = "Write the Telugu for me"; say.setAttribute("role", "status"); bar.append(btn, say); label.replaceWith(box); box.append(label, bar);
  let timer, turn = 0, mine = "", last = en.value.trim();  // mine: the Telugu this code wrote; last: the English it belongs to
  const untouched = () => !te.value.trim() || te.value === mine;
  async function write(force) {
    clearTimeout(timer); const text = en.value.trim(), t = ++turn;
    if (!text) {
      if (force) { say.textContent = "Type the English first."; en.focus(); }
      else if (mine && te.value === mine) { te.value = mine = last = ""; say.textContent = ""; }
      return;
    }
    if (!force && !untouched()) { if (text !== last) say.textContent = "The English has changed. Press the button to write the Telugu again."; return; }
    if (!force && text === last && te.value.trim()) return;
    say.textContent = "Writing the Telugu"; const out = await toTelugu(text, api);
    if (t !== turn || (!force && !untouched())) return;   // typed again meanwhile, or the owner started on the Telugu
    if (!out) { say.textContent = "The translator could not be reached. Type the Telugu, or try again."; return; }
    te.value = mine = out; last = text; say.textContent = "Written for you. Read it once, and change it if you like."; after?.();
  }
  en.addEventListener("input", () => { clearTimeout(timer); if (untouched()) timer = setTimeout(write, 900); });
  en.addEventListener("change", () => write());
  te.addEventListener("input", () => { turn++; say.textContent = ""; });
  btn.onclick = () => write(true);
  return {
    reset() { clearTimeout(timer); turn++; mine = ""; last = en.value.trim(); say.textContent = ""; },   // another item is on screen now
    async settle() { clearTimeout(timer); if (!te.value.trim() && en.value.trim() || (mine && te.value === mine && en.value.trim() !== last)) await Promise.race([write(), new Promise(r => setTimeout(r, 6000))]); } // Save pressed before the Telugu came
  };
}
