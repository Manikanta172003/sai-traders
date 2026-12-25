// Phones in "Desktop site" mode ignore the page width we ask for: they lay the page out about 980 wide and shrink it,
// so it looks tiny and different. This puts the phone page back, at its normal size, in both modes.
// It does nothing on computers, on tablets and on phones in normal mode. It runs before the first paint, after the css.
(() => {
  const root = document.documentElement, own = [];   // [media list, its text as written]
  const collect = rules => { for (const r of rules) { if (r.media && r.cssRules) own.push([r.media, r.media.mediaText]); if (r.cssRules) collect(r.cssRules); } };
  let last = "", now = 1;

  // the real width of the phone screen as it is held now, or 0 when this is not a phone
  const phone = () => {
    const a = Math.min(screen.width, screen.height), b = Math.max(screen.width, screen.height), way = screen.orientation && screen.orientation.type;
    if (a && a < 600) return (way ? way.startsWith("landscape") : matchMedia("(orientation: landscape)").matches) ? b : a;
    return outerWidth && outerWidth < 600 && matchMedia("(pointer: coarse)").matches ? outerWidth : 0;
  };

  function fit() {
    const real = phone(), key = real + "/" + innerWidth;
    if (!real || key === last) return;
    root.style.zoom = "";
    const wide = root.clientWidth, z = wide > real * 1.02 ? wide / real : 1;
    root.style.zoom = z === 1 ? "" : z;
    root.classList.toggle("fitted", z !== 1);
    for (const [name, size] of [["--vw", wide], ["--vh", innerHeight], ["--svh", innerHeight], ["--dvh", innerHeight]]) {
      if (z === 1) root.style.removeProperty(name); else root.style.setProperty(name, size / z / 100 + "px");
    }
    if (z !== now) {                                  // "from 900 px" has to mean 900 px of the phone's own size
      if (!own.length) for (const s of document.styleSheets) try { collect(s.cssRules); } catch { /* not our file */ }
      for (const [list, text] of own) list.mediaText = z === 1 ? text : text.replace(/([\d.]+)px/g, (_, n) => n * z + "px");
    }
    now = z; last = real + "/" + innerWidth;
  }
  fit();
  for (const e of ["load", "resize", "pageshow"]) addEventListener(e, fit);
  document.addEventListener("DOMContentLoaded", fit);
  if (screen.orientation) screen.orientation.addEventListener("change", fit);
})();
