# UI design

A dark, mobile-first interface with green accents, readable score digits and restrained red live/wicket indicators. Simulated data is labeled as a demo match.

## Mobile layout

```text
+--------------------------------+
| KRIKBUZZ LIVE           Sign in|
| LIVE  Demo T20  •  Connected   |
| India                 128/3    |
| 14.2 overs             RR 8.93 |
| Recent: 1  4  0  W  6  2       |
|--------------------------------|
| Live   Picks   Ranks   Chat   AI|
|--------------------------------|
| BALL-BY-BALL                   |
| 14.2   2 runs                  |
|        Commentary              |
| 14.1   Dot ball                |
|        Commentary              |
+--------------------------------+
```

## Desktop

Main column: scoreboard and ball feed. Secondary column: upcoming over prediction / leaderboard / chat and Ask. On mobile use tab navigation and avoid horizontal overflow.

## Interaction states

Loading skeleton for score; offline/reconnecting banner retains the last score; show replay progress on recovery. Forms display server validation and disable duplicate submission while pending. Prediction options communicate virtual points only and show locked/settled states. Chat uses a labeled composer and visible moderation/rate-limit messages. Ask shows the facts or a clear refusal instead of invented data.

Keyboard focus is visible. Buttons have accessible names; connection status and new score changes are announced through restrained live regions.
