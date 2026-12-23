# Malaysia Market Intelligence

A corporate intelligence desk for Malaysia. It follows the economy and Bursa-listed companies, reads uploaded reports critically, scores risks with their evidence, compares competitors, and answers research questions with numbered sources.

It is built around five stages: **monitor, research, analyse, identify risk, decide.**

## Run it

Needs Node.js 22.18 or later.

```bash
npm install
npm run build
npm start
```

Open http://localhost:8787. The first start fetches company data, which takes up to a minute.

To turn on the AI features, copy `.env.example` to `.env`, set `ANTHROPIC_API_KEY`, and restart. Without a key the desk still works: a rules engine writes the assessments, reads documents and answers questions.

For development, `npm run dev` starts the server and a hot-reloading page on http://localhost:5173.

## What it does

| Section | Contents |
|---|---|
| Market Overview | Official indicators, KLCI reference levels, sector performance, watchlist, announcements, policy developments. Panels can be hidden and reordered |
| Company Intelligence | 52 full profiles, and any other Bursa company from search. Private companies can be added by hand |
| Financial Analysis | 30 corporate and 16 bank measures over five years or 20 quarters, a net profit bridge, return on equity breakdown, stress test |
| Reports & Documents | PDF, Word, text, CSV and HTML. Ten section summaries, key figures, critical reading, report comparison, page viewer |
| Risk Monitor | Five categories, probability and impact matrix, evidence, direction, horizon, mitigation, and a record of every change |
| Industry Intelligence | 14 industries linking official data, policy and companies |
| Competitor Analysis | Up to five companies, peer medians, and an explanation of why results differ. No rankings |
| AI Research Assistant | Six-part answers that cite numbered evidence. Optional web search |
| My Watchlist, Research Archive | Lists, notes, saved findings, assessment history, PDF and Excel export, backup |

## Data

| Source | Used for | Access |
|---|---|---|
| Bank Negara Malaysia | Policy rate | Open API |
| Department of Statistics Malaysia, via data.gov.my | GDP, prices, trade, labour, output, FDI, arrivals, exchange rates, fuel prices | Open API |
| World Bank | Annual indicators | Open API |
| S&P Global Market Intelligence, as shown by StockAnalysis | Company accounts, prices, filing lists | Web pages |
| Curated developments, `shared/research/developments.ts` | Policy and market events, each with links | Compiled 23 December 2026 |

Company data belongs to its provider. It is **not** included in this repository; each install fetches its own copy for its own use. Check the provider's terms before using it commercially or passing it on, or replace `server/connectors/companies.ts` with a licensed feed.

Update economic data under **Data & Settings**, one company with **Update** on its page, or everything with `npm run refresh`. Set `REFRESH_HOURS` to do it on a schedule.

### Research standards

- Every figure has a period and a source. Quarterly figures are marked unaudited.
- Missing values show as a dash and never as zero. Ratios that would mislead are withheld, such as return on equity when equity is negative.
- Single quarters, full years and trailing 12 months are labelled, and only like periods are compared.
- Claims are marked Confirmed, Reported, Interpretation or AI-generated.
- Quotes from AI readings are matched against the cited page. Those that do not match are marked.
- References in answers that point to nothing are flagged.

### Known limits

- There is no free official feed for the FTSE Bursa Malaysia KLCI. Dated, reported levels are shown, beside a composite calculated from tracked companies.
- MIER consumer sentiment has no open series, and no 2026 reading was found.
- Shareholders, full boards, subsidiaries and major customers are not in open data. Record them from annual reports on the Profile tab.
- Scanned PDFs need text recognition first.
- Industry briefs were drafted with AI and are labelled so.

## Privacy and access

Notes, documents and settings stay in `data-store/` on the machine running the server. Text is sent to Anthropic only when you ask for an AI answer, reading or risk scan. Web search is off unless you tick it.

The server listens on this machine only. To reach it from elsewhere, set `HOST` and `ACCESS_PASSWORD`, and put it behind HTTPS.

## Code

```
shared/     Domain model, analysis, risk rules, document reading, research content (no I/O, fully tested)
server/     Storage, data connectors, Claude proxy
src/        React interface
scripts/    Data refresh
tests/      npm test
```

This is research support and not investment advice. Check figures against the original filings.
