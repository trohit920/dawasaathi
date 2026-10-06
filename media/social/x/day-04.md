STATUS: READY

One public-health app, built with AI agents (Claude Code). API spend for the build itself: US$0.00; the agents ran on a subscription, so there is no per-build figure. The build log, phase by phase.
---post---
Data first: the official Jan Aushadhi product and Kendra lists, fetched politely. 2,439 product rows, 2,125 of them medicines; operators' names and phone numbers dropped at ingestion.
---post---
The matcher is plain TypeScript: exact equality on every salt, salt form, strength, release type and dosage form. Rows it cannot parse (78.45% of medicines are parsed) are never matched.
---post---
The model only reads the label into a fixed schema. The user confirms. Code decides. No closest match, ever.
---post---
A separate AI test agent tried to break it. It did break: a " + " in an ingredient name let combination products slip through. Fixed, and regression tests now cover that case. Separately, 237,667 synthetic checks found 0 wrong matches.
---post---
Still pending: accuracy on real photos. It stays pending until it is measured.
