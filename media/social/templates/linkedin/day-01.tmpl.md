<!--
platform: linkedin
asset: linkedin-hero-1080x1350.mp4 (native upload, captions burned in)
note: superseded by launch-post.md for the launch; repository link in the first comment
-->
I built an open-source prototype that tries one specific thing: going from a photo of a medicine strip to the exact Jan Aushadhi generic, and refusing when it is not sure.

Families in India still pay {{fact:cited_oop_2022_23}} of total health expenditure out of pocket ({{fact:cited_oop_2022_23_asof}}, National Health Accounts via Dataful). Jan Aushadhi Kendras sell generics for {{fact:cited_price_gap}} less, according to the government (Indian Pharma Post, 24 July 2026). PMBI's official Jan Aushadhi Sugam app already covers a lot: generic search with prices, an "Other Brands" comparison, and a Kendra locator. DawaSaathi is meant to sit next to it and explores one step, starting from the strip in your hand:
- the model only reads the label,
- you see and confirm every field the match uses (each salt, salt form, strength and "equivalent to" strength, release type, dosage form) plus the printed price used for the saving,
- deterministic code returns the exact Jan Aushadhi generic, or "no safe match" when anything differs.

What is measured: {{fact:unit_tests_total}} automated tests; {{fact:mutation_false_matches}} wrong matches in {{fact:mutation_checks}} synthetic checks. What is pending: accuracy on real photos, a pharmacist review and a native-speaker review of the translations. The demo strips are synthetic, and there is no live app until PMBI grants data permission.

Independent project, not affiliated with PMBI or the Government of India. Confirm with your doctor or pharmacist before switching.

Link in the first comment.
