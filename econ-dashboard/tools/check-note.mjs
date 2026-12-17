// Usage: node econ-dashboard/tools/check-note.mjs econ-dashboard/site/note.json econ-dashboard/.cache/changes.json
// Prints "note ok" (exit 0) or one line per problem (exit 1).
import fs from 'node:fs';
import { TOPICS } from './series.mjs';

const [noteArg, changesArg] = process.argv.slice(2);
if (!noteArg || !changesArg) { console.log('usage: check-note.mjs <note.json> <changes.json>'); process.exit(2); }
const problems = [], warnings = [];
let note, changes;
try { note = JSON.parse(fs.readFileSync(noteArg, 'utf8')); } catch (e) { console.log('note.json is not valid JSON: ' + e.message); process.exit(1); }
changes = JSON.parse(fs.readFileSync(changesArg, 'utf8'));
const bad = (m) => problems.push(m);
const isStr = (x) => typeof x === 'string';

if (!note || typeof note !== 'object') { console.log('note must be an object'); process.exit(1); }
if (note.weekOf !== changes.weekOf) bad(`weekOf ${note.weekOf} does not match changes weekOf ${changes.weekOf}`);
if (!isStr(note.generatedAt)) bad('generatedAt must be a string');
if (!isStr(note.headline) || !note.headline) bad('headline is required');
else if (note.headline.length > 90) bad(`headline is ${note.headline.length} chars, limit 90`);
if (!Array.isArray(note.items) || note.items.length < 3 || note.items.length > 5) bad(`items: need 3 to 5, got ${Array.isArray(note.items) ? note.items.length : 'none'}`);
const items = Array.isArray(note.items) ? note.items : [];
items.forEach((it, i) => {
  if (!TOPICS.includes(it?.topic)) bad(`items[${i}].topic "${it?.topic}" is not one of the 7 topics`);
  if (!['explain', 'ask'].includes(it?.mode)) bad(`items[${i}].mode "${it?.mode}" must be explain or ask`);
  if (!isStr(it?.text) || !it.text) bad(`items[${i}].text is required`);
  else if (it.text.length > 300) bad(`items[${i}].text is ${it.text.length} chars, limit 300`);
});
const q = note.question;
if (!q || typeof q !== 'object') bad('question is required');
else {
  if (q.id !== 'w-' + note.weekOf) bad(`question.id must be "w-${note.weekOf}", got "${q.id}"`);
  if (!TOPICS.includes(q.topic)) bad(`question.topic "${q.topic}" is not one of the 7 topics`);
  if (!isStr(q.text) || !q.text) bad('question.text is required');
  else if (q.text.length > 200) bad(`question.text is ${q.text.length} chars, limit 200`);
}
const fb = note.feedback;
if (fb !== null && fb !== undefined) {
  if (typeof fb !== 'object' || !isStr(fb.answerId) || !isStr(fb.text)) bad('feedback must be null or {answerId, text}');
  else if (fb.text.length > 400) bad(`feedback.text is ${fb.text.length} chars, limit 400`);
} else if (fb === undefined) bad('feedback must be null or {answerId, text}');

// ---- numbers and wording, over every learner-facing string
const strings = [{ where: 'headline', text: note.headline, topic: null }];
items.forEach((it, i) => strings.push({ where: `items[${i}]`, text: it?.text, topic: it?.topic }));
if (q) strings.push({ where: 'question', text: q.text, topic: null });
if (fb && fb.text) strings.push({ where: 'feedback', text: fb.text, topic: null });

const allowed = new Set((changes.allowedNumbers || []).map((x) => Math.abs(x)));
const near = (list, v) => (list || []).some((x) => Math.abs(Math.abs(x) - v) <= 0.05 + 1e-9);
const BANNED = ['buy', 'sell', 'invest', 'guarantee', 'will definitely', 'delve', 'crucial', 'landscape', 'navigate', 'notably',
  'underscore', 'underscores', 'amid', 'resilient', 'robust', 'headwind', 'headwinds', 'tailwind', 'tailwinds', 'worth noting',
  "it's important", 'not just', 'key takeaway'];

for (const { where, text, topic } of strings) {
  if (!isStr(text)) continue;
  let t = text.replace(/\d{4}-\d{2}-\d{2}/g, ' ').replace(/(\d),(?=\d{3})/g, '$1')
    .replace(/\b\d{1,2}[ -](?:weeks?|months?|quarters?|years?)\b/gi, ' ')
    .replace(/\b2(?:%| percent)(?= target)/gi, ' ');
  for (const m of t.matchAll(/-?\d+(?:\.\d+)?/g)) {
    const v = Math.abs(Number(m[0]));
    if (!allowed.has(v)) bad(`${where}: number ${m[0]} is not in changes.json allowedNumbers`);
    else if (topic && !near(changes.allowedByTopic?.[topic], v)) bad(`${where}: number ${m[0]} is not a ${topic} value`);
  }
  const lower = text.replace(/[’]/g, "'").toLowerCase();
  for (const w of BANNED) {
    const re = new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    if (re.test(lower)) bad(`${where}: banned word or phrase "${w}"`);
  }
  for (const ch of ['!', '—', '–']) if (text.includes(ch)) bad(`${where}: banned character ${ch}`);
  if (where.startsWith('items[')) {
    const n = text.split(/(?<=[.?])\s+/).filter((s) => /^(While|Although)\b/.test(s)).length;
    if (n > 1) warnings.push(`warning: ${where} has ${n} sentences starting with While or Although`);
  }
}

for (const w of warnings) console.log(w);
if (problems.length) { for (const p of problems) console.log(p); process.exit(1); }
console.log('note ok');
