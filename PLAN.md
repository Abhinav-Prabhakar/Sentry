# Sentry implementation plan

Preserve the two reference screens, including their serif headings, white surfaces, narrow rail, relief maps, glass pins, D3 marks and compact typography. Keep the app usable by opening index.html.

1. Replace disconnected demo values with one asset register. Derive time series, scores, alerts and all breakdowns from dated readings. Label simulated data. Support manual entry, editable readings and portable files.
2. Wire search, scope, date range, accessible navigation, map interaction, detail views, export and sharing. Keep current counts distinct from historical measurements.
3. Complete the rail with Assets, Alerts, Intelligence, Reports, Data and Settings. Give each a specific task. Use layered terrain illustrations for hazards, small multiples for comparisons and printable snapshots for reports.
4. Test navigation and persistence, import errors, empty states, downloads and narrow screens. Respect reduced motion. Document the data model and boundaries.

## Visual revision

Keep the original overview and world map as references. Give each remaining view a visual question to answer above the detailed records.

- Assets — where are the sites and which scores are moving? Pair the four prints with a projected globe, regional breakdown and per-asset traces.
- Alerts — how many crossed the current threshold, and what still needs review? Show history, hazard counts and review progress.
- Intelligence — how do the hazards compare? Plot them on a common scale and connect dates to the existing daily drill-down.
- Reports — compose a printable illustrated summary with exposure, history and visual risk indicators.
- Data — show coverage and recording activity and make the import surface inviting.
- Settings — preview the threshold and score bands using actual records. Make the motion control demonstrate its effect.
- Verify each view in Chrome, including filters, empty data, phones, print and reduced motion.
- Revisit the two reference views with selectable exposure columns, actionable risk legends and a map density layer. Check navigation, mobile filters and the asset editor. Publish the reviewed feature branch.
