// Facts about a rice that the owner picks from a list, so both languages are always right.
// Add a new choice here and it appears on the owner page and in the shop.
export const ABOUT = [
  {key: "grain", label: ["Grain", "గింజ"], ask: "Grain size", options: {fine: ["Fine", "సన్నం"], medium: ["Medium", "మధ్యస్థం"], bold: ["Thick", "లావు"]}},
  {key: "age", label: ["Age", "ఎంత పాతది"], ask: "New or old rice", options: {new: ["New rice", "కొత్త బియ్యం"], m6: ["About 6 months old", "సుమారు 6 నెలల పాతది"], y1: ["About 1 year old", "సుమారు 1 ఏడాది పాతది"], y2: ["2 years old or more", "2 ఏళ్లు లేదా ఎక్కువ పాతది"]}},
  {key: "use", label: ["Best for", "దేనికి బాగుంటుంది"], ask: "Best for", options: {daily: ["Daily meals", "రోజువారీ భోజనం"], guests: ["Guests and functions", "అతిథులు, ఫంక్షన్లు"], tiffin: ["Idli, dosa and pongal", "ఇడ్లీ, దోశ, పొంగలి"], hostel: ["Hostels and hotels", "హాస్టళ్లు, హోటళ్లు"]}}
];
