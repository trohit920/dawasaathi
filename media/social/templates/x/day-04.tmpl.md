<!--
platform: x
asset: thread, text only
note: the playbook hook counts prompts and hours. Prompts were not recorded, and the build log has no times of day for a wall-clock span, so neither is claimed. Only the build's API cost (from the build log) is stated.
-->
One public-health app, built with AI agents (Claude Code). API spend for the build itself: {{fact:build_api_cost_usd}}; the agents ran on a subscription, so there is no per-build figure. The build log, phase by phase.
---post---
Data first: the official Jan Aushadhi product and Kendra lists, fetched politely. {{fact:catalogue_rows}} product rows, {{fact:catalogue_medicines}} of them medicines; operators' names and phone numbers dropped at ingestion.
---post---
The matcher is plain TypeScript: exact equality on every salt, salt form, strength, release type and dosage form. Rows it cannot parse ({{fact:catalogue_parse_coverage}} of medicines are parsed) are never matched.
---post---
The model only reads the label into a fixed schema. The user confirms. Code decides. No closest match, ever.
---post---
A separate AI test agent tried to break it. It did break: a " + " in an ingredient name let combination products slip through. Fixed, and regression tests now cover that case. Separately, {{fact:mutation_checks}} synthetic checks found {{fact:mutation_false_matches}} wrong matches.
---post---
Still pending: accuracy on real photos. It stays pending until it is measured.
