/* Lecture d'un CV PDF ou Word envoyé par un inconnu. Ce programme est lancé à part par l'application :
   mémoire et durée limitées, aucune variable d'environnement (donc aucun secret), rien écrit sur le
   disque. Il lit le fichier sur son entrée et rend du JSON sur sa sortie.
   --ocr : reconnaître le texte d'un PDF numérisé, sur cette machine, sans aucun service extérieur.
   --photo : proposer l'image qui ressemble à une photo d'identité. */
import { createRequire } from 'node:module';
import path from 'node:path';
import { inflateRawSync } from 'node:zlib';
import sharp from 'sharp';
import { extractImages, getDocumentProxy, getResolvedPDFJS } from 'unpdf';

const options = new Set(process.argv.slice(2));
const OCR_PAGES = 3;

const MAX_PAGES = 15;
const MAX_LINES = 3000;
const MAX_PART = 8 * 1024 * 1024;

class Refused extends Error {
  constructor(code) { super(code); this.code = code; }
}

/* ---------- Word ---------- */

/* Lecture minimale d'une archive ZIP, avec une taille décompressée plafonnée (« bombe » ZIP). */
function unzip(data) {
  let end = -1;
  for (let i = data.length - 22; i >= Math.max(0, data.length - 66_000); i--) if (data.readUInt32LE(i) === 0x06054b50) { end = i; break; }
  if (end < 0) throw new Refused('UNREADABLE');
  const count = data.readUInt16LE(end + 10);
  if (count > 1000) throw new Refused('UNREADABLE');
  const entries = new Map();
  let at = data.readUInt32LE(end + 16);
  for (let i = 0; i < count; i++) {
    if (data.readUInt32LE(at) !== 0x02014b50) throw new Refused('UNREADABLE');
    const flags = data.readUInt16LE(at + 8), method = data.readUInt16LE(at + 10), size = data.readUInt32LE(at + 20);
    const nameLength = data.readUInt16LE(at + 28), extra = data.readUInt16LE(at + 30), comment = data.readUInt16LE(at + 32), local = data.readUInt32LE(at + 42);
    entries.set(data.toString('utf8', at + 46, at + 46 + nameLength), { flags, method, size, local });
    at += 46 + nameLength + extra + comment;
  }
  let total = 0;
  return {
    names: [...entries.keys()],
    read(name, raw8 = false) {
      const e = entries.get(name);
      if (!e) return null;
      if (e.flags & 1) throw new Refused('ENCRYPTED');
      const start = e.local + 30 + data.readUInt16LE(e.local + 26) + data.readUInt16LE(e.local + 28);
      const raw = data.subarray(start, start + e.size);
      if (e.method !== 0 && e.method !== 8) throw new Refused('UNREADABLE');
      const out = e.method === 8 ? inflateRawSync(raw, { maxOutputLength: MAX_PART }) : raw;
      total += out.length;
      if (out.length > MAX_PART || total > 2 * MAX_PART) throw new Refused('UNREADABLE');
      return raw8 ? out : out.toString('utf8');
    },
  };
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'' };
const decode = (text) => text.replace(/&(#x?[0-9a-f]+|amp|lt|gt|quot|apos);/gi, (all, name) => {
  if (name[0] !== '#') return ENTITIES[name.toLowerCase()];
  const code = name[1].toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
  return code <= 0x10ffff ? String.fromCodePoint(code) : all;
});

/* Parcours des balises, sans interpréteur XML : ni entités externes, ni DTD. */
function paragraphs(xml, stats) {
  const lines = [];
  const stack = [];
  let skip = 0, inText = false, boxes = 0;
  for (const match of xml.matchAll(/<([^>]*)>|([^<]+)/g)) {
    const [, tag, text] = match;
    if (text !== undefined) {
      if (inText && !skip && stack.length) stack.at(-1).text += decode(text);
      continue;
    }
    const closing = tag.startsWith('/'), empty = tag.endsWith('/');
    const name = tag.slice(closing ? 1 : 0).split(/[\s/]/)[0];
    /* La version de repli d'une zone de texte répéterait son contenu. */
    if (name === 'mc:Fallback') { if (!empty) skip += closing ? -1 : 1; continue; }
    if (skip) continue;
    const value = () => /w:val="([^"]*)"/.exec(tag)?.[1] ?? '';
    if (name === 'w:p') {
      if (closing) {
        const p = stack.pop();
        if (p && p.text.trim()) lines.push({ ...p, text: p.text.replace(/[  ]+/g, ' ').trim() });
      } else if (!empty) stack.push({ text: '', heading: false, bullet: false, boxed: boxes > 0 });
    } else if (name === 'w:t') inText = !closing && !empty;
    else if (name === 'w:tab' && !closing && stack.length && !/w:pos=/.test(tag)) stack.at(-1).text += '\t';
    else if ((name === 'w:br' || name === 'w:cr') && !closing && stack.length) stack.at(-1).text += '\n';
    else if (name === 'w:pStyle' && stack.length) stack.at(-1).heading = /heading|titre|title/i.test(value());
    else if (name === 'w:numPr' && !closing && stack.length) stack.at(-1).bullet = true;
    else if (name === 'w:tbl' && !closing) stats.tables++;
    else if (name === 'w:txbxContent') { boxes += closing ? -1 : 1; if (!closing) stats.textboxes++; }
    else if (name === 'pic:pic' && !closing) stats.images++;
    else if (name === 'w:cols' && Number(/w:num="(\d+)"/.exec(tag)?.[1] ?? 1) > 1) stats.columns = true;
  }
  return lines;
}

function docx(data) {
  const zip = unzip(data);
  const main = zip.read('word/document.xml');
  if (main === null) throw new Refused('FORMAT');
  const stats = { tables: 0, textboxes: 0, images: 0, columns: false };
  const body = paragraphs(main, stats);
  const margins = zip.names.filter((n) => /^word\/(header|footer)\d*\.xml$/.test(n)).slice(0, 12)
    .flatMap((n) => paragraphs(zip.read(n), { tables: 0, textboxes: 0, images: 0 }));
  /* Word ne connaît ses pages qu'à l'affichage : le nombre n'est pas annoncé. */
  return { kind: 'docx', pages: null, lines: body.flatMap((l) => l.text.split('\n').map((text) => ({ ...l, text })).filter((x) => x.text.trim())), margins: margins.map((l) => l.text), ...stats };
}

/* ---------- Images ---------- */

/* Une photo d'identité : ni bandeau, ni pictogramme, ni page entière numérisée. */
const portraitLike = (width, height) => width >= 120 && height >= 120 && width / height >= 0.55 && width / height <= 1.25 && width * height <= 16_000_000;

const jpeg = async (image) => (await image.rotate().flatten({ background: '#ffffff' }).resize(1000, 1000, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer()).toString('base64');
const raster = (i) => sharp(Buffer.from(i.data.buffer, i.data.byteOffset, i.data.byteLength), { raw: { width: i.width, height: i.height, channels: i.data.length / (i.width * i.height) } });

async function docxPhoto(zip) {
  let best;
  for (const name of zip.names.filter((n) => /^word\/media\/[^/]+\.(png|jpe?g)$/i.test(n)).slice(0, 8)) {
    try {
      const data = zip.read(name, true);
      const { width = 0, height = 0 } = await sharp(data, { limitInputPixels: 16_000_000 }).metadata();
      if (portraitLike(width, height) && (!best || width * height > best.area)) best = { data, area: width * height };
    } catch { /* une image abîmée ne doit pas faire échouer la lecture */ }
  }
  return best && jpeg(sharp(best.data));
}

async function pdfPhoto(doc) {
  try {
    const found = (await extractImages(doc, 1)).filter((i) => portraitLike(i.width, i.height));
    found.sort((a, b) => b.width * b.height - a.width * a.height);
    return found[0] && await jpeg(raster(found[0]));
  } catch { return undefined; }
}

/* ---------- Reconnaissance de caractères ---------- */

async function recognise(doc) {
  const { createWorker } = await import('tesseract.js');
  const data = path.dirname(createRequire(import.meta.url).resolve('@tesseract.js-data/fra/package.json'));
  /* Données lues sur le disque : rien n'est téléchargé ni mis en cache. */
  const worker = await createWorker('fra', 1, { langPath: path.join(data, '4.0.0_best_int'), cacheMethod: 'none', gzip: true });
  const lines = [];
  try {
    for (let number = 1; number <= Math.min(OCR_PAGES, doc.numPages); number++) {
      const images = await extractImages(doc, number);
      images.sort((a, b) => b.width * b.height - a.width * a.height);
      /* La page numérisée est la plus grande image. */
      if (!images[0] || images[0].width < 600) continue;
      const png = await raster(images[0]).png().toBuffer();
      const { data: read } = await worker.recognize(png);
      for (const row of read.text.split('\n')) {
        /* Les puces sont souvent lues « e » ou « ° ». */
        const text = row.trim().replace(/^[e°¢»«+*]\s+(?=\p{Lu}|\d)/u, '• ');
        if (text) lines.push({ text, page: number });
      }
    }
  } finally {
    await worker.terminate();
  }
  return lines;
}

/* ---------- PDF ---------- */

/* Cherche une gouttière verticale que (presque) rien ne traverse, avec du texte des deux côtés. */
function gutter(items, width) {
  const chars = items.reduce((n, i) => n + i.str.length, 0);
  if (chars < 200) return null;
  for (let x = width * 0.25; x <= width * 0.6; x += 4) {
    let crossing = 0, left = 0, right = 0;
    for (const i of items) {
      if (i.x + i.w <= x) left += i.str.length;
      else if (i.x >= x) right += i.str.length;
      else crossing += i.str.length;
    }
    if (crossing <= chars * 0.02 && left >= chars * 0.12 && right >= chars * 0.3) {
      /* Les deux côtés doivent se faire face, sinon ce n'est qu'un retrait. */
      const span = (list) => [Math.min(...list.map((i) => i.y)), Math.max(...list.map((i) => i.y))];
      const [a, b] = span(items.filter((i) => i.x + i.w <= x)), [c, d] = span(items.filter((i) => i.x >= x));
      if (Math.min(b, d) - Math.max(a, c) > 60) return x;
    }
  }
  return null;
}

function toLines(items, page) {
  const rows = [];
  for (const item of [...items].sort((a, b) => b.y - a.y || a.x - b.x)) {
    const row = rows.find((r) => Math.abs(r.y - item.y) <= Math.max(2, item.size * 0.4));
    if (row) row.items.push(item); else rows.push({ y: item.y, items: [item] });
  }
  return rows.map((row) => {
    row.items.sort((a, b) => a.x - b.x);
    let text = '', end = null;
    for (const i of row.items) {
      if (end !== null) {
        const gap = i.x - end;
        /* Un grand blanc sépare deux informations (un intitulé et ses dates, par exemple). */
        if (gap > i.size * 1.6) text += '\t';
        else if (gap > i.size * 0.18 && !text.endsWith(' ') && !i.str.startsWith(' ')) text += ' ';
      }
      text += i.str;
      end = i.x + i.w;
    }
    return { text: text.replace(/ {2,}/g, ' ').trim(), size: Math.round(Math.max(...row.items.map((i) => i.size)) * 10) / 10, x: Math.round(row.items[0].x), y: Math.round(row.y), page };
  }).filter((l) => l.text);
}

async function pdf(data) {
  let doc;
  try { doc = await getDocumentProxy(new Uint8Array(data), { isEvalSupported: false, disableFontFace: true, verbosity: 0 }); }
  catch (error) { throw new Refused(error?.name === 'PasswordException' ? 'ENCRYPTED' : 'UNREADABLE'); }
  if (doc.numPages > MAX_PAGES) throw new Refused('TOO_LONG');
  const { OPS } = await getResolvedPDFJS();
  const paint = new Set([OPS.paintImageXObject, OPS.paintInlineImageXObject, OPS.paintImageXObjectRepeat]);
  const lines = [];
  let images = 0, columns = false;
  for (let number = 1; number <= doc.numPages; number++) {
    const page = await doc.getPage(number);
    const { width } = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    const items = content.items.filter((i) => typeof i.str === 'string' && i.str.trim())
      .map((i) => ({ str: i.str, x: i.transform[4], y: i.transform[5], w: i.width, size: Math.hypot(i.transform[2], i.transform[3]) || i.height || 10 }));
    const x = gutter(items, width);
    if (x !== null) columns = true;
    for (const part of x === null ? [items] : [items.filter((i) => i.x + i.w <= x), items.filter((i) => i.x + i.w > x)]) lines.push(...toLines(part, number));
    images += (await page.getOperatorList()).fnArray.filter((f) => paint.has(f)).length;
  }
  const result = { kind: 'pdf', pages: doc.numPages, lines, margins: [], tables: 0, textboxes: 0, images, columns };
  /* Presque aucun texte mais des images : une numérisation. */
  const scanned = images > 0 && lines.reduce((n, l) => n + l.text.length, 0) < 40 * doc.numPages;
  if (scanned && options.has('--ocr')) {
    const read = await recognise(doc);
    if (read.length) return { ...result, lines: read, columns: false, ocr: true, truncated: doc.numPages > OCR_PAGES };
  }
  if (!scanned && options.has('--photo')) result.photo = await pdfPhoto(doc);
  return result;
}

/* ---------- Entrée et sortie ---------- */

const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);
const data = Buffer.concat(chunks);

let result;
try {
  if (data.subarray(0, 5).toString('latin1') === '%PDF-') result = await pdf(data);
  else if (data.length > 22 && data.readUInt32LE(0) === 0x04034b50) {
    result = docx(data);
    if (options.has('--photo')) result.photo = await docxPhoto(unzip(data));
  }
  else throw new Refused('FORMAT');
  result.lines = result.lines.slice(0, MAX_LINES).map((l) => ({ ...l, text: l.text.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').slice(0, 2000) }));
} catch (error) {
  result = { error: error instanceof Refused ? error.code : 'UNREADABLE' };
}
process.stdout.write(JSON.stringify(result));
