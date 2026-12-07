// Prompts whose Wikidata rule was tried against the live check and is NOT trustworthy: it accepts plainly wrong
// answers or rejects most of the obvious right ones (tools/verify-rules.mjs). Both generators leave these out of
// src/answer-classes.js / src/catalog-classes.js, so the live check accepts only the prompt's answer lists, and
// the daily races skip the family (catalog/ruled.js) until a better rule is written. Delete the line when it is.
export const NO_LIVE_RULE = {
  "Name a famous queen": "Cleopatra, Queen Victoria, Catherine the Great, Nefertiti miss (3/7); the audit's tighter rule is over the 3-second limit",
  "Name a snack": "accepts pizza, misses chips, pretzels, candy, fruit (2/6)",
  "Name a Frank Ocean, Khalid or Daniel Caesar song": "none of the songs match (0/6)",
};
