// Curated policy, economic and market developments. Facts were compiled on 23 Dec 2026 from search extracts of the
// linked articles; "implication" fields are analysis, not reported fact. Users can add their own in the app.
import type { Development, SourceRef } from '../types.ts';

const S = (name: string, url: string, date: string | undefined, tier: SourceRef['tier'] = 'reported'): SourceRef => ({ name, url, date, tier, retrieved: '2026-12-23' });

export const DEVELOPMENTS: Development[] = [
  {
    id: 'us-tariff-2026', date: '2026-07-24', category: 'trade', evidence: 'reported', title: 'US tariff treatment of Malaysian goods remains unsettled after the reciprocal trade deal fell away',
    summary: "A 20 Feb 2026 US Supreme Court ruling removed the legal basis for the 19% reciprocal rate, and Malaysia's trade minister said in March that the Agreement on Reciprocal Trade no longer applied. Secondary sources describe a 10% Section 301 duty in force since 24 Jul 2026, with a final rate expected in Q1 2027. Semiconductors stay exposed to separate Section 232 action.",
    implication: 'Exporters are planning against a rate that could change again within a quarter. Companies with high US sales and thin margins have the least room; chip and test houses face a separate, larger binary risk under Section 232.',
    industries: [{ id: 'technology', effect: 'negative' }, { id: 'manufacturing', effect: 'negative' }, { id: 'logistics', effect: 'mixed' }], companies: ['INARI', 'MPI', 'VITROX', 'TOPGLOV', 'HARTA'],
    sources: [S('The Star: ART deal not applicable after US Supreme Court overturns tariffs', 'https://www.thestar.com.my/news/nation/2026/03/15/art-deal-not-applicable-after-us-supreme-court-overturns-tariffs-says-johari', '2026-03-15'), S('Free Malaysia Today: Johari confirms trade deal nullified', 'https://www.freemalaysiatoday.com/category/nation/2026/03/15/johari-confirms-malaysia-us-trade-deal-cancelled', '2026-03-15')],
  },
  {
    id: 'exports-nov26', date: '2026-12-18', category: 'trade', evidence: 'confirmed', title: 'November exports rose 75.4% to RM236.9 billion on AI-driven electronics demand',
    summary: 'DOSM headline trade data show exports of RM236.9 billion and a trade surplus of RM42.0 billion in November 2026. Press reports attribute the jump to electrical and electronics shipments, which more than doubled. Source conflict: press coverage calls November a record, but the DOSM series shows October 2026 slightly higher at RM239.4 billion.',
    implication: 'The headline is unusually concentrated in one product group. It supports GDP and the ringgit now, but makes growth more sensitive to a pause in AI capital spending or to US chip tariffs.',
    industries: [{ id: 'technology', effect: 'positive' }, { id: 'logistics', effect: 'positive' }, { id: 'manufacturing', effect: 'positive' }], companies: ['INARI', 'MPI', 'VITROX', 'WPRTS'],
    sources: [S('DOSM: Headline trade', 'https://data.gov.my/data-catalogue/trade_headline', '2026-12-18', 'primary'), S('TechNode Global: November exports surge 75.4 pct', 'https://technode.global/2026/12/18/malaysias-november-exports-surge-75-4-pct-on-ai-driven-ee-demand/', '2026-12-18')],
  },
  {
    id: 'bank-nim', date: '2026-12-07', category: 'economy', evidence: 'reported', title: 'Bank margins narrow to 1.96% while business lending accelerates',
    summary: "The eight listed banks' average net interest margin fell to 1.96% in Q3 2026 from 2.01% in Q2 and 2.04% in Q1. CGS International put October business loan growth at a record 8.9%, with the gross impaired loan ratio unchanged at 1.42%.",
    implication: 'Volume is offsetting price. If deposit competition continues into Q1 2027, earnings rely on fee income and low credit costs, which leaves less cushion should impairments rise.',
    industries: [{ id: 'banking', effect: 'mixed' }], companies: ['MAYBANK', 'CIMB', 'PBBANK', 'RHBBANK', 'HLBANK'],
    sources: [S('The Star: Banks navigate margin squeeze', 'https://www.thestar.com.my/business/business-news/2026/12/07/banks-navigate-margin-squeeze', '2026-12-07'), S('BusinessToday: Record October business loan growth', 'https://www.businesstoday.com.my/2026/12/07/record-october-business-loan-growth-lifts-outlook-on-banking-sector/', '2026-12-07')],
  },
  {
    id: 'opr-nov26', date: '2026-11-05', category: 'monetary', evidence: 'confirmed', title: 'BNM holds the policy rate at 2.75%; the next decision is 21 January 2027',
    summary: 'The Monetary Policy Committee kept the OPR at 2.75% at its last meeting of 2026. Headline and core inflation averaged 1.8% and 1.9% for the year to date, and BNM expects 2026 growth above 5%. Press coverage reports analysts expecting a 25 bp rise in early 2027; BNM has not committed to one.',
    implication: 'A rise would lift asset yields for banks with large floating-rate books before deposits reprice, and raise financing costs for leveraged property, construction and utility groups.',
    industries: [{ id: 'banking', effect: 'mixed' }, { id: 'property', effect: 'negative' }, { id: 'construction', effect: 'negative' }, { id: 'utilities', effect: 'negative' }],
    sources: [S('BNM: Monetary Policy Statement, 5 Nov 2026', 'https://www.bnm.gov.my/-/monetary-policy-statement-05112026', '2026-11-05', 'primary'), S('BusinessToday: BNM holds OPR at 2.75%', 'https://www.businesstoday.com.my/2026/11/05/bnm-holds-opr-at-2-75-sees-inflation-edging-higher-in-2027/', '2026-11-05')],
  },
  {
    id: 'budget-2027', date: '2026-10-09', category: 'fiscal', evidence: 'confirmed', title: 'Budget 2027: RM459.8 billion, with the deficit targeted at 3.3% of GDP',
    summary: 'The government tabled a RM459.8 billion budget. The deficit target narrows to 3.3% of GDP in 2027 from 3.6% in 2026, itself revised from 3.5% because of higher fuel subsidy costs. Tax relief leans towards smaller firms and strategic investors, including a 5% rate on qualifying Global Services Hub income from 1 Jan 2027.',
    implication: 'Consolidation continues but slowly. Development-linked contractors keep a pipeline, while the subsidy bill makes the plan sensitive to oil prices.',
    industries: [{ id: 'construction', effect: 'positive' }, { id: 'consumer', effect: 'positive' }, { id: 'technology', effect: 'positive' }],
    sources: [S('Ministry of Finance: Budget 2027 speech', 'https://mof.gov.my/portal/images/2026/10/09/Budget-2027-Speech.pdf', '2026-10-09', 'primary'), S('TechNode Global: Budget 2027 (PwC)', 'https://technode.global/2026/10/11/malaysia-budget-2027-malaysia-budget-2027-cuts-taxes-for-m40-smes-while-targeting-smaller-fiscal-deficit-pwc/', '2026-10-11')],
  },
  {
    id: 'minimum-wage-2027', date: '2026-10-09', category: 'regulation', evidence: 'reported', title: 'Minimum wage proposed to rise from RM1,700 to RM2,000 in June 2027',
    summary: 'Budget 2027 proposes a RM2,000 monthly minimum from June 2027, exempting smaller firms with annual sales below RM50 million. The Malaysian International Chamber of Commerce and Industry has flagged cost pressure.',
    implication: 'A 17.6% rise in the wage floor falls hardest on labour-heavy businesses: plantations, gloves, retail, hospitality and building contractors. Listed companies are above the exemption threshold.',
    industries: [{ id: 'plantation', effect: 'negative' }, { id: 'manufacturing', effect: 'negative' }, { id: 'consumer', effect: 'mixed' }, { id: 'tourism', effect: 'negative' }, { id: 'construction', effect: 'negative' }], companies: ['99SMART', 'MRDIY', 'TOPGLOV', 'HARTA', 'SDG', 'KLK', 'IOICORP'],
    sources: [S('Conventus Law: Budget 2027 higher minimum wages', 'https://conventuslaw.com/report/malaysia-employment-and-industrial-relations-update-budget-2027-higher-minimum-wages-and-a-new-tax-condition-for-employers/', undefined), S('BusinessToday: MICCI flags cost pressures', 'https://www.businesstoday.com.my/2026/10/09/micci-flags-cost-pressures-from-rm2000-minimum-wage-seeks-clearer-tax-rules/', '2026-10-09')],
  },
  {
    id: 'mida-9m26', date: '2026-11-17', category: 'investment', evidence: 'confirmed', title: 'Approved investments reach RM350.4 billion in nine months, up 20.7%',
    summary: 'MIDA reported RM350.4 billion of approved investments for January to September 2026, against RM290.3 billion a year earlier.',
    implication: 'Approvals lead spending by one to three years and are not all realised. They support demand for industrial land, contractors, power and port capacity if conversion holds.',
    industries: [{ id: 'construction', effect: 'positive' }, { id: 'property', effect: 'positive' }, { id: 'utilities', effect: 'positive' }, { id: 'technology', effect: 'positive' }, { id: 'manufacturing', effect: 'positive' }],
    sources: [S('MIDA: Investment statistics', 'https://www.mida.gov.my/investment-statistics/', undefined, 'primary'), S('The Star: RM350.4bil approved investments in 9M26', 'https://www.thestar.com.my/business/business-news/2026/11/17/malaysia-records-rm3504bil-approved-investments-in-9m26-up-207---mida', '2026-11-17')],
  },
  {
    id: 'construction-q326', date: '2026-11-12', category: 'economy', evidence: 'confirmed', title: 'Construction work done grows 9.0% to RM49.5 billion in Q3 2026',
    summary: 'DOSM reported RM49.5 billion of construction work done in Q3 2026. Civil engineering was the largest segment at RM16.9 billion, and private projects made up 67.2% of the total. The nine-month value rose 8.8% to RM143.9 billion.',
    implication: 'Private, non-residential work is carrying the cycle, much of it linked to industrial and data-centre building. That is a better margin mix than public works, but more exposed to a pause in foreign investment.',
    industries: [{ id: 'construction', effect: 'positive' }, { id: 'property', effect: 'positive' }], companies: ['GAMUDA', 'IJM', 'SUNCON'],
    sources: [S('DOSM: Construction statistics Q3 2026', 'https://www.dosm.gov.my/portal-main/release-content/construction-statistics-q32026', '2026-11-12', 'primary'), S('NST: Construction sector grew 9pct', 'https://www.nst.com.my/amp/business/corporate/2026/11/1576100/construction-sector-grew-9pct-soaring-non-residential-buildings', '2026-11-12')],
  },
  {
    id: 'data-centre-tariff', date: '2026-12', category: 'regulation', evidence: 'reported', title: 'Government studies tiered power and water tariffs for data centres',
    summary: 'The Prime Minister said the government will study multi-tier electricity and water tariffs for data centres, multinationals and high-profit companies without raising domestic rates. In February he told parliament that new data-centre investments not linked to AI had been restricted. Operators on ultra-high-voltage supply already bear transmission upgrade costs.',
    implication: 'Policy is moving from attracting data centres to pricing their load. That protects grid returns for TNB, but could slow the project pipeline that contractors and industrial landowners are counting on.',
    industries: [{ id: 'utilities', effect: 'mixed' }, { id: 'construction', effect: 'negative' }, { id: 'property', effect: 'mixed' }, { id: 'technology', effect: 'mixed' }], companies: ['TENAGA', 'YTLPOWR', 'GAMUDA', 'SUNCON', 'IJM', 'SIMEPROP'],
    sources: [S('Bernama', 'https://bernama.com/en/news.php?id=2642205', undefined), S('Lowyat.NET: Non-AI data centre investments curbed', 'https://www.lowyat.net/2026/383988/pm-non-ai-data-centre-investments-curbed-amid-water-and-electricity-concerns/', undefined)],
  },
  {
    id: 'budi95', date: '2026-09-01', category: 'fiscal', evidence: 'confirmed', title: 'Subsidised RON95 quota restored to 300 litres a month at RM1.99',
    summary: 'The BUDI95 quota, cut to 200 litres in April 2026, returned to 300 litres on 1 September. In mid-December the government was bearing about RM1.38 a litre. The Ministry of Finance earlier put combined petrol and diesel subsidies at RM4 billion a month.',
    implication: 'Household fuel costs are contained, which protects discretionary spending. The fiscal cost rises with oil prices, so this is the subsidy to watch for a policy reversal.',
    industries: [{ id: 'consumer', effect: 'positive' }, { id: 'automotive', effect: 'positive' }, { id: 'logistics', effect: 'mixed' }, { id: 'oilgas', effect: 'mixed' }], companies: ['PETDAG', '99SMART', 'MRDIY'],
    sources: [S('MOF: BUDI95 quota restored to 300 litres', 'https://mof.gov.my/portal/en/news/press-citations/budi95-quota-restored-to-300-litres-a-month', undefined, 'primary'), S('Bernama', 'https://bernama.com/en/news.php?id=2648896', undefined)],
  },
  {
    id: 'carbon-tax', date: '2026-06-24', category: 'regulation', evidence: 'reported', title: 'Carbon tax for iron, steel and energy is still being finalised',
    summary: 'The Ministry of Finance said in June 2026 that the national carbon tax policy was in its final phase, starting with iron, steel and energy. PwC reported in May that the government was reassessing timing because of high energy prices. No rate or firm start date has been published.',
    implication: 'Treat the start date and rate as unknown. Exposure depends on direct emissions and pass-through: regulated utilities can seek recovery, merchant steel and petrochemicals mostly cannot.',
    industries: [{ id: 'utilities', effect: 'mixed' }, { id: 'manufacturing', effect: 'negative' }, { id: 'oilgas', effect: 'negative' }, { id: 'construction', effect: 'negative' }], companies: ['TENAGA', 'MALAKOF', 'PCHEM', 'PMETAL', 'PETGAS'],
    sources: [S('The Star: Carbon tax policy in final phase', 'https://www.thestar.com.my/business/business-news/2026/06/24/national-carbon-tax-policy-in-final-phase-says-mof', '2026-06-24'), S('PwC Malaysia: Preparing for compliance', 'https://www.pwc.com/my/en/publications/2026/preparing-for-compliance-positioning-for-value.html', undefined)],
  },
  {
    id: 'property-1h26', date: '2026-09-10', category: 'economy', evidence: 'reported', title: 'Property transactions slip 2.4% to RM105.1 billion as unsold homes rise',
    summary: 'NAPIC figures reported at the 1H 2026 launch show 187,320 transactions worth RM105.12 billion, against RM107.68 billion a year earlier. Completed unsold homes rose to 33,094 units worth RM17.78 billion, and first-half launches achieved a 16.6% sales rate.',
    implication: 'Weak take-up on new launches points to mispriced or misplaced stock. Industrial land held up better, which favours developers with established industrial parks.',
    industries: [{ id: 'property', effect: 'negative' }, { id: 'banking', effect: 'mixed' }], companies: ['SPSETIA', 'SIMEPROP', 'ECOWLD', 'SUNWAY'],
    sources: [S('MOF: RM105.12bil transactions in 1H 2026', 'https://mof.gov.my/portal/en/news/press-citations/malaysia-property-market-remains-resilient-with-rm105-12-bln-transactions-in-1h-2026-amir-hamzah', undefined, 'primary'), S('NST: 33,094 homes left unsold', 'https://www.nst.com.my/amp/property/2026/09/1542647/built-unwanted-33094-homes-worth-rm1778bil-left-unsold-watch', '2026-09-15')],
  },
  {
    id: 'cpo-stocks', date: '2026-12-10', category: 'economy', evidence: 'reported', title: 'Palm oil stocks hit 3.70 million tonnes, a record, as exports fall',
    summary: 'MPOB data reported by The Star show November stocks up 2.17% on the month to 3.70 million tonnes. Output fell 12.7% to 1.87 million tonnes. HLIB kept a 2027 average price forecast of RM4,500 a tonne, and CGS International expects supply to tighten in 2027.',
    implication: 'Record inventory caps near-term prices, while the bullish 2027 view depends on El Niño and Indonesian supply. Upstream-heavy planters carry the most price risk; downstream refiners benefit from cheaper feedstock.',
    industries: [{ id: 'plantation', effect: 'mixed' }, { id: 'consumer', effect: 'positive' }], companies: ['SDG', 'IOICORP', 'KLK'],
    sources: [S("The Star: Palm oil stocks rise 2.17% in November", 'https://www.thestar.com.my/business/business-news/2026/12/10/malaysia039s-palm-oil-stocks-rise-217-to-37mil-tonnes-in-november---mpob', '2026-12-10'), S('BusinessToday: CGS maintains overweight on plantation', 'https://www.businesstoday.com.my/2026/12/13/cgs-maintains-overweight-on-plantation-sees-supply-tightening-amid-el-nino/', '2026-12-13')],
  },
  {
    id: 'petronas-1h26', date: '2026-08-28', category: 'corporate', evidence: 'reported', title: 'PETRONAS first-half profit holds at RM23.2 billion; 2026 dividend cut to RM20 billion',
    summary: 'PETRONAS reported first-half 2026 revenue of RM152.4 billion and core profit of RM23.2 billion. About RM26 billion of its RM41.4 billion first-half capital spending went to buying the remaining half of Pengerang Refining. The dispute with Sarawak-owned PETROS over gas assets is unresolved.',
    implication: 'Excluding the acquisition, spending on operations was modest, which weakens the pipeline for local service contractors. The Sarawak dispute adds legal uncertainty over gas supply.',
    industries: [{ id: 'oilgas', effect: 'negative' }], companies: ['DIALOG', 'PCHEM', 'PETGAS', 'ARMADA', 'MISC'],
    sources: [S('PETRONAS: Interim financial report 1H 2026', 'https://www.petronas.com/sites/default/files/uploads/content/2026/PETRONAS%20Interim%20Financial%20Report%201H%202026%2028.8.2026_0.pdf', undefined, 'primary'), S('BusinessToday: PETRONAS flattish in 1H', 'https://www.businesstoday.com.my/2026/09/01/petronas-flattish-in-1h-2027-recovery-with-possibly-rm30-billion-dividend-payout/', '2026-09-01')],
  },
  {
    id: 'auto-nov26', date: '2026-12-18', category: 'economy', evidence: 'reported', title: 'Vehicle sales fall 6% in November as import permit rules tighten',
    summary: 'The Malaysian Automotive Association reported 68,092 vehicles sold in November 2026, down from 72,509 a year earlier. The Edge links the fall to fewer fully imported vehicles after revised approved-permit requirements. Ten-month sales were 673,412 units, up 3%.',
    implication: 'Rules now favour local assembly. National brands and groups with assembly plants gain relative to distributors that depend on imported models.',
    industries: [{ id: 'automotive', effect: 'mixed' }], companies: ['SIME', 'BAUTO', 'MBMR', 'DRBHCOM'],
    sources: [S('The Edge Malaysia', 'https://theedgemalaysia.com/node/830284', '2026-12-18'), S('The Star: Vehicle sales decline 7% in October', 'https://www.thestar.com.my/business/business-news/2026/11/20/vehicle-sales-decline-7-in-october', '2026-11-20')],
  },
  {
    id: '5g-dual', date: '2026-10-06', category: 'regulation', evidence: 'reported', title: 'Dual 5G networks go live; CelcomDigi and Maxis move to own DNB',
    summary: "U Mobile left the state-backed DNB network on 30 June 2026 and says its own network covers 90% of the population. CelcomDigi and Maxis confirmed they were buying the government's 41.7% DNB stake. TM signed a three-year wholesale deal with U Mobile in February.",
    implication: "Network duplication raises industry capital intensity while revenue growth is slow. CelcomDigi and Maxis swap wholesale fees for ownership of DNB's funding needs.",
    industries: [{ id: 'telecom', effect: 'mixed' }], companies: ['CDB', 'MAXIS', 'TM', 'AXIATA', 'YTLPOWR'],
    sources: [S('Light Reading: DNB expands 5G capacity as U Mobile pulls out', 'https://www.lightreading.com/5g/dnb-expands-5g-capacity-as-u-mobile-officially-pulls-out', undefined), S('The Rakyat Post: U Mobile completes its 5G rollout', 'https://www.therakyatpost.com/news/2026/10/06/u-mobile-completes-its-5g-rollout-nine-months-early-the-telco-that-entered-the-race-last-has-finished-first/', '2026-10-06')],
  },
  {
    id: 'health-reset', date: '2026-12-05', category: 'regulation', evidence: 'reported', title: 'Private hospital charges face new rules as a base insurance plan starts in 2027',
    summary: 'A standardised base medical insurance plan is due in January 2027 under the RESET programme, alongside diagnosis-related groups to benchmark procedure costs. In December the Finance Minister said the government was studying a legal framework for private hospital charges beyond doctors\' fees.',
    implication: 'Volumes may rise as cover widens, but benchmark pricing limits the revenue-per-patient growth that has driven hospital margins.',
    industries: [{ id: 'healthcare', effect: 'mixed' }], companies: ['IHH', 'KPJ', 'SUNMED'],
    sources: [S('The Star: Medical inflation: will reform bite?', 'https://www.thestar.com.my/business/business-news/2026/12/05/medical-inflation-will-reform-bite', '2026-12-05'), S('MOF: RESET', 'https://www.mof.gov.my/en/reset', '2026-01-22', 'primary')],
  },
  {
    id: 'tourism-9m26', date: '2026-09-30', category: 'economy', evidence: 'reported', title: 'Visitor arrivals are growing at low single digits, short of the pace Visit Malaysia needs',
    summary: 'DOSM counts 33.4 million foreign arrivals in January to September 2026, up 3.7% from 32.2 million. Source conflict: press reports citing tourism officials give 32.3 million, up 2.4%, probably on a different definition. The campaign target of 47 million visitors has been extended to cover 2026 and 2027.',
    implication: 'Growth is positive but slow against the target. Operators that added capacity for the campaign may see weaker pricing than planned.',
    industries: [{ id: 'tourism', effect: 'mixed' }, { id: 'consumer', effect: 'positive' }], companies: ['GENM', 'GENTING', 'AAGB', 'CAPITALA'],
    sources: [S('DOSM: Monthly arrivals by nationality', 'https://data.gov.my/data-catalogue/arrivals', '2026-09-30', 'primary'), S('The Star: Tourism Malaysia seeking bigger allocation', 'https://www.thestar.com.my/news/nation/2026/09/23/budget-2027-tourism-malaysia-seeking-bigger-allocation-to-achieve-47-million-arrivals-target', '2026-09-23'), S('The Sun: Malaysia committed to VM2026-2027 targets', 'https://thesun.my/business/malaysia-committed-to-achieving-vm2026-2027-targets/', undefined)],
  },
  {
    id: 'ports-2026', date: '2026-07-20', category: 'economy', evidence: 'reported', title: 'Port volumes benefit from diverted shipping; Westports doubles planned capacity',
    summary: 'Port Klang handled 6.38 million TEUs in January to May 2026, up 5.4%. The transport minister attributed part of the growth to Middle East shipping disruption. Westports 2 would lift capacity from about 14 million to about 28 million TEUs.',
    implication: 'Transhipment gained from disruption can reverse when routes normalise, while the expansion is a long-dated commitment that raises debt first and volume later.',
    industries: [{ id: 'logistics', effect: 'positive' }], companies: ['WPRTS', 'MISC', 'TASCO'],
    sources: [S("The Star: Ports' container volume expected to grow", 'https://www.thestar.com.my/business/business-news/2026/07/20/ports-container-volume-expected-to-grow-in-2026', '2026-07-20'), S('The Vibes: Middle East disruptions boost ports demand', 'https://www.thevibes.com/articles/news/124796/middle-east-shipping-disruptions-boost-malaysias-ports-demand-transport-minister', undefined)],
  },
  {
    id: 'ge16', date: '2026-12-14', category: 'politics', evidence: 'reported', title: 'A general election is due by February 2028 and may come sooner',
    summary: "No date has been set for the 16th general election. Parliament dissolves automatically on 19 December 2027 and the latest polling date is reported as 17 February 2028. Commentary in December 2026 describes 2027 as an election-minded year.",
    implication: 'Unpopular measures such as broader taxes or subsidy cuts become less likely before the vote. Companies that depend on government contracts or regulated prices should plan for slower decisions.',
    industries: [{ id: 'construction', effect: 'mixed' }, { id: 'utilities', effect: 'mixed' }, { id: 'consumer', effect: 'positive' }], companies: ['GAMUDA', 'IJM', 'TENAGA'],
    sources: [S('The Star: Malaysia 2027, a political year of reckoning', 'https://www.thestar.com.my/opinion/columnists/comment/2026/12/14/malaysia-2027-a-political-year-of-reckoning', '2026-12-14'), S('SAYS: When will the 16th general election be held?', 'https://says.com/my/plus/when-will-malaysias-16th-general-election-be-held', undefined)],
  },
  {
    id: 'confidence-q326', date: '2026-08-27', category: 'economy', evidence: 'reported', title: 'Business confidence turns positive at +5.9% for Q3 2026',
    summary: "DOSM's business tendency survey put overall confidence at +5.9% for Q3 2026, up from -1.8% in Q2. Industry recovered to +8.2% from -3.7%.",
    implication: 'Surveys track expectations rather than orders. The rebound matches the export data but was taken before the autumn sell-off in equities.',
    industries: [{ id: 'manufacturing', effect: 'positive' }, { id: 'consumer', effect: 'positive' }],
    sources: [S('Malay Mail: Business confidence rebounds in 3Q 2026, DOSM says', 'https://www.malaymail.com/news/money/2026/08/27/malaysia-business-confidence-rebounds-in-3q-2026-dosm-says/232877', '2026-08-27'), S('BusinessToday', 'https://www.businesstoday.com.my/2026/08/27/malaysian-business-confidence-rebounds-to-5-9-in-q3-2026-dosm-reports/', '2026-08-27')],
  },
];

/** Reported index levels. No free primary feed exists for the KLCI, so only dated, sourced points are held. */
export const KLCI = {
  points: [
    { date: '2025-12-31', value: 1680.11, source: S('Bernama: Bursa Malaysia, final trading day of 2025', 'https://www.bernama.com/en/news.php?id=2507039', '2025-12-31') },
    { date: '2026-11-13', value: 1582.59, source: S('BusinessToday: What put Bursa under pressure this week', 'https://www.businesstoday.com.my/2026/11/15/from-ai-fears-to-foreign-outflows-what-put-bursa-under-pressure-this-week/', '2026-11-15') },
    { date: '2026-12-18', value: 1516.48, source: S('Bloomberg: FBMKLCI', 'https://www.bloomberg.com/quote/FBMKLCI:IND', '2026-12-18') },
  ],
};

/** Survey indicators that are published without an open API. */
export const SURVEYS = [
  { id: 'business-confidence', name: 'Business confidence', value: '+5.9%', prior: '-1.8%', period: 'Q3 2026', source: DEVELOPMENTS.find(d => d.id === 'confidence-q326')!.sources[0], note: 'DOSM Business Tendency Survey, net balance.' },
  { id: 'consumer-sentiment', name: 'Consumer sentiment (MIER)', value: null, prior: '89.4', period: 'Q4 2023', source: S('MIER: Consumer Sentiment Index', 'https://mier.org.my/consumer-sentiment-index/', undefined), note: 'No 2026 reading was found in open sources; the last figure located was 89.4 for Q4 2023. Check MIER for the current release.' },
];
