// Lesson content for the 7 topics. Functions are used where text or answers depend on live data.
{
  const S = (id) => window.DATA.series[id];
  const Y = () => +window.DATA.fetchedAt.slice(0, 4);
  const Lv = (id) => window.L(id);
  const Dt = (id) => window.D(id);
  const P = (id, y) => window.P(id, y);
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const monthYear = (d) => `${MONTHS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;
  const quarterOf = (d) => `${d.slice(0, 4)} Q${Math.floor((+d.slice(5, 7) - 1) / 3) + 1}`;
  const meanLast = (id, n) => {
    const p = S(id).points.slice(-n);
    return p.reduce((a, x) => a + x[1], 0) / p.length;
  };
  const ACC = 'var(--accent)', S2 = 'var(--s2)', S3 = 'var(--s3)';

  window.TOPICS = [
    // ------------------------------------------------------------------ growth
    {
      id: 'growth', name: 'Growth',
      lede: 'How fast the economy is growing, and what the forecasters expect next.',
      charts: [
        { id: 'g-gdp', title: 'Real GDP growth, % annualized', range: '10y',
          series: [{ id: 'A191RL1Q225SBEA', label: 'GDP growth', color: ACC, type: 'bar' }, { id: 'GDPNOW', label: 'GDPNow', color: S2, type: 'dots' }] },
        { id: 'g-ip', title: 'Industrial production, % vs a year ago', range: '10y', ref: { y: 0, label: 'Zero growth' },
          series: [{ id: 'INDPRO', label: 'Industrial production', color: ACC, type: 'line' }] },
      ],
      forecasts: () => [
        { label: `GDPNow estimate for ${quarterOf(Dt('GDPNOW'))}`, value: Lv('GDPNOW'), units: '% annualized' },
        { label: `Fed projection, GDP growth ${Y()}`, value: P('GDPC1MD', Y()), units: '% Q4 over Q4' },
        { label: `Fed projection, GDP growth ${Y() + 1}`, value: P('GDPC1MD', Y() + 1), units: '% Q4 over Q4' },
      ],
      headings: ['What GDP measures', 'Who calls a recession', 'Reading noisy quarters', "GDPNow and the Fed's view"],
      guided: {
        whatIs: 'GDP is the value of everything the US produces. The Bureau of Economic Analysis reports it every quarter. The headline rate is "annualized": the quarter\'s growth stretched to a yearly pace.',
        why: 'Growth drives jobs and incomes. A common rule of thumb says two shrinking quarters in a row mean a recession, but the official call, made by the NBER, weighs many indicators.',
        read: 'The long-run normal is about 2% a year. Grey bands on the charts mark recessions. The year 2020 shows the COVID drop and the rebound that followed.',
        forecasts: "GDPNow is the Atlanta Fed's model estimate for the current quarter, updated after each data release. It is not an official forecast. The Fed's projection is growth from the fourth quarter of one year to the fourth quarter of the next.",
      },
      questions: [
        { q: 'Last quarter, how fast did the economy grow compared with its normal pace of about 2% a year?',
          choices: ['It shrank (below 0%)', 'Slower than normal (0–1.5%)', 'About normal (1.5–2.5%)', 'Faster than normal (above 2.5%)'],
          key: () => { const v = Lv('A191RL1Q225SBEA'); return v < 0 ? 0 : v < 1.5 ? 1 : v <= 2.5 ? 2 : 3; },
          latest: 'A191RL1Q225SBEA',
          why: 'Single quarters jump around, so look at the last four together before calling a trend.' },
        { q: "Is GDPNow's estimate for the current quarter higher or lower than last quarter's growth?",
          choices: ['Higher', 'Lower'],
          key: () => (Lv('GDPNOW') > Lv('A191RL1Q225SBEA') ? 0 : 1),
          skip: () => Dt('GDPNOW') <= Dt('A191RL1Q225SBEA'),
          latest: 'GDPNOW',
          why: 'GDPNow moves a lot early in a quarter and settles as more data arrives.' },
        { q: 'Is industrial production higher or lower than a year ago?',
          choices: ['Higher', 'Lower'],
          key: () => (Lv('INDPRO') > 0 ? 0 : 1),
          latest: 'INDPRO',
          why: 'Factories and mines are a small share of the economy but swing hard around recessions.' },
      ],
      connects: 'Growth drives hiring, so check Jobs next.',
    },
    // ------------------------------------------------------------------ jobs
    {
      id: 'jobs', name: 'Jobs',
      lede: 'How many people have work, how fast hiring is moving, and what that means for the Fed.',
      charts: [
        { id: 'j-un', title: 'Unemployment rate, %', range: '10y',
          series: [{ id: 'UNRATE', label: 'Unemployment', color: ACC, type: 'line' },
            { id: 'NROU', label: 'CBO natural rate', color: S2, type: 'line', dash: true },
            { id: 'UNRATEMD', label: 'Fed projection', color: S3, type: 'dots' }] },
        { id: 'j-pay', title: 'Jobs added per month, thousands', range: '2y',
          series: [{ id: 'PAYEMS', label: 'Jobs added', color: ACC, type: 'bar' }] },
        { id: 'j-claims', title: 'Initial jobless claims, per week', range: '2y',
          series: [{ id: 'ICSA', label: 'Jobless claims', color: ACC, type: 'line' }] },
        { id: 'j-open', title: 'Job openings, thousands', range: '10y',
          series: [{ id: 'JTSJOL', label: 'Job openings', color: ACC, type: 'line' }] },
      ],
      forecasts: () => [
        { label: `Fed projection, unemployment ${Y()}`, value: P('UNRATEMD', Y()), units: '% Q4 average' },
        { label: `Fed projection, unemployment ${Y() + 1}`, value: P('UNRATEMD', Y() + 1), units: '% Q4 average' },
        { label: 'CBO natural rate of unemployment', value: window.valueAt(S('NROU').points, Dt('UNRATE')), units: '%' },
      ],
      headings: ['Two job surveys', 'Why the Fed cares', 'Slack, warnings and momentum', 'What the Fed and CBO expect'],
      guided: {
        whatIs: 'The unemployment rate is the share of people who want work and are looking for it but have none. It comes from a household survey by the Bureau of Labor Statistics, released on the first Friday of the month. Payroll counts come from a separate survey of employers and get revised later.',
        why: "Jobs are most people's income. Maximum employment is also one of the Fed's two goals, so every job report can shift its decisions about interest rates.",
        read: "The CBO's natural rate is the level of unemployment at which inflation tends to hold steady. Weekly jobless claims are the earliest warning, since they arrive every week.",
        forecasts: 'The Fed projects unemployment for the fourth quarter of each year. The Congressional Budget Office (CBO) estimates the natural rate.',
      },
      questions: [
        { q: "Is unemployment above, near, or below the CBO's natural rate?",
          choices: ['Above (by more than 0.2)', 'Near (within 0.2)', 'Below (by more than 0.2)'],
          key: () => { const d = Lv('UNRATE') - window.valueAt(S('NROU').points, Dt('UNRATE')); return d > 0.2 ? 0 : d < -0.2 ? 2 : 1; },
          latest: 'UNRATE',
          why: 'Below the natural rate usually means a tight job market that can push wages and prices up; above it means slack.' },
        { q: 'Is the 3-month average job gain bigger or smaller than the 12-month average?',
          choices: ['Bigger (hiring is speeding up)', 'Smaller (hiring is slowing)'],
          key: () => (meanLast('PAYEMS', 3) > meanLast('PAYEMS', 12) ? 0 : 1),
          latest: 'PAYEMS',
          why: 'Comparing a short average with a long one shows momentum without arguing about what "normal" is.' },
        { q: 'Has the Sahm rule been triggered (0.50 or higher)?',
          choices: ['Yes', 'No'],
          key: () => (Lv('SAHMREALTIME') >= 0.5 ? 0 : 1),
          latest: 'SAHMREALTIME',
          why: 'It has flagged every recession since 1970 near its start, but it also fired in 2024 with no recession.' },
      ],
      connects: 'A tight job market can push up wages and Inflation.',
    },
    // ------------------------------------------------------------------ inflation
    {
      id: 'inflation', name: 'Inflation',
      lede: 'How fast prices are rising, and whether the Fed thinks it is too fast.',
      charts: [
        { id: 'inf-main', title: 'Inflation, % vs a year ago', range: '10y', ref: { y: 2, label: 'Fed target 2%' },
          series: [{ id: 'CPIAUCSL', label: 'CPI', color: ACC, type: 'line' },
            { id: 'CPILFESL', label: 'Core CPI', color: S2, type: 'line' },
            { id: 'PCEPILFE', label: 'Core PCE', color: S3, type: 'line' }] },
        { id: 'inf-exp', title: 'What people and markets expect, %', range: '10y', ref: { y: 2, label: 'Fed target 2%' },
          series: [{ id: 'EXPINF1YR', label: 'Cleveland Fed, next year', color: ACC, type: 'line' },
            { id: 'T10YIE', label: '10-year breakeven', color: S2, type: 'line' }] },
      ],
      forecasts: () => [
        { label: `Fed projection, PCE inflation ${Y()}`, value: P('PCECTPIMD', Y()), units: '% Q4 over Q4' },
        { label: `Fed projection, PCE inflation ${Y() + 1}`, value: P('PCECTPIMD', Y() + 1), units: '% Q4 over Q4' },
        { label: 'Cleveland Fed expected inflation, next 12 months', value: Lv('EXPINF1YR'), units: '%' },
        { label: '10-year breakeven inflation', value: Lv('T10YIE'), units: '%' },
      ],
      headings: ['CPI, core and PCE', 'Why it bites', 'Reading the 2% line', 'What people and markets expect'],
      guided: {
        whatIs: 'CPI, from the Bureau of Labor Statistics, tracks the price of a basket of things people buy. Core CPI leaves out food and energy, because their prices swing a lot. The PCE price index, from the Bureau of Economic Analysis, covers more spending and is the measure the Fed targets, with a goal of 2%.',
        why: 'When prices rise faster than pay, your wages and savings buy less. That is why the Fed raises interest rates to fight high inflation.',
        read: 'Compare each line with the dashed 2% line. Core inflation strips out the noisy items, so it shows the underlying trend better than the headline number.',
        forecasts: "The Cleveland Fed estimates what people expect inflation to be over the next year, using surveys and market prices. The 10-year breakeven is the gap between regular and inflation-protected Treasury yields. It is the market's average expected inflation over ten years.",
      },
      questions: [
        { q: "Is core PCE inflation, the Fed's preferred gauge, above, at, or below the 2% target?",
          choices: ['Above (over 2.2%)', 'About at target (1.8–2.2%)', 'Below (under 1.8%)'],
          key: () => { const v = Lv('PCEPILFE'); return v > 2.2 ? 0 : v < 1.8 ? 2 : 1; },
          latest: 'PCEPILFE',
          why: 'Above target makes rate cuts less likely; below target makes them more likely.' },
        { q: 'Compared with 6 months ago, is CPI inflation rising, falling, or flat?',
          choices: ['Rising', 'Falling', 'Flat (within 0.2)'],
          key: () => { const d = Lv('CPIAUCSL') - window.A('CPIAUCSL', 182); return d > 0.2 ? 0 : d < -0.2 ? 1 : 2; },
          latest: 'CPIAUCSL',
          why: 'Falling inflation means prices are rising more slowly, not that they are dropping.' },
        { q: 'Do people expect inflation over the next year to be higher or lower than CPI inflation is now?',
          choices: ['Higher', 'Lower'],
          key: () => (Lv('EXPINF1YR') > Lv('CPIAUCSL') ? 0 : 1),
          latest: 'EXPINF1YR',
          why: 'Expectations matter because businesses and workers set prices and pay based on them.' },
      ],
      connects: 'Inflation above target keeps the Fed from cutting rates.',
    },
    // ------------------------------------------------------------------ fed
    {
      id: 'fed', name: 'The Fed and rates',
      lede: 'The interest rate the Fed sets, what the Fed expects to do next, and how other rates follow.',
      charts: [
        { id: 'f-rate', title: 'Fed policy rate, %', range: '10y',
          series: [{ id: 'DFF', label: 'Fed funds rate', color: ACC, type: 'line' }, { id: 'FEDTARMD', label: 'Fed projection', color: S2, type: 'dots' }] },
        { id: 'f-mkt', title: 'Market interest rates, %', range: '10y',
          series: [{ id: 'DGS2', label: '2-year Treasury', color: ACC, type: 'line' },
            { id: 'DGS10', label: '10-year Treasury', color: S2, type: 'line' },
            { id: 'MORTGAGE30US', label: '30-year mortgage', color: S3, type: 'line' }] },
      ],
      forecasts: () => [
        { label: `Fed projection, policy rate end of ${Y()}`, value: P('FEDTARMD', Y()), units: '% at year end' },
        { label: `Fed projection, policy rate end of ${Y() + 1}`, value: P('FEDTARMD', Y() + 1), units: '% at year end' },
        { label: `Fed projection, policy rate end of ${Y() + 2}`, value: P('FEDTARMD', Y() + 2), units: '% at year end' },
        { label: 'Current target range', text: `${window.fmt(Lv('DFEDTARL'), '%')} to ${window.fmt(Lv('DFEDTARU'), '%')}` },
      ],
      headings: ['The rate the Fed sets', 'The dual mandate', 'How other rates follow', 'The dot plot'],
      guided: {
        whatIs: 'The federal funds rate is the overnight rate banks charge each other. The Fed sets a target range for it at eight meetings a year.',
        why: 'The Fed raises rates to cool inflation and cuts them to support jobs. This is its dual mandate: stable prices and maximum employment. Other interest rates react to its moves.',
        read: 'On the market-rates chart, the 2-year yield tracks where markets expect the Fed to go, and the 10-year yield adds longer-term expectations.',
        forecasts: "Four times a year, in March, June, September and December, Fed officials publish projections. Each dot is one official's projection. The line on the chart is the median of those dots.",
      },
      questions: [
        { q: "Is the Fed's policy rate higher, lower, or the same as a year ago?",
          choices: ['Higher', 'Lower', 'About the same (within 0.1)'],
          key: () => { const d = Lv('DFF') - window.A('DFF', 365); return d > 0.1 ? 0 : d < -0.1 ? 1 : 2; },
          latest: 'DFF',
          why: 'Rate changes take a year or more to work through borrowing, spending and hiring.' },
        { q: 'In its latest projections, where does the Fed expect its rate at the end of next year compared with today?',
          choices: ['Higher', 'About the same (within 0.15)', 'Lower'],
          key: () => { const d = P('FEDTARMD', Y() + 1) - Lv('DFF'); return d > 0.15 ? 0 : d < -0.15 ? 2 : 1; },
          skip: () => P('FEDTARMD', Y() + 1) == null,
          latest: 'FEDTARMD',
          why: 'These medians change every quarter; the Scorecard tab shows how past ones turned out.' },
        { q: 'Is the 30-year mortgage rate higher or lower than a year ago?',
          choices: ['Higher', 'Lower'],
          key: () => (Lv('MORTGAGE30US') > window.A('MORTGAGE30US', 365) ? 0 : 1),
          latest: 'MORTGAGE30US',
          why: "Mortgage rates follow the 10-year Treasury yield more than the Fed's overnight rate." },
      ],
      connects: 'Rate changes reach Consumers and housing through borrowing costs.',
    },
    // ------------------------------------------------------------------ recession
    {
      id: 'recession', name: 'Recession signals',
      lede: 'The warning lights economists watch, and how good they have been.',
      forecastsTitle: 'Signals, not forecasts',
      charts: [
        { id: 'r-curve', title: 'Yield curve, percentage points', range: '10y', ref: { y: 0, label: 'Inverted below this line' },
          series: [{ id: 'T10Y3M', label: '10-year minus 3-month', color: ACC, type: 'line' }, { id: 'T10Y2Y', label: '10-year minus 2-year', color: S2, type: 'line' }] },
        { id: 'r-sahm', title: 'Sahm rule indicator', range: '10y', ref: { y: 0.5, label: 'Trigger 0.50' },
          series: [{ id: 'SAHMREALTIME', label: 'Sahm rule', color: ACC, type: 'line' }] },
        { id: 'r-prob', title: 'Recession probability, %', range: 'all', ref: { y: 20, label: 'Warning level 20%' },
          series: [{ id: 'RECPROUSM156N', label: 'Recession probability', color: ACC, type: 'line' }] },
      ],
      forecasts: () => [
        { label: 'Sahm rule indicator', value: Lv('SAHMREALTIME'), units: 'percentage points' },
        { label: 'Recession probability (model)', value: Lv('RECPROUSM156N'), units: '%' },
      ],
      headings: ['The yield curve', 'Its track record', 'The 2022 test and the Sahm rule', 'The probability model'],
      guided: {
        whatIs: 'The yield curve is the long-term Treasury yield minus the short-term yield. It is normally positive. "Inverted" means it has dropped below zero.',
        why: 'Every US recession since the late 1960s was preceded by an inversion, which makes the yield curve one of the most watched warning signs.',
        read: () => {
          const D_ = window.DATA;
          const after = D_.recessions.find((r) => r[0] > '2022-10-01');
          const verdict = after
            ? `A recession began in ${monthYear(after[0])}.`
            : `No officially dated recession has followed as of ${monthYear(D_.usrecLast)}.`;
          return `The inversion that began in 2022 is a live test of the signal. ${verdict} The Sahm rule triggers when the 3-month average unemployment rate rises 0.50 points above its low of the past year. It flagged every recession since 1970 near its start, and gave a false alarm in mid-2024.`;
        },
        forecasts: 'The recession probability is a model by Marcelle Chauvet and Jeremy Piger, published about two months late. It estimates how likely it is that the economy is in a recession now.',
      },
      questions: [
        { q: 'Is the yield curve (10-year minus 3-month) inverted right now?',
          choices: ['Yes, below zero', 'No'],
          key: () => (Lv('T10Y3M') < 0 ? 0 : 1),
          latest: 'T10Y3M',
          why: 'An inversion means markets expect short-term rates to fall, often because they expect a slowdown.' },
        { q: 'Was it inverted at any point in the last 2 years?',
          choices: ['Yes', 'No'],
          key: () => {
            const end = Date.parse(Dt('T10Y3M') + 'T00:00:00Z');
            return S('T10Y3M').points.some((p) => end - Date.parse(p[0] + 'T00:00:00Z') <= 730 * 864e5 && p[1] < 0) ? 0 : 1;
          },
          latest: 'T10Y3M',
          why: 'Inversions usually lead recessions by 6 to 24 months, but not every time.' },
        { q: 'Is the recession-probability model above 20%?',
          choices: ['Yes', 'No'],
          key: () => (Lv('RECPROUSM156N') > 20 ? 0 : 1),
          latest: 'RECPROUSM156N',
          why: 'Since 1967, readings above 20% have come only during a recession or in the year before one.' },
      ],
      connects: "These signals summarise Growth, Jobs and the Fed's stance.",
    },
    // ------------------------------------------------------------------ consumers
    {
      id: 'consumers', name: 'Consumers and housing',
      lede: 'What households earn, what they spend, how they feel, and what is happening in housing.',
      charts: [
        { id: 'c-wages', title: 'Wages vs prices, % vs a year ago', range: '10y',
          series: [{ id: 'CES0500000003', label: 'Hourly wages', color: ACC, type: 'line' }, { id: 'CPIAUCSL', label: 'Prices (CPI)', color: S2, type: 'line' }] },
        { id: 'c-retail', title: 'Retail sales, % vs a year ago', range: '10y', ref: { y: 0, label: 'Zero growth' },
          series: [{ id: 'RSAFS', label: 'Retail sales', color: ACC, type: 'line' }] },
        { id: 'c-sent', title: 'Consumer sentiment', range: '10y',
          series: [{ id: 'UMCSENT', label: 'Consumer sentiment', color: ACC, type: 'line' }] },
        { id: 'c-house', title: 'Housing starts, thousands per year', range: '10y',
          series: [{ id: 'HOUST', label: 'Housing starts', color: ACC, type: 'line' }] },
      ],
      forecasts: () => [],
      forecastsNote: "No official forecast. The Fed's growth and unemployment projections on the Growth and Jobs tabs cover spending indirectly.",
      headings: ['Two-thirds of the economy', 'Wages vs prices', 'Mood, spending and housing', 'No official forecast'],
      guided: {
        whatIs: 'Consumer spending is about two-thirds of the US economy. This tab follows the main things behind it: pay, prices, mood and housing.',
        why: 'Spending runs on pay. "Real" pay is what your wages buy once prices are taken into account, and you can see it by comparing the two lines on the first chart.',
        read: 'Compare the wage line with the price line. Consumer sentiment surveys show mood, which does not always match what people spend.',
        forecasts: 'There is no official forecast of consumer spending itself. The projections on the Growth and Jobs tabs are the closest guide.',
      },
      questions: [
        { q: 'Over the past year, have hourly wages grown faster than prices (CPI)?',
          choices: ['Yes, wages beat prices', 'No, prices beat wages'],
          key: () => (Lv('CES0500000003') > window.valueAt(S('CPIAUCSL').points, Dt('CES0500000003')) ? 0 : 1),
          latest: 'CES0500000003',
          why: 'When wages beat prices, real pay rises and households can buy more.' },
        { q: 'Over the past year, have retail sales grown faster than prices?',
          choices: ['Yes', 'No'],
          key: () => (Lv('RSAFS') > window.valueAt(S('CPIAUCSL').points, Dt('RSAFS')) ? 0 : 1),
          latest: 'RSAFS',
          why: 'Sales are in dollars, so beating inflation means people bought more things, not just pricier ones.' },
        { q: 'Are housing starts higher or lower than a year ago?',
          choices: ['Higher', 'Lower'],
          key: () => (Lv('HOUST') > window.A('HOUST', 365) ? 0 : 1),
          latest: 'HOUST',
          why: 'Housing reacts early to interest rates, so it often turns before the rest of the economy.' },
      ],
      connects: 'Spending is most of Growth.',
    },
    // ------------------------------------------------------------------ markets
    {
      id: 'markets', name: 'Markets',
      lede: 'Three gauges of how traders and lenders feel, and what they say about the economy.',
      charts: [
        { id: 'm-sp', title: 'S&P 500', range: 'all', series: [{ id: 'SP500', label: 'S&P 500', color: ACC, type: 'line' }] },
        { id: 'm-vix', title: 'VIX volatility index', range: '10y', ref: { y: 20, label: 'Level 20' },
          series: [{ id: 'VIXCLS', label: 'VIX', color: ACC, type: 'line' }] },
        { id: 'm-hy', title: 'High-yield bond spread, percentage points', range: 'all',
          series: [{ id: 'BAMLH0A0HYM2', label: 'High-yield spread', color: ACC, type: 'line' }] },
      ],
      forecasts: () => [],
      forecastsNote: 'Market prices are forecasts in themselves: they show what traders expect, and they change fast.',
      disclaimer: 'Market numbers here are for learning. Nothing on this page is advice to buy or sell.',
      headings: ['Three market gauges', 'Why the economy feels markets', 'Reading spikes and spreads', 'Prices as forecasts'],
      guided: {
        whatIs: 'The S&P 500 tracks 500 large US companies. The VIX measures how much traders expect stocks to swing over the next month. The high-yield spread is the extra interest that riskier companies pay to borrow.',
        why: 'Financial conditions describe how easy or costly it is to borrow and raise money. Markets can make them tighter or looser for everyone.',
        read: 'Read the three charts together. A move in one is a prompt to check the other two. Stocks are not the economy.',
        forecasts: "Prices already contain traders' expectations, so they react the moment new information arrives.",
      },
      questions: [
        { q: 'Is the VIX, the stock market\'s "fear gauge", above 20?',
          choices: ['Yes', 'No'],
          key: () => (Lv('VIXCLS') > 20 ? 0 : 1),
          latest: 'VIXCLS',
          why: 'It has averaged about 19 since 1990; spikes come with sell-offs.' },
        { q: 'Are high-yield bond spreads wider or narrower than a year ago?',
          choices: ['Wider', 'Narrower'],
          key: () => (Lv('BAMLH0A0HYM2') > window.A('BAMLH0A0HYM2', 365) ? 0 : 1),
          latest: 'BAMLH0A0HYM2',
          why: 'Wider spreads mean lenders are more nervous about companies defaulting.' },
        { q: 'Is the S&P 500 higher or lower than a year ago?',
          choices: ['Higher', 'Lower'],
          key: () => (Lv('SP500') > window.A('SP500', 365) ? 0 : 1),
          latest: 'SP500',
          why: 'Stocks look ahead and react to many things; a big fall can tighten financial conditions.' },
      ],
      connects: 'Markets react first to news about the Fed and Growth.',
    },
  ];

  window.PRIMER = [
    { title: 'Level vs change',
      body: () => {
        const t = S('CPIAUCSL').rawTail;
        return `The CPI index is a number like ${t[t.length - 1][1].toFixed(1)}. On its own it tells you little. What matters is how fast it moves, which is why most charts here show change, not level.`;
      } },
    { title: 'Year-over-year change',
      body: () => {
        const t = S('CPIAUCSL').rawTail, a = t[0][1], b = t[t.length - 1][1];
        const r = ((b / a - 1) * 100).toFixed(2);
        return `Take the CPI index from a year ago (${a}) and now (${b}). The arithmetic is (${b} ÷ ${a} − 1) × 100 = ${r}%. That matches the ${window.L('CPIAUCSL').toFixed(2)}% the dashboard shows for CPI inflation.`;
      } },
    { title: 'Annualized',
      body: "Growth is often reported as if a quarter's pace lasted a full year. A quarter that grows 0.5% is about 2% annualized, because there are four quarters in a year." },
    { title: 'Real vs nominal',
      body: 'Nominal numbers are in today\'s dollars. Real numbers remove the effect of inflation. To see whether your pay really rose, compare wage growth with CPI inflation.' },
    { title: 'Data gets revised',
      body: "The first estimates of jobs and GDP change later as more information arrives. Treat one month's number as a draft, and look for trends across several months." },
  ];
}
