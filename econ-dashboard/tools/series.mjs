export const START = '2000-01-01';
export const FETCH_FROM = '1998-01-01'; // two extra years so year-over-year works from 2000
export const TOPICS = ['growth','jobs','inflation','fed','recession','consumers','markets'];
const BEA='U.S. Bureau of Economic Analysis', BLS='U.S. Bureau of Labor Statistics', FRB='Federal Reserve Board',
  FOMC='Federal Open Market Committee (Summary of Economic Projections)';
// freq: d daily, w weekly, m monthly, q quarterly, a annual. transform: level | yoy | diff.
// store:false = fetched for calculations only. projection:true = forecast series, never trimmed, no FETCH_FROM.
export const SERIES = [
  {id:'A191RL1Q225SBEA',topic:'growth',title:'Real GDP growth',units:'% annualized',freq:'q',transform:'level',source:BEA},
  {id:'GDPNOW',topic:'growth',title:'GDPNow estimate',units:'% annualized',freq:'q',transform:'level',source:'Federal Reserve Bank of Atlanta'},
  {id:'INDPRO',topic:'growth',title:'Industrial production',units:'% vs a year ago',freq:'m',transform:'yoy',source:FRB},
  {id:'GDPC1',topic:'growth',title:'Real GDP',units:'billions of chained 2017 dollars',freq:'q',transform:'level',source:BEA,store:false},
  {id:'GDPC1MD',topic:'growth',title:'Fed projection: GDP growth',units:'% Q4 over Q4',freq:'a',transform:'level',source:FOMC,projection:true},
  {id:'UNRATE',topic:'jobs',title:'Unemployment rate',units:'%',freq:'m',transform:'level',source:BLS},
  {id:'PAYEMS',topic:'jobs',title:'Jobs added per month',units:'thousands of jobs',freq:'m',transform:'diff',source:BLS},
  {id:'ICSA',topic:'jobs',title:'Initial jobless claims',units:'claims per week',freq:'w',transform:'level',source:'U.S. Employment and Training Administration'},
  {id:'JTSJOL',topic:'jobs',title:'Job openings',units:'thousands',freq:'m',transform:'level',source:BLS},
  {id:'NROU',topic:'jobs',title:'CBO natural rate of unemployment',units:'%',freq:'q',transform:'level',source:'U.S. Congressional Budget Office',future:true},
  {id:'UNRATEMD',topic:'jobs',title:'Fed projection: unemployment',units:'% Q4 average',freq:'a',transform:'level',source:FOMC,projection:true},
  {id:'CPIAUCSL',topic:'inflation',title:'CPI inflation',units:'% vs a year ago',freq:'m',transform:'yoy',source:BLS},
  {id:'CPILFESL',topic:'inflation',title:'Core CPI inflation',units:'% vs a year ago',freq:'m',transform:'yoy',source:BLS},
  {id:'PCEPI',topic:'inflation',title:'PCE inflation',units:'% vs a year ago',freq:'m',transform:'yoy',source:BEA},
  {id:'PCEPILFE',topic:'inflation',title:'Core PCE inflation',units:'% vs a year ago',freq:'m',transform:'yoy',source:BEA},
  {id:'EXPINF1YR',topic:'inflation',title:'Expected inflation, next 12 months',units:'%',freq:'m',transform:'level',source:'Federal Reserve Bank of Cleveland'},
  {id:'T10YIE',topic:'inflation',title:'10-year breakeven inflation',units:'%',freq:'d',transform:'level',source:'Federal Reserve Bank of St. Louis'},
  {id:'PCECTPIMD',topic:'inflation',title:'Fed projection: PCE inflation',units:'% Q4 over Q4',freq:'a',transform:'level',source:FOMC,projection:true},
  {id:'DFF',topic:'fed',title:'Federal funds rate',units:'%',freq:'d',transform:'level',source:FRB},
  {id:'DFEDTARU',topic:'fed',title:'Fed target range, top',units:'%',freq:'d',transform:'level',source:FRB},
  {id:'DFEDTARL',topic:'fed',title:'Fed target range, bottom',units:'%',freq:'d',transform:'level',source:FRB},
  {id:'FEDTARMD',topic:'fed',title:'Fed projection: policy rate',units:'% at year end',freq:'a',transform:'level',source:FOMC,projection:true},
  {id:'DGS2',topic:'fed',title:'2-year Treasury yield',units:'%',freq:'d',transform:'level',source:FRB},
  {id:'DGS10',topic:'fed',title:'10-year Treasury yield',units:'%',freq:'d',transform:'level',source:FRB},
  {id:'MORTGAGE30US',topic:'fed',title:'30-year mortgage rate',units:'%',freq:'w',transform:'level',source:'Freddie Mac'},
  {id:'T10Y3M',topic:'recession',title:'Yield curve: 10-year minus 3-month',units:'percentage points',freq:'d',transform:'level',source:'Federal Reserve Bank of St. Louis'},
  {id:'T10Y2Y',topic:'recession',title:'Yield curve: 10-year minus 2-year',units:'percentage points',freq:'d',transform:'level',source:'Federal Reserve Bank of St. Louis'},
  {id:'SAHMREALTIME',topic:'recession',title:'Sahm rule indicator',units:'percentage points',freq:'m',transform:'level',source:'Claudia Sahm, via FRED'},
  {id:'RECPROUSM156N',topic:'recession',title:'Recession probability (model)',units:'%',freq:'m',transform:'level',source:'Marcelle Chauvet and Jeremy Piger'},
  {id:'USREC',topic:'recession',title:'NBER recession months',units:'1 = recession',freq:'m',transform:'level',source:'NBER, via FRED',store:false},
  {id:'CES0500000003',topic:'consumers',title:'Average hourly earnings growth',units:'% vs a year ago',freq:'m',transform:'yoy',source:BLS},
  {id:'RSAFS',topic:'consumers',title:'Retail sales growth',units:'% vs a year ago',freq:'m',transform:'yoy',source:'U.S. Census Bureau'},
  {id:'UMCSENT',topic:'consumers',title:'Consumer sentiment',units:'index, 1966 Q1 = 100',freq:'m',transform:'level',source:'University of Michigan'},
  {id:'HOUST',topic:'consumers',title:'Housing starts',units:'thousands of homes, annual rate',freq:'m',transform:'level',source:'U.S. Census Bureau'},
  {id:'SP500',topic:'markets',title:'S&P 500',units:'index',freq:'d',transform:'level',source:'S&P Dow Jones Indices'},
  {id:'VIXCLS',topic:'markets',title:'VIX volatility index',units:'index',freq:'d',transform:'level',source:'Cboe'},
  {id:'BAMLH0A0HYM2',topic:'markets',title:'High-yield bond spread',units:'percentage points',freq:'d',transform:'level',source:'ICE Data Indices'},
];
export const SEP = {fedfunds:'FEDTARMD', unemployment:'UNRATEMD', pce:'PCECTPIMD', gdp:'GDPC1MD'};
