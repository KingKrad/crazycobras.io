// Phase 2: only the inflation topic so far; phase 3 adds the other six and the hint questions.
window.TOPICS = [
  {
    id: 'inflation',
    name: 'Inflation',
    lede: 'How fast prices are rising, and whether the Fed thinks it is too fast.',
    charts: [
      {
        id: 'inf-main', title: 'Inflation, % vs a year ago', range: '10y', ref: { y: 2, label: 'Fed target 2%' },
        series: [
          { id: 'CPIAUCSL', label: 'CPI', color: 'var(--accent)', type: 'line' },
          { id: 'CPILFESL', label: 'Core CPI', color: 'var(--s2)', type: 'line' },
          { id: 'PCEPILFE', label: 'Core PCE', color: 'var(--s3)', type: 'line' },
        ],
      },
    ],
    headings: ['CPI, core and PCE', 'Why it bites', 'Reading the 2% line', 'What people and markets expect'],
    guided: {
      whatIs: 'CPI, from the Bureau of Labor Statistics, tracks the price of a basket of things people buy. Core CPI leaves out food and energy, because their prices swing a lot. The PCE price index, from the Bureau of Economic Analysis, covers more spending and is the measure the Fed targets, with a goal of 2%.',
      why: 'When prices rise faster than pay, your wages and savings buy less. That is why the Fed raises interest rates to fight high inflation.',
      read: 'Compare each line with the dashed 2% line. Core inflation strips out the noisy items, so it shows the underlying trend better than the headline number.',
      forecasts: "The Cleveland Fed estimates what people expect inflation to be over the next year, using surveys and market prices. The 10-year breakeven is the gap between regular and inflation-protected Treasury yields. It is the market's average expected inflation over ten years.",
    },
  },
];
window.PRIMER = [];
