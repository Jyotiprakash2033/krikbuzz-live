# Data model and API contract

## Proposed entities

| Entity | Important fields and constraints |
| --- | --- |
| User | id, email (unique, canonicalized), name, passwordHash, role (FAN/ADMIN), createdAt |
| Match | id (demo), teams, activeInnings, lastSeq, updatedAt |
| Innings | matchId, number (monotonically increasing across cycles), battingTeam, totalRuns, wickets, legalBalls, status; unique(matchId, number) |
| Ball | matchId, seq, innings, over, legalBallIndex, batter, bowler, batterRuns, extras, extraType, wicket, isLegal, commentary, createdAt, scoreAfter; unique(matchId, seq) |
| Prediction | userId, matchId, innings, over, bucket, points, settledAt; unique(userId, matchId, innings, over) |
| ChatMessage | id, userId, matchId, text, createdAt |

Indexes: balls(matchId, seq), balls(matchId, innings, over), predictions(matchId, innings, over), chat(matchId, createdAt).

Over numbers in the API are one-based. Over 1 starts with the first delivery attempt, including an illegal delivery. An innings identifier never repeats for a given match, even when the simulator loops. Over scoring includes all extras and batter runs. An over ends at six legal balls; a terminal partial over is settled on innings closure using its actual runs. All points are virtual leaderboard points.

## Routes

| Method & path | Access | Response |
| --- | --- | --- |
| GET /api/health | Public | {status: "ok"} |
| POST /api/auth/signup | Public | {token, user} |
| POST /api/auth/login | Public | {token, user} |
| GET /api/matches | Public | Match summaries |
| GET /api/matches/:id/balls?since=N | Public | {balls: [...]} |
| POST /api/matches/:id/predictions | Fan | Created prediction |
| GET /api/matches/:id/leaderboard | Public | Leaderboard rows |
| POST /api/matches/:id/chat | Fan | Persisted chat message |
| POST /api/matches/:id/ask | Fan | {answer: "..."} |
| POST /api/matches/:id/simulate | Admin | Committed delivery |
| WS /ws?matchId=demo&since=N | Public read | Ball events, followed by live updates |

Signup accepts email, password, name. Login accepts email and password. Prediction accepts innings, over, bucket (0-5, 6-10, 11+). Chat accepts text; ask accepts question. Token auth is bearer-based for protected HTTP routes.

Proposed error codes: 400 invalid input, 401 missing/invalid authentication, 403 wrong role, 404 match not found, 409 duplicate/locked prediction, 422 moderated chat, 429 chat rate limit, 503 unavailable moderation.

## WebSocket event vocabulary

```json
{"type":"ball","seq":42,"matchId":"demo","innings":1,"over":7,"isLegal":true,"batterRuns":4,"extras":0,"wicket":false,"scoreAfter":{"runs":53,"wickets":2,"legalBalls":39}}
```

Additional event types: commentary (references seq), chat, leaderboard and innings-end. Only ball events advance the delivery cursor. REST ball representation and WebSocket ball payload should share a schema.

## Concurrency

Serialize target-over validation and prediction insertion against the same match lock used to commit deliveries. Enforce the uniqueness constraint regardless of request timing. Settle predictions atomically with the completion of their over and only when unsettled. Never trust client clocks or client-provided scores.
