// باركود Code 128 (رسم ومسح)
export const P = '212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112'.split(' ');

export function encode(code) {             // Code 128 مجموعة B
  const v = [104, ...[...code].map((c) => c.charCodeAt(0) - 32)];
  return [...v, v.reduce((a, x, i) => a + x * (i || 1), 0) % 103, 106];
}
export function barcodeSVG(code) {
  let x = 10, r = '';
  for (const s of encode(code)) [...P[s]].forEach((w, i) => { if (i % 2 === 0) r += `<rect x="${x}" width="${w}" height="44"/>`; x += +w; });
  return `<svg class="bc" viewBox="0 0 ${x + 10} 44" preserveAspectRatio="none" shape-rendering="crispEdges">${r}</svg>`;
}

// قارئ الباركود يكتب كلوحة مفاتيح: لو كانت اللغة عربية تتحول الحروف، فنعيدها للإنجليزية
const AR = { 'ش': 'A', 'ؤ': 'C', 'ي': 'D', 'ث': 'E', 'ب': 'F', 'ل': 'G', 'ا': 'H', 'ه': 'I', 'ت': 'J', 'ن': 'K', 'م': 'L', 'ة': 'M', 'ى': 'N', 'خ': 'O', 'ح': 'P', 'ض': 'Q', 'ق': 'R', 'س': 'S', 'ف': 'T', 'ع': 'U', 'ر': 'V', 'ص': 'W', 'ء': 'X', 'غ': 'Y', 'ئ': 'Z' };
export const normCode = (s) => String(s || '').trim().replace(/لا/g, 'B').replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 1632)
  .replace(/[\u0600-\u06FF]/g, (c) => AR[c] || '').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);

let ac;
export function beep(ok = true) {
  try { ac ||= new AudioContext(); const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = ok ? 1150 : 260; g.gain.value = .08; o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + (ok ? .08 : .25)); } catch { /* بلا صوت */ }
  navigator.vibrate?.(ok ? 40 : 160);
}

const load = (src) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('تعذر تحميل قارئ الكاميرا، تحقق من الإنترنت')); document.head.append(s); });

// يشغّل الكاميرا داخل box ويستدعي onCode لكل كود. يعيد دالة الإيقاف.
export async function cameraScan(box, onCode) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('الكاميرا غير متاحة هنا، اكتب الكود أو استخدم قارئ الباركود');
  let last = '', at = 0;
  const hit = (c) => { const n = normCode(c); if (!n || (n === last && Date.now() - at < 1800)) return; last = n; at = Date.now(); onCode(n); };
  const denied = (e) => { throw new Error(/NotAllowed|Permission/i.test(`${e?.name}${e}`) ? 'اسمح للموقع باستخدام الكاميرا من إعدادات المتصفح' : 'تعذر تشغيل الكاميرا'); };
  if ('BarcodeDetector' in window && (await BarcodeDetector.getSupportedFormats()).includes('code_128')) {
    const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } }).catch(denied);
    const v = document.createElement('video'); v.playsInline = true; v.muted = true; v.srcObject = st; box.append(v); await v.play();
    const det = new BarcodeDetector({ formats: ['code_128', 'ean_13', 'ean_8', 'upc_a', 'code_39', 'qr_code'] }); let on = true;
    (async () => { while (on) { try { for (const r of await det.detect(v)) hit(r.rawValue); } catch { /* إطار غير جاهز */ } await new Promise((r) => setTimeout(r, 120)); } })();
    return () => { on = false; st.getTracks().forEach((t) => t.stop()); };
  }
  if (!window.Html5Qrcode) await load('https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/html5-qrcode.min.js');   // آيفون وسفاري
  box.id = 'cam-box'; const q = new window.Html5Qrcode('cam-box');
  await q.start({ facingMode: 'environment' }, { fps: 10, qrbox: (w, hh) => ({ width: Math.floor(w * .85), height: Math.floor(hh * .45) }) }, hit, () => {}).catch(denied);
  return () => q.stop().catch(() => {});
}
