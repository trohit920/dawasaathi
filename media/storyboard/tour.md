# Tour film storyboard (tour-1080x1350, tour-1920x1080)

Narration: `narration/tour-en.tmpl.txt` (English master, voiced) and `narration/tour-hi.tmpl.txt`
(Hindi subtitles, PENDING NATIVE REVIEW). The window is 36 to 45 seconds. Every phone screen is
a real capture of the redesigned app (`scripts/capture-app.ts`, function `tour`). Captures are
made on localhost with LOCAL_DEMO=1, so the one stock report shown is a real report sent by the
capture script.

| Scene | Visual | On-screen requirements |
| --- | --- | --- |
| K1 Type | `en-type.png`: typed entry with molecule suggestions | "The same confirm step comes first." |
| K2 My list | `en-list.png`: two demo medicines on My list | Demo badge |
| K3 Kendra area | `en-kendras-area.png`: PIN 175037, area line "Cholthra, Sarkaghat, Mandi", straight-line distances | "Distances are in a straight line, not by road."; `pins_located_share` from the PIN directory meta, with its source |
| K4 Stock | `en-kendras-stock.png`: a Kendra row with a user-report stock line | "User reports, not verified"; demo badge; "Official stock feed: ready if PMBI agrees. Not live." |
| K5 Report | `en-report.png`: the report form | "No name, no phone number."; disclaimer |
