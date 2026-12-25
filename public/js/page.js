// Small pages: policies, review, not found
import {$, t, loadCatalog} from "/js/base.js";
loadCatalog();
const form = $("#review-form");
form?.addEventListener("input", () => { $("#review-error").textContent = ""; });
form?.addEventListener("submit", async e => {
  e.preventDefault();
  const v = Object.fromEntries(new FormData(form)), btn = $("[type=submit]", form), err = m => { $("#review-error").textContent = m; };
  if (!v.rating) return err(t("Choose how many stars.", "ఎన్ని స్టార్లో ఎంచుకోండి."));
  if (!v.name.trim()) { form.elements.name.focus(); return err(t("Enter your name.", "మీ పేరు రాయండి.")); }
  if (v.text.trim().length < 5) { form.elements.text.focus(); return err(t("Write a few words about the rice.", "బియ్యం గురించి కొన్ని మాటలు రాయండి.")); }
  btn.disabled = true;
  try {
    const r = await fetch("/api/review", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({...v, rating: +v.rating})});
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error);
    form.hidden = true; $("#review-done").hidden = false;
  } catch (x) { err(x.message && !/fetch/i.test(x.message) ? x.message : t("Could not send. Check your internet and try again.", "పంపలేకపోయాము. ఇంటర్నెట్ చూసి మళ్ళీ ప్రయత్నించండి.")); }
  btn.disabled = false;
});
