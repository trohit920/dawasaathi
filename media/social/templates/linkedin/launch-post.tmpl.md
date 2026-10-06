<!--
platform: linkedin
asset: linkedin-hero-1080x1350.mp4 (native upload, captions burned in, no voice)
first comment: Code and docs: https://github.com/trohit920/dawasaathi
-->
I have been building DawaSaathi, an open-source prototype that tries one narrow thing: take a photo of an Indian medicine strip, and find the exact Jan Aushadhi generic, or say "no safe match, ask your pharmacist" when it is not sure.

PMBI's official Jan Aushadhi Sugam app already does a lot here: generic search with prices, an "Other Brands" comparison, a Kendra locator, voice search and several languages. If you need a generic today, use Sugam. DawaSaathi is meant to sit next to it, starting from the strip in your hand.

How it works: a model only reads the label, you confirm every field, and plain code requires every salt, strength, release type and dosage form to be identical. No closest match, no dosing advice.

What is measured: {{fact:unit_tests_total}} automated tests and {{fact:mutation_false_matches}} wrong matches in {{fact:mutation_checks}} synthetic checks.

What is not done yet: accuracy on real photos is not measured, the demo strips are synthetic, a pharmacist review and native-language reviews are pending, and there is no live app until PMBI grants data permission.

Feedback from pharmacists and public-health folks is very welcome. Link in the first comment.

Independent project, not affiliated with PMBI or the Government of India.

#OpenSource #PublicHealth #India

---first comment---
Code and docs: https://github.com/trohit920/dawasaathi
