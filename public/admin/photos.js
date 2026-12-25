// Prepares photos in the owner's browser before upload, so any photo fits the shop neatly.
// "product": frames and screenshot borders are cut off, a plain background is cleaned to white, the bag is
//   centred, and the result is always 900x1080 (the shape of the picture on the website).
// "gallery": only made smaller, 1600px at most on the long side.
export const CARD_W = 900, CARD_H = 1080;

// Find a plain background colour from the four corners, or null if the corners don't agree
function plainBackground(px, w, h) {
  const at = (x, y) => { const i = (y * w + x) * 4; return [px[i], px[i + 1], px[i + 2]]; };
  const s = Math.max(2, Math.round(Math.min(w, h) * .02));
  const corners = [at(s, s), at(w - 1 - s, s), at(s, h - 1 - s), at(w - 1 - s, h - 1 - s)];
  const avg = [0, 1, 2].map(k => Math.round(corners.reduce((t, c) => t + c[k], 0) / 4));
  const close = c => c.every((v, k) => Math.abs(v - avg[k]) < 24);
  return corners.every(close) ? avg : null;
}

// Bounding box of everything that isn't the background colour (on a small preview for speed)
function subjectBox(px, w, h, bg) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (Math.abs(px[i] - bg[0]) + Math.abs(px[i + 1] - bg[1]) + Math.abs(px[i + 2] - bg[2]) > 60) {
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
  }
  return x1 < 0 ? null : {x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1};
}

// Turn a plain background into clean white. Starting from the card's edges, it spreads over pixels
// close to the background colour, in small steps so it follows soft shadows and gradients but stops
// at the bag's edge. A light background is only cleaned of near-white tones, so pale bags are never eaten. If it would remove almost everything or almost nothing, it does nothing.
function whiten(g, W, H, bg) {
  const img = g.getImageData(0, 0, W, H), d = img.data, n = W * H;
  const light = Math.min(...bg) > 190;
  const maxD = light ? 30 : 120, stepD = light ? 10 : 16;
  const dist = (i, c0, c1, c2) => Math.abs(d[i] - c0) + Math.abs(d[i + 1] - c1) + Math.abs(d[i + 2] - c2);
  const toBg = i => dist(i * 4, bg[0], bg[1], bg[2]);
  const mask = new Uint8Array(n), stack = [];
  const seed = i => { if (!mask[i] && toBg(i) < maxD) { mask[i] = 1; stack.push(i); } };
  for (let x = 0; x < W; x++) { seed(x); seed((H - 1) * W + x); }
  for (let y = 0; y < H; y++) { seed(y * W); seed(y * W + W - 1); }
  while (stack.length) {
    const i = stack.pop(), x = i % W, a = i * 4;
    for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) {
      if (j < 0 || j >= n || mask[j] || toBg(j) >= maxD) continue;
      if (dist(j * 4, d[a], d[a + 1], d[a + 2]) >= stepD) continue;
      mask[j] = 1; stack.push(j);
    }
  }
  let count = 0; for (let i = 0; i < n; i++) count += mask[i];
  if (count < n * .03 || count > n * .93) return;
  // a coloured or dark background blends into the bag's edge: take 2 more pixels so no outline is left
  if (!light) for (let pass = 0; pass < 2; pass++) {
    const grow = [];
    for (let i = 0; i < n; i++) if (!mask[i]) { const x = i % W; if ((x > 0 && mask[i - 1]) || (x < W - 1 && mask[i + 1]) || mask[i - W] || mask[i + W]) grow.push(i); }
    for (const i of grow) mask[i] = 1;
  }
  // soften the edge: blur the mask a little (two box passes), then blend towards white
  const a = new Float32Array(n), t = new Float32Array(n), R = 2;
  for (let i = 0; i < n; i++) a[i] = mask[i];
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let s = 0, m = 0; for (let k = -R; k <= R; k++) { const xx = x + k; if (xx >= 0 && xx < W) { s += a[y * W + xx]; m++; } } t[y * W + x] = s / m;
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let s = 0, m = 0; for (let k = -R; k <= R; k++) { const yy = y + k; if (yy >= 0 && yy < H) { s += t[yy * W + x]; m++; } } a[y * W + x] = s / m;
    }
  }
  for (let i = 0; i < n; i++) {
    const k = Math.max(a[i], mask[i]); if (!k) continue;
    const p = i * 4; d[p] += (255 - d[p]) * k; d[p + 1] += (255 - d[p + 1]) * k; d[p + 2] += (255 - d[p + 2]) * k;
  }
  g.putImageData(img, 0, 0);
}

// Cut off frames around the picture: straight bands of one colour along an edge (screenshot borders,
// black or white bars, a photo pasted on a bigger canvas), or a thin strip that repeats the same line
// (a slice of another picture left at the edge of a screenshot). A plain background that runs up to the
// bag is not a frame and is kept: a band only counts when the line just inside it is mostly a
// different colour, i.e. the band ends at a straight edge. Returns the area to keep, in full-size pixels.
function frameCrop(bmp, W, H) {
  const ps = Math.min(1, 400 / Math.max(W, H));
  const w = Math.max(1, Math.round(W * ps)), h = Math.max(1, Math.round(H * ps));
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d", {willReadFrequently: true}); g.drawImage(bmp, 0, 0, w, h);
  const px = g.getImageData(0, 0, w, h).data;
  const at = (x, y) => { const i = (y * w + x) * 4; return [px[i], px[i + 1], px[i + 2]]; };
  const near = (a, b, t = 20) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < t;
  let r = {x0: 0, y0: 0, x1: w - 1, y1: h - 1};
  // share of a row (or column) inside r that matches a reference: one colour, or another line pixel by pixel
  const share = (horiz, k, ref) => {
    let n = 0, m = 0;
    const want = typeof ref === "function" ? ref : () => ref;
    if (horiz) for (let x = r.x0; x <= r.x1; x++, m++) n += near(at(x, k), want(x));
    else for (let y = r.y0; y <= r.y1; y++, m++) n += near(at(k, y), want(y));
    return n / Math.max(1, m);
  };
  const avgLine = (horiz, k) => {
    const sum = [0, 0, 0]; let m = 0;
    if (horiz) for (let x = r.x0; x <= r.x1; x++, m++) at(x, k).forEach((v, i) => sum[i] += v);
    else for (let y = r.y0; y <= r.y1; y++, m++) at(k, y).forEach((v, i) => sum[i] += v);
    return sum.map(v => v / Math.max(1, m));
  };
  for (let round = 0; round < 4; round++) {
    let cut = false;
    // [is a row?, first line, step inward, field to move]
    for (const [horiz, start, step, key] of [[true, r.y0, 1, "y0"], [true, r.y1, -1, "y1"], [false, r.x0, 1, "x0"], [false, r.x1, -1, "x1"]]) {
      // one colour along the edge; otherwise the edge line itself, for a strip that repeats it
      const avg = avgLine(horiz, start), plain = share(horiz, start, avg) >= .9;
      const col = plain ? avg : (horiz ? (x => at(x, start)) : (y => at(start, y)));
      let k = start; const lim = horiz ? (step > 0 ? r.y1 : r.y0) : (step > 0 ? r.x1 : r.x0);
      while (k !== lim && share(horiz, k + step, col) >= .9) k += step;
      const span = horiz ? Math.abs(r.y1 - r.y0) : Math.abs(r.x1 - r.x0);
      if (!plain && (Math.abs(k - start) < 3 || Math.abs(k - start) > span * .25)) continue; // not a strip
      // Look a few lines past the band (a picture's edge may be blended into its frame)
      const inner = k + step * Math.max(3, Math.round(span * .015));
      if (span < 20 || (step > 0 ? inner >= lim : inner <= lim)) continue;
      if (share(horiz, inner, col) > .5) continue;              // background runs on past the band: not a frame
      r[key] = inner;                                           // cut there, dropping any blended edge
      cut = true;
    }
    if (!cut) break;
  }
  if (r.x1 - r.x0 < w * .3 || r.y1 - r.y0 < h * .3) return {x: 0, y: 0, w: W, h: H}; // too much: keep all
  return {x: r.x0 / ps, y: r.y0 / ps, w: (r.x1 - r.x0 + 1) / ps, h: (r.y1 - r.y0 + 1) / ps};
}

export async function toBlob(c) {
  let blob = await new Promise(r => c.toBlob(r, "image/webp", .84));
  if (!blob || blob.type !== "image/webp") blob = await new Promise(r => c.toBlob(r, "image/jpeg", .86));
  return blob;
}

export async function compress(file, kind = "gallery") {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("Use a JPG, PNG or WebP photo. iPhone HEIC photos: set Camera > Formats to Most Compatible, or share as JPG.");
  let bmp;
  try { bmp = await createImageBitmap(file, {imageOrientation: "from-image"}); }
  catch { try { bmp = await createImageBitmap(file); } catch { throw new Error("That photo couldn't be opened. Try another file."); } }
  let W = bmp.width, H = bmp.height;
  const c = document.createElement("canvas"), g = c.getContext("2d");

  if (kind !== "product") {
    const scale = Math.min(1, 1600 / Math.max(W, H));
    c.width = Math.round(W * scale); c.height = Math.round(H * scale);
    g.drawImage(bmp, 0, 0, c.width, c.height);
    return toBlob(c);
  }

  // Cut off any frame around the picture, then work on what's inside it
  const f0 = frameCrop(bmp, W, H);
  if (f0.w < W - 2 || f0.h < H - 2) {
    const inner = document.createElement("canvas");
    inner.width = Math.max(1, Math.round(f0.w)); inner.height = Math.max(1, Math.round(f0.h));
    inner.getContext("2d").drawImage(bmp, f0.x, f0.y, f0.w, f0.h, 0, 0, inner.width, inner.height);
    bmp = inner; W = inner.width; H = inner.height;
  }

  // Look at a small copy to find the background and the bag
  const ps = Math.min(1, 320 / Math.max(W, H));
  const p = document.createElement("canvas"); p.width = Math.max(1, Math.round(W * ps)); p.height = Math.max(1, Math.round(H * ps));
  const pg = p.getContext("2d", {willReadFrequently: true}); pg.drawImage(bmp, 0, 0, p.width, p.height);
  const px = pg.getImageData(0, 0, p.width, p.height).data;
  const bg = plainBackground(px, p.width, p.height);
  const box = bg && subjectBox(px, p.width, p.height, bg);
  c.width = CARD_W; c.height = CARD_H;

  if (box && box.w * box.h > p.width * p.height * .04) {
    // Plain background: centre the bag at 90% of the frame. Keep a margin of the photo's own
    // background around it and blend only that margin into a matching fill, so no edge shows.
    const bx = box.x / ps, by = box.y / ps, bw = box.w / ps, bh = box.h / ps;
    const fit = Math.min(CARD_W * .9 / bw, CARD_H * .9 / bh);
    const pad = .5 * Math.max(CARD_W, CARD_H) / fit;
    const cx0 = Math.max(0, bx - pad), cy0 = Math.max(0, by - pad);
    const cx1 = Math.min(W, bx + bw + pad), cy1 = Math.min(H, by + bh + pad);
    const cw = Math.max(1, Math.round((cx1 - cx0) * fit)), ch = Math.max(1, Math.round((cy1 - cy0) * fit));
    const crop = document.createElement("canvas"); crop.width = cw; crop.height = ch;
    const cg = crop.getContext("2d", {willReadFrequently: true});
    cg.imageSmoothingQuality = "high";
    cg.drawImage(bmp, cx0, cy0, cx1 - cx0, cy1 - cy0, 0, 0, cw, ch);
    // fill colour: background-coloured pixels along the crop's edge (never the bag itself)
    const near = [];
    const take = (x, y) => { const d = cg.getImageData(x, y, 1, 1).data; if (Math.abs(d[0] - bg[0]) + Math.abs(d[1] - bg[1]) + Math.abs(d[2] - bg[2]) < 45) near.push(d); };
    for (let i = 0; i < 40; i++) { const x = Math.round(i * (cw - 1) / 39), y = Math.round(i * (ch - 1) / 39); take(x, 0); take(x, ch - 1); take(0, y); take(cw - 1, y); }
    const fill = near.length > 32 ? [0, 1, 2].map(k => Math.round(near.reduce((t, d) => t + d[k], 0) / near.length)) : bg;
    g.fillStyle = `rgb(${fill.join(",")})`; g.fillRect(0, 0, CARD_W, CARD_H);
    // soften the crop's edges, only inside the background margin
    const sx = (bx - cx0) * fit, sy = (by - cy0) * fit;
    const f = Math.max(2, Math.min(sx, sy, cw - (sx + bw * fit), ch - (sy + bh * fit), 60) * .9);
    const mask = document.createElement("canvas"); mask.width = cw; mask.height = ch;
    const mg = mask.getContext("2d");
    if ("filter" in mg) mg.filter = `blur(${f / 2.5}px)`;
    mg.fillStyle = "#000"; mg.fillRect(f, f, cw - 2 * f, ch - 2 * f);
    cg.globalCompositeOperation = "destination-in"; cg.drawImage(mask, 0, 0);
    g.drawImage(crop, Math.round(CARD_W / 2 - (sx + bw * fit / 2)), Math.round(CARD_H / 2 - (sy + bh * fit / 2)));
    whiten(g, CARD_W, CARD_H, fill);
  } else if (W / H < .6 || W / H > 1.5) {
    // Busy background, very tall or very wide photo: show it whole, over a soft blurred copy of itself filling the card
    g.imageSmoothingQuality = "high";
    const cover = Math.max(CARD_W / W, CARD_H / H);
    if ("filter" in g) g.filter = "blur(28px) brightness(.92)";
    g.drawImage(bmp, (CARD_W - W * cover) / 2 - 40, (CARD_H - H * cover) / 2 - 40, W * cover + 80, H * cover + 80);
    g.filter = "none";
    const fit = Math.min(CARD_W / W, CARD_H / H);
    g.drawImage(bmp, Math.round((CARD_W - W * fit) / 2), Math.round((CARD_H - H * fit) / 2), Math.round(W * fit), Math.round(H * fit));
  } else {
    // Busy background: crop to the card shape from the centre
    const r = CARD_W / CARD_H, sw = W / H > r ? H * r : W, sh = W / H > r ? H : W / r;
    g.imageSmoothingQuality = "high";
    g.drawImage(bmp, (W - sw) / 2, (H - sh) / 2, sw, sh, 0, 0, CARD_W, CARD_H);
  }
  return toBlob(c);
}
