<!--
platform: linkedin
asset: carousel slide 7 as an image
-->
My first matcher let a combination product through on one ingredient. Here's how a separate test pass caught it.

A separate AI test agent (one of the agent roles in this build) gave the matcher a strip ingredient whose name contained " + ". The matcher treated it as one component and never checked the others, so combination products matched. The fix checks every component and the component count, and regression tests now cover the case.

The same test agent found that my first self-match metric could never fail: it compared the matcher with itself. It is now an independent canonical comparison, plus a separate mutation eval over every attribute: {{fact:mutation_false_matches}} wrong matches in {{fact:mutation_checks}} synthetic checks.

And medicines whose list rows could not be parsed were reported as "not in the list". They now get a separate "cannot verify" answer that sends you to a Kendra or a pharmacist.

Independent project, not affiliated with PMBI or the Government of India.
