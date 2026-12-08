// Wording checks for a prompt, in the style of Krillion's prompts (see docs/prompt-style.md).
// Returns a list of problem codes; an empty list means the wording is fine.
export function lintPrompt(prompt) {
  const p = String(prompt);
  const out = [];
  if (!/^Name (a|an|the|any|one|something|someone|some|two)\b/i.test(p)) out.push("not-name-a");
  if (p.length > 100) out.push("too-long");
  if (/\s{2,}/.test(p) || /\s[,.;:]/.test(p)) out.push("spacing");
  if (/\?$/.test(p)) out.push("question-mark");
  // (the article, "a" / "an", is put right when a prompt is shown: logic.js withArticle, so it is not a wording problem here)
  if (/\b(famous|best|greatest|popular|well-known|good|great)\b/i.test(p)) out.push("subjective-word");
  if (/\b(or|and)\b.*\b(or|and)\b.*\b(or|and)\b/i.test(p)) out.push("many-kinds");
  if (/\bany\b/i.test(p) && !/^Name any\b/i.test(p)) out.push("vague-any");
  return out;
}
