// The CHRISTMAS LOOK: the whole game dressed for Christmas (xmas-theme.css on html[data-season="xmas"],
// style.css on body.xmas, place signs in places.js, snow on the road in chase.js). It is on for the whole season
// and off the moment the season ends; a player can switch it off for the season from ME (SETTINGS).
// js/season-boot.js runs the same check before the first paint, so keep the two in step
// (test/season.test.js runs both and compares them).
//
// What is stored: "vroom.season" = "off" when the player switched the look off, and "vroom.season-yr" = the
// season that choice was made in (the year its December falls in). A choice never outlives its season: next
// December the look is back on by itself, and out of season nothing a player (or an old save) holds can keep it on.
// (An older build also wrote "on"; it means nothing now, the season decides.)
const SEASON_KEY = "vroom.season";
const SEASON_YEAR_KEY = "vroom.season-yr";
// this year's CHRISTMAS event started before December; the look runs with it until the event ends
const EVENT_END = Date.parse("2027-01-02T10:00:00Z"); // main.js THEMED.xmas.ends

export function xmasSeason(now = new Date()) {
  const m = now.getMonth(), d = now.getDate();
  return m === 11 || (m === 0 && d <= 1) || now.getTime() < EVENT_END;
}

// the season a date belongs to: January 1st is still last December's
export const seasonYear = (now = new Date()) => (now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear());

// "off" only counts in the season it was chosen in (no stamp: an older build's choice, which is this season's)
export function seasonPref(now = new Date()) {
  try {
    if (localStorage.getItem(SEASON_KEY) !== "off") return "auto";
    const yr = localStorage.getItem(SEASON_YEAR_KEY);
    return yr === null || yr === String(seasonYear(now)) ? "off" : "auto";
  } catch { return "auto"; }
}

export function xmasLookOn(now = new Date()) {
  return xmasSeason(now) && seasonPref(now) !== "off";
}

export function applySeason() {
  const root = document.documentElement;
  const on = xmasLookOn();
  if (on) root.dataset.season = "xmas";
  else delete root.dataset.season;
  document.body?.classList.toggle("xmas", on); // the look that shipped first (style.css body.xmas, places.js)
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", on ? "#06160d" : "#12082e");
  // an older build's "off" with no stamp: stamp it now, so it ends with this season
  try { if (localStorage.getItem(SEASON_KEY) === "off" && localStorage.getItem(SEASON_YEAR_KEY) === null) localStorage.setItem(SEASON_YEAR_KEY, String(seasonYear())); } catch {}
}

// the look as the clock says it should be, for a page that stays open past the end of the season
export function syncSeason() {
  if (xmasLookOn() === document.body.classList.contains("xmas")) return false;
  applySeason();
  window.dispatchEvent(new CustomEvent("seasonchange"));
  return true;
}

export function toggleXmasLook() {
  try {
    if (xmasLookOn()) { localStorage.setItem(SEASON_KEY, "off"); localStorage.setItem(SEASON_YEAR_KEY, String(seasonYear())); }
    else { localStorage.removeItem(SEASON_KEY); localStorage.removeItem(SEASON_YEAR_KEY); }
  } catch {}
  applySeason();
  window.dispatchEvent(new CustomEvent("seasonchange"));
}

export function xmasLookLabel() {
  return xmasLookOn() ? "CHRISTMAS LOOK: ON" : "CHRISTMAS LOOK: OFF";
}
