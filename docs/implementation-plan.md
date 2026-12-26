# Build and test plan

Deadline: 27 December, 16:00 IST. Target submission by 14:00.

## Today, 26 December

1. Establish the workspace, design and repository.
2. Initialize frontend/backend, database schema, auth, health endpoint.
3. Implement the match engine and persistent simulator; test legal and illegal delivery handling.
4. Implement WebSocket replay and fan-out; test reconnect and 50 clients early.
5. Build the mobile match centre against the real API.
6. Add free points-only predictions, chat and AI features.

## Tomorrow, 27 December

1. Finish integration and fix bugs.
2. Deploy a long-lived backend with PostgreSQL and the frontend; verify the external URL with multiple clients.
3. Run contract, unit and load tests; save actual results.
4. Add a feasible bonus feature only if all mandatory checks pass.
5. Prepare README and walkthrough with deployment link and architecture trade-offs.

## Tests

- Auth: duplicate signup, invalid passwords, unauthorized and forbidden admin access.
- Engine: wide/no-ball legal count, wickets, run rate, boundaries, innings rollover, monotonic sequences.
- Predictions: uniqueness under concurrency, started-over rejection, bucket boundaries and exactly-once scoring.
- Realtime: 50 clients, complete ordered sequence, publish-to-receive latency, reconnect across a missed interval, replay/live overlap.
- Chat: fifth versus sixth attempt, expiry after rolling time window, blocked text, no broadcast on rejection.
- AI: verified supported facts, refusal of unknown or unavailable data, prompt injection, provider timeouts and commentary fallback.
- UX: responsive view, accessible control labels, reconnect/offline notice, form validation and status.

## Release checklist

- [ ] Public URL reachable and simulator running
- [ ] No secret values or personal files committed
- [ ] API contract verified
- [ ] Reconnect and 50-client tests passed
- [ ] Auth, leaderboard, chat and AI tested
- [ ] Deployment and run instructions verified
- [ ] Known limitations documented honestly

## Walkthrough

Explain the replay barrier, transaction boundaries, uniqueness constraints, verified AI inputs and the first bottlenecks at high fan-out. Be explicit about what is measured and what is only proposed.
