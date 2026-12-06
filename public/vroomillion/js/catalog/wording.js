// How a prompt is SHOWN. The catalog's own wording is the key for everything else (an answers file's name, its Wikidata
// rule, the live check, stats, saved data, the daily order), so it is never edited: a prompt that reads badly gets a
// display wording here instead. Delete a line and the player sees the catalog's wording again.
//
// What gets rewritten, and why (docs/prompt-style.md): wording that promises something the rule does not do, or that is
// longer than it needs to be. Krillion-style prompts are short ("Name a part of a musical instrument") and let the
// category do the work, so a bracketed "(any series)" that restates "any" is dropped.
export const WORDING = {
  "Name a famous racing driver (any series)": "Name a racing driver",
  "Name a deer (any species in the deer family)": "Name a deer species",
  "Name a turtle or tortoise (any species)": "Name a turtle or tortoise",
  "Name a penguin (any species)": "Name a penguin species",
  "Name a film that won at least one Oscar (any category)": "Name a film that has won an Oscar",
  "Name a painter from the Netherlands (any era)": "Name a painter from the Netherlands",
  "Name a unit of length (any system, old or new)": "Name a unit of length",
  "Name a sign language (any country's)": "Name a sign language",
};

// the wording to show for a catalog prompt (a prompt with no entry here is shown as it is)
export const displayPrompt = (prompt) => WORDING[prompt] || prompt;
