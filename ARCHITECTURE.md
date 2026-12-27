# Architecture

## Components

```mermaid
flowchart TD
  UI[React client] <-->|HTTPS and WebSocket| API[Express API and WebSocket hub]
  API <-->|queries and transactions| DB[(PostgreSQL)]
  SIM[Simulator timer] --> ENGINE[Match engine]
  ENGINE -->|transaction| DB
  ENGINE -->|committed ball| API
  ENGINE -->|non-blocking job| AI[Commentary worker]
  AI -->|verified commentary| DB
  AI --> API
  API --> MOD[Moderation and grounded Q&A]
```

First deployment: a single long-lived backend instance and one database. The simulator belongs to the backend process; run one writer. Separate the web build from the backend, but prefer serving the built frontend from the backend for a same-origin deployment and a simpler WebSocket URL.

## Delivery lifecycle

1. A timer calls the simulator; no overlapping ticks.
2. The match engine creates the next delivery from current innings state.
3. In a transaction, lock the match state, allocate the next sequence, append the ball, update score and legal count, and settle a completed over.
4. Commit before broadcasting.
5. Broadcast the ball and score snapshot immediately.
6. Queue commentary generation independently; persist the commentary and send a separate event tied to seq. A deterministic description remains available if the provider fails.

A successful no-ball or wide adds runs but not a legal delivery. Store batter runs and extras separately. Display overs as whole overs plus remaining legal balls, not a decimal quantity. Run rate = total runs * 6 / legal balls (zero before the first legal ball).

## Race-free replay (single instance)

On WebSocket connection:
- Validate matchId and since.
- Register the socket in replay mode first; buffer subsequent live events.
- Query persistent balls where seq > since in ascending order.
- Send replay, merge the buffered events by increasing sequence, discard duplicates, then transition to live.
- Keep the client's authoritative cursor at the highest contiguous processed sequence. Reconnect with that cursor; a gap triggers a REST recovery/reconnect.

The socket registration and replay-to-live transition must happen synchronously relative to the in-process event dispatcher. Only one publisher may append a match's deliveries in this deployment.

## AI boundaries

The engine, not an LLM, determines all match facts. Use computed stats and small structured inputs. Match questions are categorized into supported intents (top scorer, score, wickets, overs, run rate, last over, recent events). Answer directly from verified facts or allow a model to phrase those facts without inventing figures. If verification is impossible or the intent is unsupported, refuse. Moderate before chat persistence, using a deterministic safety filter plus provider moderation; fail closed if moderation is unavailable.

## Scale and failure modes

At 100,000 fans, per-process socket memory, connection limits, fan-out bandwidth and event-loop backpressure are likely bottlenecks. Scale gateways horizontally using Redis pub/sub, keep one authoritative simulator writer, and replay from the durable database after subscription gaps. Apply per-connection backpressure and heartbeats; disconnect slow consumers so they can recover using the cursor. Pub/sub is not the durable source of truth.

Database failures must not publish imaginary balls. If AI fails, the scoreboard remains live. On restart, load the last committed match state; never reuse sequence numbers.

Redis, multi-instance coordination and load targets beyond 50 clients are designs, not implemented claims.
