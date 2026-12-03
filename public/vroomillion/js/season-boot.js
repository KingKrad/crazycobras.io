// Sets the CHRISTMAS LOOK before the first paint, so there's no flash of the normal colours.
// A file rather than an inline <script>: the site's Content-Security-Policy only runs scripts from files.
// The same check as theme.js xmasLookOn(); keep the two in step (test/season.test.js compares them).
(() => {
  let off = false;
  const n = new Date(), m = n.getMonth(), d = n.getDate();
  try {
    // "off" only counts in the season it was chosen in (the year its December falls in; no stamp = this season's)
    const yr = localStorage.getItem("vroom.season-yr");
    off = localStorage.getItem("vroom.season") === "off" && (yr === null || yr === String((m === 0 ? n.getFullYear() - 1 : n.getFullYear())));
  } catch {}
  const season = m === 11 || (m === 0 && d <= 1) || n.getTime() < Date.parse("2027-01-02T10:00:00Z");
  if (season && !off) document.documentElement.dataset.season = "xmas";
})();
