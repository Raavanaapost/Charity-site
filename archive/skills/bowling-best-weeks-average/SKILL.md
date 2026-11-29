---
name: "bowling-best-weeks-average"
description: "Use when updating Raavanaa bowling league scores or season averages, to apply the best-16-of-19 weeks drop rule and cross-check the page."
---

# Best-weeks season average (Raavanaa bowling league)

The season is 19 weeks. Each bowler's best 16 weeks count, so their 3 lowest weeks are dropped. While the season is running, drops build up as the weeks go.

## The rule

1. A week's value is the bowler's average for that night (all games they bowled that night). Show it to one decimal, truncated, never rounded.
2. Number of weeks dropped, based on how many league weeks have been held so far:
   - weeks 1 to 3: 0
   - weeks 4 to 7: 1
   - weeks 8 to 11: 2
   - week 12 onwards: 3
3. A week the bowler missed counts as a dropped week first. Only the drops left over are taken from their lowest bowled weeks.
4. Always recompute the dropped set from scratch as the lowest weeks. If a new week is lower than a week dropped earlier, the new week is dropped and the earlier one comes back.
5. Never drop every week: a bowler always keeps at least one bowled week.
6. Season average = total pins of the kept weeks / games in the kept weeks, truncated to one decimal.
7. Keep the full average (every game, nothing dropped) visible next to it, and show which weeks were dropped.

## Where it lives

In `page.html` (repo Raavanaapost/raavanaa-bowling, push to main, live in about 5 minutes):
- `DROPS(weeksHeld)` sets the drop count; `LEAGUE_WEEKS` and `lastWeekAll` come from `GAMES`.
- `bowlers(0)` (whole season) sets `avg` = best-weeks average, `full`, `dropped`, `missed`, `wkAvg`. `bowlers(week)` for a single night does not drop anything.
- Stats table shows Avg and Full avg; the player card shows a "Dropped: ..." line.
- Pin totals (Kingpin race) are not affected.

## Each weekly update

After adding a week's GAMES:
1. Check the number of league weeks in the data and the drop count it gives.
2. Open the page (Playwright, file URL, `#stats`) and read the Bowler Stats table and a few player cards.
3. Cross-check at least the top three bowlers by hand: list their night averages, mark missed weeks, drop the lowest as per the rule, and confirm Avg matches.
4. Mention in the reply who had a week newly dropped or a dropped week swapped for a new low one, if notable.