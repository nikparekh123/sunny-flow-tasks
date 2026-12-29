/**
 * The groups a company is compared in. `co` are its rivals: only when a sentence holds for all of them does it say "its rivals".
 * `fund` 1: the fund follows the group closely enough to stand for it. 0: the group is the average of its companies.
 * A company in none of these is compared with the biggest ones of its own industry, so a new one never waits for a list.
 */
export interface Group { n: string; pl: string; f: string; lab: string; fund: 0 | 1; co: string[] }
const T = `Chips|chip makers|SMH|1|NVDA AMD AVGO TSM INTC QCOM MRVL ARM
Chip machines|chip machine makers|SMH|0|ASML AMAT LRCX KLAC
Memory|memory makers|SMH|0|MU SNDK WDC STX
AI servers|AI server makers|SMH|0|DELL SMCI HPE VRT ANET
Software|software companies|IGV|1|MSFT CRM ORCL NOW ADBE INTU WDAY SNOW
Cybersecurity|cybersecurity companies|CIBR|1|CRWD PANW FTNT ZS OKTA S
Big tech|big tech companies|QQQ|0|AAPL MSFT GOOGL AMZN META
AI|big AI companies|QQQ|0|ANT GOOGL MSFT META
Quantum|quantum companies|QTUM|0|IONQ RGTI QBTS
Space|space companies|ARKX|0|SPCX RKLB ASTS LUNR
Defense|defense companies|ITA|1|LMT RTX NOC GD BA
Airlines|airlines|JETS|1|DAL UAL AAL LUV JBLU
Uranium|uranium miners|URA|1|CCJ UEC DNN NXE LEU
New nuclear|new nuclear companies|NLR|0|OKLO SMR NNE BWXT
Power|power companies|XLU|1|NEE SO DUK CEG VST
Solar|solar companies|TAN|1|FSLR ENPH RUN SEDG
Oil|oil companies|XLE|1|XOM CVX COP SLB OXY
Big banks|big banks|XLF|1|JPM BAC WFC C GS MS
Regional banks|regional banks|KRE|1|USB PNC TFC FITB
Cards|card companies|IPAY|0|V MA AXP COF
Pay later|pay later companies|IPAY|0|AFRM KLAR SEZL PYPL
Payments|payment companies|IPAY|0|FIS FISV GPN XYZ TOST PYPL
Brokers|brokers|IAI|0|HOOD SCHW IBKR COIN
Bitcoin stocks|Bitcoin companies|IBIT|0|COIN MSTR MARA RIOT
Insurers|insurers|KIE|1|PGR ALL TRV CB HIG
Pharma|drug makers|PPH|1|LLY PFE MRK JNJ ABBV BMY
Weight loss drugs|weight loss drug makers|PPH|0|LLY NVO HIMS VKTX
Biotech|biotech companies|XBI|1|MRNA BIIB AMGN GILD VRTX REGN
Medical devices|medical device makers|IHI|1|ISRG MDT ABT SYK BSX
Health insurers|health insurers|IHF|1|UNH CI CVS HUM ELV
Big stores|big stores|XRT|0|WMT TGT COST HD LOW
Discount stores|discount stores|XRT|0|DG DLTR FIVE BURL ROST TJX
Online shops|online shops|XLY|0|AMZN EBAY ETSY CHWY
Sportswear|sportswear brands|XRT|0|NKE LULU ONON DECK VFC
Clothing|clothing brands|XRT|0|GAP ANF AEO URBN
Restaurants|restaurants|XLY|0|MCD SBUX CMG DRI YUM
Drinks|drink makers|XLP|0|KO PEP KDP MNST
Household|household brands|XLP|0|PG CL KMB CLX
Homebuilders|homebuilders|ITB|1|DHI LEN PHM TOL
Property|landlords|XLRE|1|PLD AMT EQIX O SPG
Cars|carmakers|CARZ|1|F GM TSLA RIVN LCID TM
Chinese internet|Chinese internet companies|KWEB|1|BABA JD PDD BIDU
Chinese cars|Chinese carmakers|KWEB|0|NIO XPEV LI
Streaming|streaming companies|XLC|0|NFLX DIS SPOT
Phone companies|phone companies|IYZ|1|T VZ TMUS
Social media|social media companies|XLC|0|META PINS SNAP RDDT
Rides and delivery|ride and delivery companies|XLY|0|UBER LYFT DASH
Travel|travel companies|XLY|0|BKNG ABNB MAR CCL RCL
Transport|shippers and railways|IYT|1|UPS FDX UNP CSX
Machines|machine makers|XLI|1|CAT DE GE HON ETN CMI
Gold miners|gold miners|GDX|1|NEM AEM KGC
Copper|copper miners|COPX|1|FCX SCCO TECK
Steel|steel makers|SLX|1|NUE STLD CLF
Rare earths|rare earth miners|REMX|1|MP USAR
Tax and credit|tax and credit companies|XLI|0|INTU HRB EFX`;
export const GROUPS: Group[] = T.split('\n').map((l) => { const [n, pl, f, u, co] = l.split('|'); return { n, pl, f, lab: '', fund: Number(u) as 0 | 1, co: co.split(' ') }; });
for (const g of GROUPS) g.lab = `${g.f}, ${g.n.toLowerCase().replace('chinese', 'Chinese').replace('bitcoin', 'Bitcoin').replace(/^ai\b/, 'AI')}`;
/** Two things that belong side by side: [symbol, its words, symbol, its words]. */
export const PAIRS: [string, string, string, string][] = [['SMH', 'Chip makers', 'IGV', 'software companies'], ['CIBR', 'Cybersecurity stocks', 'IGV', 'software stocks'], ['XBI', 'Biotech stocks', 'PPH', 'big drug makers'], ['KRE', 'Regional banks', 'XLF', 'big banks'], ['URA', 'Uranium stocks', 'XLE', 'oil stocks'], ['NLR', 'Nuclear stocks', 'XLU', 'power companies'], ['TAN', 'Solar stocks', 'XLE', 'oil stocks'], ['ITB', 'Homebuilders', 'XRT', 'stores'], ['GDX', 'Gold miners', 'GC=F', 'gold'], ['COPX', 'Copper miners', 'HG=F', 'copper'], ['XLY', 'Shopping stocks', 'XLP', 'food and household stocks'], ['IWM', 'Small companies', 'QQQ', 'QQQ'], ['QQQE', 'The average tech stock', 'QQQ', 'QQQ'], ['RSP', 'The average stock', 'SPY', 'SPY'], ['KWEB', 'Chinese internet stocks', 'QQQ', 'QQQ'], ['ARKK', 'ARKK', 'QQQ', 'QQQ'], ['BTC-USD', 'Bitcoin', 'GC=F', 'gold'], ['JETS', 'Airlines', 'CL=F', 'oil'], ['CARZ', 'Carmakers', 'CL=F', 'oil'], ['HYG', 'Risky company bonds', 'TLT', 'long government bonds'], ['QTUM', 'Quantum stocks', 'SMH', 'chip makers'], ['ARKX', 'Space stocks', 'ITA', 'defense stocks'], ['IHF', 'Health insurers', 'PPH', 'drug makers'], ['SI=F', 'Silver', 'GC=F', 'gold'], ['REMX', 'Rare earth miners', 'COPX', 'copper miners']];
export const WORLD: Record<string, string> = { SPY: 'America', VGK: 'Europe', EWG: 'Germany', EWU: 'Britain', EWQ: 'France', EWJ: 'Japan', FXI: 'China', INDA: 'India', EWY: 'Korea', EWT: 'Taiwan', EWZ: 'Brazil', EWW: 'Mexico', EWC: 'Canada', EWA: 'Australia' };
export const SECTORS: Record<string, string> = { XLK: 'Technology', XLC: 'Media', XLV: 'Health care', XLP: 'Staples', XLY: 'Shopping', XLF: 'Financials', XLI: 'Industrials', XLE: 'Energy', XLU: 'Utilities', XLB: 'Materials', XLRE: 'Property' };
export const ARK = ['ARKK', 'ARKG', 'ARKQ', 'ARKW', 'ARKF', 'ARKX'];
export const THINGS: Record<string, string> = { 'CL=F': 'Oil', 'GC=F': 'Gold', 'SI=F': 'Silver', 'HG=F': 'Copper', 'DX-Y.NYB': 'The dollar', 'BTC-USD': 'Bitcoin', 'ETH-USD': 'Ether' };
/** What the biggest industries are called in a sentence: "other ...". An industry that is not here is only compared by name. */
export const TRADE: Record<string, string> = { 'Banks - Regional': 'regional banks', Biotechnology: 'biotech companies', 'Specialty Industrial Machinery': 'machine makers', Semiconductors: 'chip makers', 'Asset Management': 'money managers', 'Aerospace & Defense': 'defense companies', 'Medical Devices': 'medical device makers', 'Specialty Chemicals': 'chemical makers', 'Information Technology Services': 'tech service companies', 'Auto Parts': 'car part makers', 'Insurance - Property & Casualty': 'insurers', 'Capital Markets': 'brokers', 'Oil & Gas E&P': 'oil producers', 'Engineering & Construction': 'builders', 'Utilities - Regulated Electric': 'power companies', 'Building Products & Equipment': 'building suppliers', 'Semiconductor Equipment & Materials': 'chip machine makers', 'Medical Instruments & Supplies': 'medical suppliers', 'Electronic Components': 'electronics makers', 'Diagnostics & Research': 'lab companies', 'REIT - Retail': 'store landlords', 'Drug Manufacturers - Specialty & Generic': 'drug makers', 'Packaged Foods': 'food makers', 'Medical Care Facilities': 'hospital companies', 'Credit Services': 'lenders', 'Oil & Gas Midstream': 'pipeline companies', 'Communication Equipment': 'network gear makers', 'Oil & Gas Equipment & Services': 'oil service companies', 'Specialty Retail': 'stores', Restaurants: 'restaurants', 'Banks - Diversified': 'big banks', 'Computer Hardware': 'hardware makers', 'Electrical Equipment & Parts': 'electrical gear makers', 'Insurance - Life': 'life insurers', Entertainment: 'entertainment companies', 'Packaging & Containers': 'packaging makers', 'REIT - Residential': 'apartment landlords', 'Residential Construction': 'homebuilders', Gold: 'gold miners', 'Industrial Distribution': 'industrial suppliers', 'Integrated Freight & Logistics': 'shippers', 'Auto & Truck Dealerships': 'car dealers', 'Utilities - Regulated Gas': 'gas companies', 'Health Information Services': 'health software companies', 'Resorts & Casinos': 'casinos', Leisure: 'leisure companies', 'Financial Data & Stock Exchanges': 'exchanges', 'Insurance - Specialty': 'special insurers', 'REIT - Mortgage': 'mortgage investors', 'REIT - Healthcare Facilities': 'health care landlords', Trucking: 'truckers', 'Oil & Gas Integrated': 'big oil companies', 'Internet Retail': 'online shops', 'Travel Services': 'travel companies', 'Auto Manufacturers': 'carmakers', Airlines: 'airlines', 'Apparel Retail': 'clothing stores', 'Rental & Leasing Services': 'rental companies', 'Farm & Heavy Construction Machinery': 'heavy machine makers', 'Insurance Brokers': 'insurance brokers', 'Telecom Services': 'phone companies', 'Household & Personal Products': 'household brands', 'Education & Training Services': 'education companies', 'REIT - Office': 'office landlords', 'REIT - Industrial': 'warehouse landlords', 'REIT - Hotel & Motel': 'hotel landlords', 'Healthcare Plans': 'health insurers', 'Drug Manufacturers - General': 'big drug makers', 'Other Industrial Metals & Mining': 'miners', Railroads: 'railways', 'Apparel Manufacturing': 'clothing brands', 'Tools & Accessories': 'tool makers', 'Food Distribution': 'food suppliers', 'Utilities - Regulated Water': 'water companies', 'Footwear & Accessories': 'shoe brands', 'Discount Stores': 'discount stores', Lodging: 'hotels', Steel: 'steel makers', 'Building Materials': 'cement makers', 'Beverages - Brewers': 'brewers', 'Farm Products': 'food producers', 'Advertising Agencies': 'ad companies', 'Agricultural Inputs': 'fertilizer makers', 'Waste Management': 'waste companies', 'Oil & Gas Refining & Marketing': 'refiners', Solar: 'solar companies', Gambling: 'betting companies', 'Medical Distribution': 'drug suppliers', Chemicals: 'chemical makers' };
