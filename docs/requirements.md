# Requirements

## Scope

An always-live simulated T20 match at `demo`. Visitors can watch the live score and replay history. Registered fans can chat, ask questions and participate in a free, points-only prediction leaderboard. Admin-only simulation controls stay behind server-side authentication and authorization.

## Acceptance criteria

| ID | Acceptance test |
| --- | --- |
| M1 | Signup/login issue a bearer token and public user record; passwords are hashed; signup cannot choose admin; simulate rejects regular fans. |
| M2 | Each delivery has a persistent, increasing match sequence. Score, wickets, legal deliveries, extras and run rate are consistent with the event log. |
| M3 | Fifty connected clients receive each new ball in under one second in the evaluation load test; a reconnect with since=N receives every event after N in ascending order. |
| M4 | One prediction per fan, match, innings and over; reject when the target over starts; award 10/3/0 points for correct/adjacent/other buckets once. No stakes, currency or prizes. |
| M5 | Authenticated fan chat is broadcast only after moderation and persistence; at most five attempts in a rolling ten seconds per fan; abusive messages return 422. |
| M6 | Ball commentary uses only verified delivery fields and does not block publication. Ask answers supported questions using computed data; unsupported questions are explicitly refused. |
| M7 | Accessible mobile layout with loading, connection status, empty/error states and keyboard navigation. |

The simulator writes a ball at most every three seconds under normal operation and restarts innings and match cycles without resetting the sequence. Simulated teams and data are clearly labeled.

## Deferred features

Redis multi-instance scaling, offline scorecard, innings summaries, notifications and voice input are optional. Add only after required features pass tests.
