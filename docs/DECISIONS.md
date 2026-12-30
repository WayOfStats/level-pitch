# Chair's decisions after the debate (votes of ten)
- M1 Smoothing: triangular ±3, 5-5 tie with decay 0.4. Chair's vote to ±3: the author of the decay rule switched after holding out whole host-country-years.
- M2 Opposition: off by default, one switch for batting and bowling (7-3). One joint fit of batting and bowling strength serves both; no strike-rate factor for batters.
- M3a Batting strike rate: ratio default, points optional (6-4). The author of the points rule withdrew it.
- M3b Economy: ratio default, compressed edge optional (10-0).
- M4 Own record removed from the par at both the source year and the level year (7-3).
- M5 Pool: top 8 of each year, both sides in the pool; innings against other teams kept and levelled with the pool index (9-1), with a switch to drop them.
- M6a Hundreds and fifties by rarity (10-0); never for T20I hundreds. M6b Bowling workload per match adjusted (10-0), switchable.
- M7 "Today" = the last complete year (10-0). That was 2025 on the panel's data, which stopped in March 2026. Results were later extended to 21 December 2026, so the default is now 2026. Any year can be the level.
- Not adopted: runs-saved headline (value of a wicket too soft), z-score, quantile mapping, host-country factor, position-matched par, any claim about whether modern players are better in absolute terms.

## Added on 29 December 2026, at the owner's request

- As-played bars are measured against par over the years the compared players played (the union of their careers). A switch gives par over all years.
- All-time asks for a minimum of runs (3,000 / 2,000 / 1,000) or wickets (200 / 150 / 50), scaled down for a period under 20 years and halved for one country, on top of the earlier minimum of dismissals.
- One calculation for a player's figure, whatever page or card it is on. M4 is applied to the years played only: a player's own record leaves the par of those years, and the par of the level year keeps everyone. Before this, a figure moved by up to about 2% with the company it kept (Kohli 59.0 beside Tendulkar, 58.9 in the Fab Four), and Compare and All-time could disagree.
- Matches are matches played, from the team lists, not matches batted or bowled in.
- Cards: one chart for each statistic, with everyone side by side in their own colours (one player alone: his formats side by side). Every bar starts at zero, each statistic has its own scale, and par in the level year is a dashed line through the bars. For bowling a shorter bar is better, and the chart says so. Small gaps look small. Figures as played stand in brackets. A star means ahead of everyone else on the card by more than luck, by the same test as Compare. (30 December 2026. Before that, bars showed distance from par.)
- Compare page: the same rule as the cards since 30 December 2026. One chart for each statistic, both players side by side, every bar from zero, par as a dashed line, and a bracket for the plausible range. The yearly chart and the stress test also start at zero, and the yearly chart is no longer turned over for bowlers: shorter, or lower, is better everywhere on the page.
- Ready-made fours: per decade, the four with the most Test runs above par, or the most Test runs saved below it, on level 2026, 15 Test innings or more. The 1870s had three Tests and are left out. `tests/cards.test.ts` recomputes the names.
