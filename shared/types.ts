// Domain model. Every figure carries a reporting period and a source; missing values are null, never zero.

export type SourceTier = 'primary' | 'secondary' | 'reported' | 'user';

export interface SourceRef {
  name: string;
  url?: string;
  /** Publication / observation date, ISO. */
  date?: string;
  /** When this app retrieved it, ISO. */
  retrieved?: string;
  tier: SourceTier;
}

/** How far a statement can be relied on. Shown next to every claim in the product. */
export type EvidenceClass = 'confirmed' | 'reported' | 'interpretation' | 'ai';

export type PeriodKind = 'annual' | 'quarter' | 'ttm';

export type LineItem =
  | 'revenue' | 'grossProfit' | 'operatingIncome' | 'ebitda' | 'interestExpense' | 'pretax' | 'tax'
  | 'minority' | 'netIncome' | 'eps' | 'dps' | 'unusual'
  | 'ocf' | 'capex' | 'fcf' | 'dividendsPaid' | 'debtIssued' | 'debtRepaid' | 'changeWC'
  | 'cash' | 'debt' | 'shortDebt' | 'equity' | 'commonEquity' | 'assets' | 'currentAssets' | 'currentLiabilities'
  | 'liabilities' | 'receivables' | 'inventory' | 'goodwill' | 'shares'
  | 'netInterestIncome' | 'nonInterestIncome' | 'loanLosses' | 'nonInterestExpense'
  | 'grossLoans' | 'loanAllowance' | 'deposits';

export interface Period {
  /** e.g. "FY2025", "Q3 2026", "TTM Q3 2026" */
  label: string;
  end: string;
  kind: PeriodKind;
  /** Annual accounts are normally audited; quarterlies filed with Bursa are not. */
  audit: 'annual-accounts' | 'unaudited' | 'audited' | 'unknown';
  v: Partial<Record<LineItem, number | null>>;
  /** Overrides the company-level source, e.g. figures typed in or taken from an uploaded report. */
  source?: SourceRef;
}

export interface FeedItem { title: string; text?: string; date: string; url?: string; type: string; source: string }

export interface Company {
  id: string;
  ticker?: string;
  name: string;
  industry: IndustryId;
  listed: boolean;
  bank?: boolean;
  currency: string;
  description?: string;
  classification?: string;
  founded?: number | null;
  employees?: number | null;
  website?: string;
  fiscalYear?: string;
  isin?: string;
  executives?: { name: string; title: string }[];
  price?: { last: number; date: string; changePct: number | null; low52: number | null; high52: number | null; marketCap: number | null };
  /** Price at the start of each look-back window. */
  priceRef?: Record<string, number | null>;
  history?: [string, number][];
  pe?: number | null;
  annual: Period[];
  quarterly: Period[];
  ttm?: Period | null;
  segments?: { title: string; periods: string[]; rows: { name: string; values: (number | null)[] }[] }[];
  dividends?: { exDate: string; amount: number; currency: string; pay?: string }[];
  feed?: FeedItem[];
  source: SourceRef;
  /** Added by the user rather than shipped with the desk. */
  custom?: boolean;
  /** Free-form profile fields the user maintains (ownership, customers ...). */
  profile?: Partial<Record<'ownership' | 'board' | 'subsidiaries' | 'customers' | 'geography' | 'products' | 'strategy', string>>;
}

export interface UniverseRow { ticker: string; name: string; marketCap: number | null; price: number | null; change: number | null; revenue: number | null }

export interface Series {
  id: string;
  name: string;
  unit: string;
  freq: 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'annual' | 'event';
  points: [string, number][];
  source: SourceRef;
  note?: string;
}

export interface MacroData { generated: string; series: Record<string, Series> }

export type IndustryId =
  | 'banking' | 'construction' | 'property' | 'utilities' | 'oilgas' | 'telecom' | 'technology' | 'manufacturing'
  | 'automotive' | 'healthcare' | 'plantation' | 'consumer' | 'logistics' | 'tourism';

export interface Development {
  id: string;
  date: string;
  title: string;
  summary: string;
  /** Why it matters: analytical, always labelled as interpretation. */
  implication: string;
  category: 'monetary' | 'fiscal' | 'trade' | 'regulation' | 'investment' | 'corporate' | 'economy' | 'politics';
  evidence: EvidenceClass;
  industries: { id: IndustryId; effect: 'positive' | 'negative' | 'mixed' }[];
  companies?: string[];
  sources: SourceRef[];
}

export type RiskCategory = 'financial' | 'operational' | 'market' | 'regulatory' | 'governance';
export type Level = 1 | 2 | 3 | 4 | 5;
export type Direction = 'increasing' | 'stable' | 'decreasing' | 'unknown';
export type Rag = 'red' | 'amber' | 'green' | 'none';

export interface Evidence { text: string; source: SourceRef; period?: string; page?: number; docId?: string }

export interface Risk {
  id: string;
  companyId: string;
  category: RiskCategory;
  type: string;
  title: string;
  description: string;
  evidence: Evidence[];
  evidenceClass: EvidenceClass;
  probability: Level;
  impact: Level;
  horizon: 'Near term (0–6 months)' | 'Medium term (6–24 months)' | 'Long term (2+ years)';
  direction: Direction;
  implications: string;
  indicators: string[];
  mitigations: string[];
  origin: 'rules' | 'ai' | 'user' | 'document';
}

export interface DocFinding {
  id: string;
  text: string;
  page: number | null;
  quote?: string;
  /** True when the quote was found verbatim on the cited page. */
  verified?: boolean;
  severity?: 'high' | 'medium' | 'low';
  kind?: string;
  evidenceClass: EvidenceClass;
}

export interface DocFigure { metric: string; item?: LineItem; value: number; unit: string; prior?: number | null; page: number; line: string }

export const DOC_SECTIONS = {
  summary: 'Executive summary',
  figures: 'Key financial figures',
  outlook: "Management's assessment and outlook",
  segments: 'Business segment performance',
  strategy: 'Strategic priorities',
  capital: 'Capital allocation and investments',
  governance: 'Governance issues',
  operations: 'Operational challenges',
  risks: 'Risk disclosures',
  changes: 'Changes compared with previous reports',
} as const;
export type DocSection = keyof typeof DOC_SECTIONS;

export interface DocAnalysis {
  engine: 'rules' | 'ai';
  created: string;
  model?: string;
  coverage: string;
  sections: Partial<Record<DocSection, DocFinding[]>>;
  figures: DocFigure[];
  critical: DocFinding[];
}

export interface DocMeta {
  id: string;
  name: string;
  type: string;
  companyId?: string;
  period?: string;
  pages: number;
  chars: number;
  size: number;
  added: string;
  mime: string;
  tags?: string[];
  scanned?: boolean;
  analysis?: DocAnalysis;
  aiAnalysis?: DocAnalysis;
}

export interface Settings {
  theme: 'system' | 'light' | 'dark';
  /** Score (probability × impact) at or above which a risk turns amber / red. */
  amber: number;
  red: number;
  thresholds: RiskThresholds;
  panels: string[];
  months: number;
}

export interface RiskThresholds {
  debtToEquity: number;
  netDebtToEbitda: number;
  interestCover: number;
  currentRatio: number;
  marginDropPts: number;
  profitDropPct: number;
}

export const DEFAULT_THRESHOLDS: RiskThresholds = {
  debtToEquity: 1, netDebtToEbitda: 3, interestCover: 3, currentRatio: 1.2, marginDropPts: 2, profitDropPct: 15,
};
