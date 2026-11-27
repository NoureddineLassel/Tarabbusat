// مولّد الرسم العلوي: كرة أرضية منقطة بإسقاط عمودي + مسارات من بسكرة نحو العالم
import { geoOrthographic, geoPath, geoGraticule10, geoContains, geoDistance, geoInterpolate } from 'd3-geo';
import { feature } from 'topojson-client';
import fs from 'fs';

const topo = JSON.parse(fs.readFileSync(new URL('../node_modules/world-atlas/land-110m.json', import.meta.url)));
const land = feature(topo, topo.objects.land);

function build(opt) {
  const { W, H, cx, cy, R, rot, step, dotR, cities, origin, planeTo, mini } = opt;
  const proj = geoOrthographic().scale(R).translate([cx, cy]).rotate(rot).clipAngle(90).precision(0.2);
  const center = [-rot[0], -rot[1]];
  const path = geoPath(proj);
  const f = n => Math.round(n * 10) / 10;
  // نقاط اليابسة (توزيع متساوي المساحة تقريبا)
  const near = [], far = [];
  for (let lat = -80; lat <= 84; lat += step) {
    const ls = step / Math.max(0.2, Math.cos(lat * Math.PI / 180));
    for (let lon = -180; lon < 180; lon += ls) {
      const p = [lon, lat];
      if (geoDistance(p, center) > Math.PI / 2 - 0.02) continue;
      if (!geoContains(land, p)) continue;
      const [x, y] = proj(p);
      if (y < -4 || y > H + 4 || x < -4 || x > W + 4) continue;
      const d = geoDistance(p, center);
      (d < 1.05 ? near : far).push(`M${f(x)} ${f(y)}h0`);
    }
  }
  const grat = path(geoGraticule10());
  const sphere = path({ type: 'Sphere' });
  // المسارات: دائرة عظمى مرفوعة فوق السطح
  const lift = (a, b, h) => {
    const ip = geoInterpolate(a, b), pts = [];
    for (let i = 0; i <= 48; i++) {
      const t = i / 48, q = proj(ip(t));
      const k = 1 + h * Math.sin(Math.PI * t);
      pts.push([cx + (q[0] - cx) * k, cy + (q[1] - cy) * k]);
    }
    return pts;
  };
  const toD = pts => 'M' + pts.map(p => f(p[0]) + ' ' + f(p[1])).join('L');
  const o = proj(origin.ll);
  const arcs = cities.map(c => ({ d: toD(lift(origin.ll, c.ll, c.h || 0.12)), main: c.main, p: proj(c.ll), name: c.name }));
  // الطائرة عند نهاية مسار يتجه خارج الكرة
  const pa = lift(origin.ll, planeTo.ll, planeTo.h);
  const cut = Math.round(pa.length * planeTo.at);
  const pp = pa[cut], pq = pa[cut + 1];
  const ang = Math.atan2(pq[1] - pp[1], pq[0] - pp[0]) * 180 / Math.PI;
  return { W, H, near, far, grat, sphere, arcs, o, plane: { d: toD(pa.slice(0, cut + 1)), x: pp[0], y: pp[1], ang }, mini, cx, cy, R };
}

function svg(g, cls, uid) {
  const f = n => Math.round(n * 10) / 10;
  const star = (x, y, s) => { // نجمة ثمانية (خاتم سليمان): مربعان متراكبان — زخرفة زليج خفيفة
    const a = s / 2, c = a * Math.SQRT2;
    return `M${x - a} ${y - a}H${x + a}V${y + a}H${x - a}Z M${x} ${y - c}L${x + c} ${y}L${x} ${y + c}L${x - c} ${y}Z`;
  };
  const planeD = 'M14 0 6 1.4 1.5 8H-.6L1.8 1.6-4.2 1.9-6 4.4h-1.4L-6.6 0l-.8-4.4H-6l1.8 2.5 6 .3L-.6-8h2.1L6-1.4z';
  const id = s => `${s}-${uid}`;
  return `<svg class="${cls}" viewBox="0 0 ${g.W} ${g.H}" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
<defs>
<radialGradient id="${id('sph')}" cx="38%" cy="22%" r="80%"><stop offset="0" stop-color="var(--panel)" stop-opacity=".95"/><stop offset=".5" stop-color="var(--brand-2)"/><stop offset="1" stop-color="var(--brand)" stop-opacity=".38"/></radialGradient>
<linearGradient id="${id('arc')}" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="var(--accent)"/><stop offset="1" stop-color="var(--brand)"/></linearGradient>
${g.mini ? '' : `<pattern id="${id('zl')}" width="44" height="44" patternUnits="userSpaceOnUse"><path d="${star(22, 22, 20)}" fill="none" stroke="var(--brand)" stroke-width=".8"/></pattern>
<linearGradient id="${id('fade')}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".2" stop-color="#fff" stop-opacity="1"/><stop offset=".8" stop-color="#fff" stop-opacity="1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<mask id="${id('m')}"><rect width="${g.W}" height="${g.H}" fill="url(#${id('fade')})"/></mask>`}
<clipPath id="${id('clip')}"><path d="${g.sphere}"/></clipPath>
</defs>
${g.mini ? '' : `<rect width="${g.W}" height="${g.H}" fill="url(#${id('zl')})" opacity=".07" mask="url(#${id('m')})"/>`}
<path d="${g.sphere}" fill="url(#${id('sph')})"/>
<g clip-path="url(#${id('clip')})">
<path d="${g.grat}" fill="none" stroke="var(--brand)" stroke-opacity=".18" stroke-width=".8"/>
<path d="${g.far.join('')}" stroke="var(--brand)" stroke-opacity=".42" stroke-width="${g.mini ? 2.8 : 2.7}" stroke-linecap="round"/>
<path d="${g.near.join('')}" stroke="var(--brand)" stroke-opacity=".85" stroke-width="${g.mini ? 2.8 : 2.7}" stroke-linecap="round"/>
</g>
<path d="${g.sphere}" fill="none" stroke="var(--brand)" stroke-opacity=".35" stroke-width="1"/>
<g fill="none" stroke-linecap="round">
${g.arcs.map(a => `<path d="${a.d}" stroke="${a.main ? `url(#${id('arc')})` : 'var(--ink)'}" stroke-opacity="${a.main ? 1 : .45}" stroke-width="${a.main ? 1.8 : 1.1}" ${a.main ? '' : 'stroke-dasharray="1 4"'}/>`).join('\n')}
<path d="${g.plane.d}" stroke="url(#${id('arc')})" stroke-width="1.8"/>
</g>
${g.arcs.map(a => `<circle cx="${f(a.p[0])}" cy="${f(a.p[1])}" r="${g.mini ? 3.2 : 2.6}" fill="var(--panel)" stroke="var(--ink)" stroke-width="1.3"/>`).join('')}
<g class="hero-origin"><circle class="pulse" cx="${f(g.o[0])}" cy="${f(g.o[1])}" r="9" fill="var(--accent)" opacity=".25"/><circle cx="${f(g.o[0])}" cy="${f(g.o[1])}" r="4.2" fill="var(--accent)" stroke="var(--panel)" stroke-width="1.6"/></g>
${g.mini ? '' : `<text class="hero-label" x="${f(g.o[0] - 10)}" y="${f(g.o[1] + 4)}" text-anchor="end" direction="ltr" font-size="11.5" font-weight="700" fill="var(--ink)" stroke="var(--panel)" stroke-width="3" paint-order="stroke" stroke-linejoin="round">{{ORIGIN}}</text>`}
<g transform="translate(${f(g.plane.x)} ${f(g.plane.y)}) rotate(${f(g.plane.ang)}) scale(${g.mini ? 1.15 : 1.25})"><path d="${planeD}" fill="var(--ink)" stroke="var(--panel)" stroke-width=".8" stroke-linejoin="round"/></g>
</svg>`;
}

const cities = [
  { name: 'Paris', ll: [2.35, 48.86], h: .16 },
  { name: 'Madrid', ll: [-3.7, 40.42], h: .1 },
  { name: 'Roma', ll: [12.5, 41.9], h: .09 },
  { name: 'Istanbul', ll: [28.98, 41.01], h: .14 },
  { name: 'Montreal', ll: [-73.57, 45.5], h: .22, main: true },
  { name: 'Moscow', ll: [37.6, 55.75], h: .2 }
];
const origin = { ll: [5.73, 34.85] }; // بسكرة
const hero = build({ W: 680, H: 160, cx: 340, cy: 330, R: 300, rot: [-6, 6, 0], step: 1.6, cities, origin, planeTo: { ll: [60, 56], h: .26, at: .5 }, mini: false });
const mini = build({ W: 200, H: 200, cx: 100, cy: 100, R: 84, rot: [-5, -28, 0], step: 4.2, cities: cities.slice(0, 5).map(c => ({ ...c, h: (c.h || .1) * 1.4 })), origin, planeTo: { ll: [50, 58], h: .5, at: .8 }, mini: true });
const out = `/* رسوم متجهية مولّدة من بيانات Natural Earth (عبر world-atlas) — تتلون بمتغيرات الثيم */
(function (g) {
  g.HERO_ART = ${JSON.stringify(svg(hero, 'hero-art', 'h'))};
  g.MINI_GLOBE = ${JSON.stringify(svg(mini, 'side-art', 'm'))};
})(typeof window !== 'undefined' ? window : globalThis);
`;
fs.writeFileSync(process.argv[2], out);
console.log('near', hero.near.length, 'far', hero.far.length, 'mini', mini.near.length + mini.far.length, 'bytes', out.length);
