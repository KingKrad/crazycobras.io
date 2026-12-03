// Prompts whose Wikidata rule was tried against the live check and is NOT trustworthy: it accepts plainly wrong
// answers or rejects most of the obvious right ones (tools/verify-rules.mjs). Both generators leave these out of
// src/answer-classes.js / src/catalog-classes.js, so the live check accepts only the prompt's answer lists, and
// the daily races skip the family (catalog/ruled.js) until a better rule is written. Delete the line when it is.
export const NO_LIVE_RULE = {
  "Name a famous robot": "Wall-E, Terminator and Optimus Prime aren't filed as robots by that name (2/5)",
  "Name a famous detective": "Sherlock Holmes, Batman, Scooby-Doo miss (1/5)",
  "Name a snack": "accepts pizza, misses chips, pretzels, candy, fruit (2/6)",
  "Name a type of jewellery": "ring, necklace, earrings, bracelet and watch all miss (0/5)",
  "Name a nut or seed": "accepts pizza (the class chain is too wide)",
  "Name a fast food chain": "accepts Toyota (the class chain is too wide)",
  "Name a bird of prey": "eagle, hawk, falcon, vulture and kite all miss (1/6)",
  "Name a train": "no famous train matches (0/6)",
  "Name a university": "Harvard, Yale, Oxford, Cambridge and Stanford miss (1/6)",
  "Name a famous ship": "Titanic, Mayflower, Santa Maria and Black Pearl miss (1/6)",
  "Name a perfume": "Dior, Sauvage, Gucci, Victoria's Secret miss (2/6)",
  "Name a Frank Ocean, Khalid or Daniel Caesar song": "none of the songs match (0/6)",
  "Name a famous queen": "queen elizabeth, cleopatra, queen victoria and beyoncé miss (1/5)",
};
