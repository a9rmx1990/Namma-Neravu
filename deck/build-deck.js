// Namma Neravu deck: same 9-slide story and notes as "Namma Neravu final deck.pptx", rebuilt as editable slides.
const pptxgen = require('pptxgenjs');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const L = require('lucide-react');
const sharp = require('sharp');
const fs = require('fs');
const { applyTheme } = require(process.env.SKILL + '/scripts/apply_theme.js');

const OUT = process.argv[2];
const LOGO = '/home/a9rmx_1990/crack/coderush/namma-neravu-docs/public/logo.svg';

// The app's own tokens (src/index.css): navy leads, the logo's orange / green / blue are accents.
const HEX = { navy: '0F2949', navy7: '1B3A62', ink: '1F2A37', muted: '5A6675', line: 'DCE2EA', card: 'F3F5F8', blue: '0070C0', green: '3A8E5C', orange: 'F2A33A', white: 'FFFFFF' };
const THEME = {
  name: 'Namma Neravu', headFontFace: 'Cambria', bodyFontFace: 'Calibri',
  colors: { dk1: HEX.ink, lt1: HEX.white, dk2: HEX.navy, lt2: HEX.card, accent1: HEX.blue, accent2: HEX.orange, accent3: HEX.green, accent4: HEX.muted, accent5: HEX.line, accent6: HEX.navy7, hlink: HEX.blue, folHlink: HEX.navy7 },
};

const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 in
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
pres.title = 'Namma Neravu';
pres.author = 'Team MEGA';
const C = pres.SchemeColor;
const ACC = { blue: C.accent1, orange: C.accent2, green: C.accent3, navy: C.text2 };

async function icon(name, hex, stroke = 2) {
  const svg = renderToStaticMarkup(React.createElement(L[name], { color: `#${hex}`, size: 256, strokeWidth: stroke }));
  return `image/png;base64,${(await sharp(Buffer.from(svg)).png().toBuffer()).toString('base64')}`;
}

// Text box: no inner padding, so text lines up with the shapes around it.
const text = (slide, t, o) => slide.addText(t, { isTextBox: true, margin: 0, valign: 'top', fontSize: 15, color: C.text1, ...o });

// The deck's one motif: a lucide icon (white) in a filled circle.
async function badge(slide, name, x, y, d, fill, objectName) {
  slide.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color: fill }, line: { type: 'none' }, objectName: `${objectName} circle` });
  const p = d * 0.25;
  slide.addImage({ data: await icon(name, HEX.white), x: x + p, y: y + p, w: d - 2 * p, h: d - 2 * p, objectName: `${objectName} icon`, altText: '' });
}
const card = (slide, x, y, w, h, objectName, fill = C.background2) =>
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.12, fill: { color: fill }, line: { type: 'none' }, objectName });

(async () => {
  const logo = `image/png;base64,${(await sharp(fs.readFileSync(LOGO), { density: 600 }).resize(768, 768).png().toBuffer()).toString('base64')}`;

  // ---- Layouts -------------------------------------------------------------
  pres.defineSlideMaster({
    title: 'Title', background: { color: C.text2 },
    objects: [{ placeholder: { options: { name: 'title', type: 'title', x: 0.8, y: 1.35, w: 7.4, h: 1.1, fontFace: 'Cambria', fontSize: 54, bold: true, color: C.background1, valign: 'bottom', align: 'left', margin: 0 }, text: '' } }],
  });
  pres.defineSlideMaster({
    title: 'Closing', background: { color: C.text2 },
    objects: [{ placeholder: { options: { name: 'title', type: 'title', x: 0.8, y: 1.3, w: 7.6, h: 2.7, fontFace: 'Cambria', fontSize: 44, bold: true, color: C.background1, valign: 'bottom', align: 'left', margin: 0, lineSpacingMultiple: 1.05 }, text: '' } }],
  });
  pres.defineSlideMaster({
    title: 'Content', background: { color: C.background1 },
    objects: [
      { placeholder: { options: { name: 'title', type: 'title', x: 0.6, y: 0.45, w: 10.8, h: 0.85, fontFace: 'Cambria', fontSize: 34, bold: true, color: C.text2, valign: 'middle', align: 'left', margin: 0 }, text: '' } },
      { image: { data: logo, x: 12.13, y: 0.5, w: 0.62, h: 0.62, altText: 'Namma Neravu logo' } },
      { text: { text: 'Namma Neravu  ·  Team MEGA', options: { x: 0.6, y: 6.95, w: 5, h: 0.3, fontSize: 10, color: C.accent4, margin: 0, valign: 'middle' } } },
    ],
    slideNumber: { x: 12.15, y: 6.95, w: 0.6, h: 0.3, fontSize: 10, color: C.accent4, align: 'right', margin: 0 },
  });

  // ---- 1. Title ------------------------------------------------------------
  pres.addSection({ title: 'Opening' });
  let s = pres.addSlide({ masterName: 'Title', sectionTitle: 'Opening' });
  s.addText('Namma Neravu', { placeholder: 'title' });
  text(s, 'ನಮ್ಮ ನೆರವು  ·  Our Help', { x: 0.8, y: 2.6, w: 7.4, h: 0.5, fontSize: 22, color: C.accent2, objectName: 'Name in Kannada' });
  text(s, 'Verified NGOs. Verified volunteers. Real help, nearby.', { x: 0.8, y: 3.2, w: 7.4, h: 0.45, fontSize: 19, color: C.accent5, objectName: 'Tagline' });
  const label = (t, x, y, w) => text(s, t.toUpperCase(), { x, y, w, h: 0.25, fontSize: 10, bold: true, charSpacing: 1.5, color: C.accent5, objectName: `${t} label` });
  const value = (t, x, y, w, h = 0.35, size = 15) => text(s, t, { x, y, w, h, fontSize: size, color: C.background1, objectName: `${t.slice(0, 30)} value` });
  label('Problem statement', 0.8, 4.35, 7.4);
  value('People who want to volunteer can’t easily find trusted, nearby NGO activities, and NGOs can’t find reliable, verified volunteers.', 0.8, 4.65, 7.4, 0.8);
  [['Theme', 'Social wellbeing and goodness', 3.2], ['Category', 'Software', 1.5], ['Team', 'MEGA', 1.2], ['Team ID', '72', 1.0]]
    .reduce((x, [k, v, w]) => { label(k, x, 5.8, w); value(v, x, 6.1, w); return x + w + 0.3; }, 0.8);
  s.addImage({ data: logo, x: 8.95, y: 1.55, w: 3.6, h: 3.6, objectName: 'Logo', altText: 'Namma Neravu logo: three people, the society, the NGO and the volunteer, around a heart' });
  s.addNotes('Namma Neravu means “Our Help” in Kannada. The logo shows three people, the society, the NGO and the volunteer, joined in a circle around a heart: a community coming together to help.');

  // ---- 2. Problem ----------------------------------------------------------
  pres.addSection({ title: 'Problem and solution' });
  s = pres.addSlide({ masterName: 'Content', sectionTitle: 'Problem and solution' });
  s.addText('Problem statement', { placeholder: 'title' });
  text(s, 'People who want to volunteer can’t easily find trusted, nearby NGO activities that fit their time, while NGOs struggle to find reliable, verified volunteers, and community requests for help often go unheard.',
    { x: 0.6, y: 1.55, w: 11.6, h: 1.35, fontFace: 'Cambria', fontSize: 22, color: C.text2, objectName: 'Problem statement' });
  const who = [
    ['Volunteers', 'Don’t know where to help or which NGOs to trust.', 'HandHeart', ACC.blue],
    ['NGOs', 'Can’t find reliable volunteers or check who turns up.', 'Building2', ACC.green],
    ['People in need', 'Have no easy way to ask, and rarely hear back.', 'MessageCircleQuestion', ACC.orange],
  ];
  for (const [i, [name, desc, ic, col]] of who.entries()) {
    const x = 0.6 + i * (3.85 + 0.27);
    card(s, x, 3.35, 3.85, 2.75, `${name} card`);
    await badge(s, ic, x + 0.35, 3.7, 0.8, col, name);
    text(s, name, { x: x + 0.35, y: 4.8, w: 3.15, h: 0.45, fontSize: 20, bold: true, color: C.text2, objectName: `${name} heading` });
    text(s, desc, { x: x + 0.35, y: 5.3, w: 3.15, h: 0.9, fontSize: 16, objectName: `${name} text` });
  }
  s.addNotes('Read the problem statement, then name the three groups it affects.');

  // ---- 3. Solution ---------------------------------------------------------
  s = pres.addSlide({ masterName: 'Content', sectionTitle: 'Problem and solution' });
  s.addText('Proposed solution', { placeholder: 'title' });
  text(s, 'Verified NGOs turn community needs into group activities. Verified neighbours claim them in one tap.',
    { x: 0.6, y: 1.55, w: 11.6, h: 0.9, fontFace: 'Cambria', fontSize: 22, color: C.text2, objectName: 'Solution in one line' });
  text(s, 'HOW IT WORKS', { x: 0.6, y: 2.85, w: 4, h: 0.3, fontSize: 11, bold: true, charSpacing: 1.5, color: C.accent4, objectName: 'How it works label' });
  const steps = [['Request', 'Someone asks an NGO for help'], ['Post', 'The NGO publishes an activity'], ['Claim', 'Nearby volunteers join in one tap'], ['Check in', 'QR scan at the venue'], ['Confirm', 'NGO confirms, request closed']];
  const colW = 12.1 / steps.length;
  s.addShape(pres.shapes.LINE, { x: 0.6 + colW / 2, y: 3.85, w: colW * (steps.length - 1), h: 0, line: { color: C.accent5, width: 2 }, objectName: 'Flow line' });
  steps.forEach(([name, desc], i) => {
    const cx = 0.6 + i * colW + colW / 2;
    s.addShape(pres.shapes.OVAL, { x: cx - 0.4, y: 3.45, w: 0.8, h: 0.8, fill: { color: i === 3 ? C.accent2 : C.text2 }, line: { color: C.background1, width: 3 }, objectName: `Step ${i + 1} circle` });
    text(s, String(i + 1), { x: cx - 0.4, y: 3.45, w: 0.8, h: 0.8, align: 'center', valign: 'middle', fontFace: 'Cambria', fontSize: 24, bold: true, color: i === 3 ? C.text2 : C.background1, objectName: `Step ${i + 1} number` });
    text(s, name, { x: cx - colW / 2 + 0.1, y: 4.5, w: colW - 0.2, h: 0.45, align: 'center', fontSize: 19, bold: true, color: C.text2, objectName: `Step ${i + 1} name` });
    text(s, desc, { x: cx - colW / 2 + 0.15, y: 5.0, w: colW - 0.3, h: 0.8, align: 'center', fontSize: 15, objectName: `Step ${i + 1} text` });
  });
  card(s, 0.6, 6.0, 12.1, 0.65, 'Tracking note card');
  s.addImage({ data: await icon('Route', HEX.navy), x: 0.85, y: 6.14, w: 0.37, h: 0.37, objectName: 'Tracking icon', altText: '' });
  text(s, 'The person who asked can track the status of their request at every step.', { x: 1.42, y: 6.0, w: 11, h: 0.65, valign: 'middle', fontSize: 16, color: C.text2, objectName: 'Tracking note' });
  s.addNotes('The idea in one line, then the five steps from a request to confirmed help. The requester can track the status the whole way.');

  // ---- 4. What NGOs can post -----------------------------------------------
  s = pres.addSlide({ masterName: 'Content', sectionTitle: 'Problem and solution' });
  s.addText('What NGOs can post', { placeholder: 'title' });
  const kinds = [
    ['Group sessions', 'Upskilling for children’s homes and digital skills for seniors, at the NGO’s centre.', 'Users', ACC.blue],
    ['Clean-up drives', 'Rivers, lakes and public places, with group sign-ups for colleges and companies.', 'Waves', ACC.green],
    ['Blood donation camps', 'Run with a licensed blood centre that screens donors on the day.', 'Droplet', ACC.orange],
    ['Awareness campaigns', 'Health, safety and environment walks, stalls and street plays.', 'Megaphone', ACC.navy],
  ];
  for (const [i, [name, desc, ic, col]] of kinds.entries()) {
    const x = 0.6 + (i % 2) * (5.9 + 0.3);
    const y = 1.65 + Math.floor(i / 2) * (2.0 + 0.3);
    card(s, x, y, 5.9, 2.0, `${name} card`);
    await badge(s, ic, x + 0.35, y + 0.35, 0.8, col, name);
    text(s, name, { x: x + 1.45, y: y + 0.35, w: 4.2, h: 0.45, fontSize: 20, bold: true, color: C.text2, objectName: `${name} heading` });
    text(s, desc, { x: x + 1.45, y: y + 0.85, w: 4.2, h: 0.95, fontSize: 15, objectName: `${name} text` });
  }
  s.addImage({ data: await icon('ShieldCheck', HEX.green), x: 0.6, y: 6.3, w: 0.36, h: 0.36, objectName: 'Group-only icon', altText: '' });
  text(s, [{ text: 'Group activities only: ', options: { bold: true, color: C.text2 } }, { text: 'no one-on-one requests and no home visits.' }],
    { x: 1.1, y: 6.28, w: 11, h: 0.4, valign: 'middle', fontSize: 16, objectName: 'Group-only rule' });
  s.addNotes('Everything is group-based and run by the NGO, which keeps volunteers and beneficiaries safe.');

  // ---- 5. Trust and safety -------------------------------------------------
  pres.addSection({ title: 'Trust and difference' });
  s = pres.addSlide({ masterName: 'Content', sectionTitle: 'Trust and difference' });
  s.addText('Trust and safety', { placeholder: 'title' });
  const pillars = [
    ['Verified NGOs', 'PAN + Darpan ID', 'Checked with a manual review before they can post.', 'BadgeCheck', ACC.navy],
    ['Verified volunteers', 'Phone OTP, once', 'Verified at sign-up; every claim after that is one tap.', 'Smartphone', ACC.blue],
    ['Safe by design', 'Group-only, at NGO venues', 'Staff present, no PINs or OTPs asked, no photos of beneficiaries.', 'ShieldCheck', ACC.green],
  ];
  for (const [i, [kicker, head, desc, ic, col]] of pillars.entries()) {
    const x = 0.6 + i * (3.85 + 0.27);
    card(s, x, 1.65, 3.85, 3.45, `${kicker} card`);
    await badge(s, ic, x + 0.35, 1.95, 0.8, col, kicker);
    text(s, kicker.toUpperCase(), { x: x + 0.35, y: 2.95, w: 3.15, h: 0.3, fontSize: 11, bold: true, charSpacing: 1.5, color: C.accent4, objectName: `${kicker} label` });
    text(s, head, { x: x + 0.35, y: 3.3, w: 3.15, h: 0.75, fontSize: 21, bold: true, color: C.text2, objectName: `${kicker} heading` });
    text(s, desc, { x: x + 0.35, y: 4.1, w: 3.15, h: 0.9, fontSize: 15, objectName: `${kicker} text` });
  }
  card(s, 0.6, 5.35, 12.1, 1.2, 'Accountability card', C.text2);
  s.addImage({ data: await icon('FileLock2', HEX.orange), x: 0.95, y: 5.67, w: 0.56, h: 0.56, objectName: 'Accountability icon', altText: '' });
  text(s, [{ text: 'Accountability: ', options: { bold: true, color: C.accent2 } }, { text: 'every check-in is logged and can’t be edited, so if anything goes wrong, there’s a clear record.' }],
    { x: 1.8, y: 5.35, w: 10.6, h: 1.2, valign: 'middle', fontSize: 18, color: C.background1, objectName: 'Accountability text' });
  s.addNotes('Only verified NGOs can post. Every volunteer is tied to a verified phone number, and every visit is logged. The log is shared only with police on a lawful request.');

  // ---- 6. What sets us apart -----------------------------------------------
  s = pres.addSlide({ masterName: 'Content', sectionTitle: 'Trust and difference' });
  s.addText('What sets us apart', { placeholder: 'title' });
  const rows = [
    ['“I’m free now”', 'Pick your area and free time, get the 3 best activities to join', 'Clock'],
    ['Request tracking', 'People in need finally know what happened to their request', 'ListChecks'],
    ['Verified on both sides', 'No fake NGOs, no anonymous volunteers', 'BadgeCheck'],
    ['QR check-in + NGO confirmation', 'Volunteer hours are proven, not self-reported', 'QrCode'],
    ['Neighbourhood need map', 'Shows which areas need help the most', 'Map'],
    ['English and ಕನ್ನಡ', 'Seniors and local communities use their own language', 'Languages'],
  ];
  text(s, 'FEATURE', { x: 1.35, y: 1.55, w: 4, h: 0.3, fontSize: 11, bold: true, charSpacing: 1.5, color: C.accent4, objectName: 'Feature column label' });
  text(s, 'PROBLEM IT SOLVES', { x: 5.9, y: 1.55, w: 5, h: 0.3, fontSize: 11, bold: true, charSpacing: 1.5, color: C.accent4, objectName: 'Problem column label' });
  for (const [i, [feat, solves, ic]] of rows.entries()) {
    const y = 1.95 + i * 0.78;
    s.addShape(pres.shapes.LINE, { x: 0.6, y, w: 12.1, h: 0, line: { color: C.accent5, width: 0.75 }, objectName: `Row ${i + 1} rule` });
    s.addShape(pres.shapes.OVAL, { x: 0.6, y: y + 0.15, w: 0.48, h: 0.48, fill: { color: C.background2 }, line: { type: 'none' }, objectName: `${feat} circle` });
    s.addImage({ data: await icon(ic, HEX.navy), x: 0.71, y: y + 0.26, w: 0.26, h: 0.26, objectName: `${feat} icon`, altText: '' });
    text(s, feat, { x: 1.35, y, w: 4.35, h: 0.78, valign: 'middle', fontSize: 17, bold: true, color: C.text2, objectName: `${feat} name` });
    text(s, solves, { x: 5.9, y, w: 6.8, h: 0.78, valign: 'middle', fontSize: 16, objectName: `${feat} benefit` });
  }
  s.addNotes('Other platforms list opportunities. We close the loop, from a real request to verified help. “I’m free now” uses simple scoring: same area, fits your time, matching skills.');

  // ---- 7. Technical approach -----------------------------------------------
  pres.addSection({ title: 'Delivery and impact' });
  s = pres.addSlide({ masterName: 'Content', sectionTitle: 'Delivery and impact' });
  s.addText('Technical approach', { placeholder: 'title' });
  text(s, 'How it will work behind the scenes', { x: 0.6, y: 1.35, w: 8, h: 0.4, fontSize: 18, color: C.accent4, objectName: 'Subtitle' });
  const parts = [
    ['Apps', 'A volunteer app, an NGO dashboard and a simple request form.', 'LayoutDashboard', ACC.blue],
    ['Secure login', 'Users verify with a phone OTP once and stay signed in.', 'KeyRound', ACC.navy],
    ['Smart platform', 'Matches activities, books places, checks people in and confirms help.', 'Workflow', ACC.green],
    ['Safe records', 'A secure database with a log that can’t be edited.', 'DatabaseZap', ACC.orange],
  ];
  const bw = 2.78; const gap = (12.1 - 4 * bw) / 3;
  for (const [i, [name, desc, ic, col]] of parts.entries()) {
    const x = 0.6 + i * (bw + gap);
    card(s, x, 2.05, bw, 2.85, `${name} card`);
    await badge(s, ic, x + 0.3, 2.35, 0.75, col, name);
    text(s, name, { x: x + 0.3, y: 3.3, w: bw - 0.6, h: 0.45, fontSize: 19, bold: true, color: C.text2, objectName: `${name} heading` });
    text(s, desc, { x: x + 0.3, y: 3.8, w: bw - 0.6, h: 1.0, fontSize: 14, objectName: `${name} text` });
    if (i < 3) s.addImage({ data: await icon('ChevronRight', HEX.muted, 2.5), x: x + bw + (gap - 0.3) / 2, y: 3.32, w: 0.3, h: 0.3, objectName: `Arrow ${i + 1}`, altText: '' });
  }
  text(s, 'WE WILL BUILD IT WITH', { x: 0.6, y: 5.3, w: 6, h: 0.3, fontSize: 11, bold: true, charSpacing: 1.5, color: C.accent4, objectName: 'Stack label' });
  const chips = [['React', 'the web app', 'Atom', 2.85], ['Firebase', 'login, database and notifications', 'Flame', 4.55], ['Any phone', 'no download needed', 'Smartphone', 3.95]];
  let cx = 0.6;
  for (const [k, v, ic, w] of chips) {
    card(s, cx, 5.72, w, 0.75, `${k} chip`);
    s.addImage({ data: await icon(ic, HEX.navy), x: cx + 0.25, y: 5.92, w: 0.35, h: 0.35, objectName: `${k} icon`, altText: '' });
    text(s, [{ text: `${k}  `, options: { bold: true, color: C.text2 } }, { text: v }], { x: cx + 0.75, y: 5.72, w: w - 0.9, h: 0.75, valign: 'middle', fontSize: 15, objectName: `${k} chip text` });
    cx += w + 0.375;
  }
  s.addNotes('Keep it simple: this is what we will build. People will use the apps, log in once with their phone, the platform will handle matching, booking and check-ins, and everything will be stored safely. If judges ask: claims will use a database transaction so two people can’t take the last spot, and QR codes will be signed and expire after the event.');

  // ---- 8. Impact -----------------------------------------------------------
  s = pres.addSlide({ masterName: 'Content', sectionTitle: 'Delivery and impact' });
  s.addText('Impact and link to the theme', { placeholder: 'title' });
  const gains = [
    ['Volunteers', 'A verified record of hours for college and work, and badges for each neighbourhood.', 'Award', ACC.blue],
    ['NGOs', 'Reliable, verified volunteers and impact reports for donors and CSR partners.', 'TrendingUp', ACC.green],
    ['People in need', 'One trusted place to ask for help, with a clear status until it’s done.', 'HeartHandshake', ACC.orange],
  ];
  for (const [i, [name, desc, ic, col]] of gains.entries()) {
    const y = 1.7 + i * 1.65;
    await badge(s, ic, 0.6, y, 0.8, col, name);
    text(s, name, { x: 1.7, y: y - 0.02, w: 6.0, h: 0.45, fontSize: 20, bold: true, color: C.text2, objectName: `${name} heading` });
    text(s, desc, { x: 1.7, y: y + 0.45, w: 6.0, h: 0.85, fontSize: 16, objectName: `${name} text` });
  }
  card(s, 8.2, 1.7, 4.5, 4.85, 'Theme card', C.text2);
  text(s, 'SOCIAL WELLBEING AND GOODNESS', { x: 8.6, y: 2.1, w: 3.7, h: 0.6, fontSize: 12, bold: true, charSpacing: 1.5, color: C.accent2, objectName: 'Theme label' });
  text(s, 'We turn good intentions into safe, verified help for children, seniors, patients and the environment, close to home.',
    { x: 8.6, y: 2.75, w: 3.7, h: 3.45, valign: 'middle', fontFace: 'Cambria', fontSize: 26, color: C.background1, objectName: 'Theme statement' });
  s.addNotes('Every side gains something real, and together that is social wellbeing and goodness in action.');

  // ---- 9. Closing ----------------------------------------------------------
  pres.addSection({ title: 'Close' });
  s = pres.addSlide({ masterName: 'Closing', sectionTitle: 'Close' });
  s.addText('Verified NGOs.\nVerified volunteers.\nReal help, nearby.', { placeholder: 'title' });
  text(s, 'ಧನ್ಯವಾದಗಳು  ·  Thank you', { x: 0.8, y: 4.45, w: 7.4, h: 0.55, fontSize: 26, color: C.accent2, objectName: 'Thank you' });
  text(s, 'Team MEGA  ·  Team ID 72', { x: 0.8, y: 5.15, w: 7.4, h: 0.4, fontSize: 17, color: C.accent5, objectName: 'Team' });
  s.addImage({ data: logo, x: 8.95, y: 1.55, w: 3.6, h: 3.6, objectName: 'Logo', altText: 'Namma Neravu logo' });
  s.addNotes('End on the tagline and thank the judges.');

  await pres.writeFile({ fileName: OUT });
  await applyTheme(OUT, THEME);
  console.log('wrote', OUT);
})().catch((e) => { console.error(e); process.exit(1); });
