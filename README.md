# Fieldnotes · Service operations dashboard

A compact morning view for 30 days of service activity. It includes an API, service/date/search filters, volume-weighted error rate, valid observed cost, latency, and a small service-health signal.

## Run

Requires Node.js 18 or newer. From this folder:

```sh
npm start
```

Open http://localhost:3000. Run the data handling checks with `npm test`.

## API

`GET /api/usage` returns `{ data, quality, services }`. Optional query parameters: `service`, `from`, `to`, and `q` (matches service or region). Dates are inclusive.

## Data notes

The source has 241 rows. The API normalizes service names to lowercase, removes one exact duplicate, and keeps the distinct mixed-case `Payments-API` entry under `payments-api`. It leaves the two missing `p95_ms` values unavailable rather than inventing latency. A negative cost is retained in the API so it remains inspectable, but excluded from displayed cost totals and called out in the cost caption. After exact deduplication, 240 rows remain; two service-days are absent and are not filled in.

The daily metric cards aggregate only the selected date/service/search window. Error rate is total errors divided by total requests, not an average of daily percentages. Service latency is the mean of available daily p95 observations, so it is a directional summary rather than a mathematically pooled p95.

## One thing I’d change

With more time, I’d add a per-service detail view and compare recent seven-day error rate against the prior seven days, with an explicit minimum-volume threshold before raising a signal.
