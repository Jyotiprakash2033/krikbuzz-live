import { WebSocket } from "ws";

const CLIENT_COUNT = 50;
const BALL_COUNT = 3;
const MAX_LATENCY = 1000;

const sockets: WebSocket[] = [];

const measurements = new Map<number, Map<number, number>>();

let failure: Error | undefined;

async function getLatestSeq(): Promise<number> {
  const response = await fetch("http://localhost:4000/api/matches");

  if (!response.ok) {
    throw new Error("Match API unavailable");
  }

  const data = await response.json();

  return data.matches.find(
    (match: { id: string }) => match.id === "demo"
  ).lastSeq;
}

function connectClient(id: number, since: number) {
  return new Promise<void>((resolve, reject) => {
    let cursor = since;

    const socket = new WebSocket(
      `ws://localhost:4000/ws?matchId=demo&since=${since}`
    );

    sockets.push(socket);

    const timeout = setTimeout(() => {
      reject(new Error(`Client ${id} connection timed out`));
    }, 15000);

    socket.on("open", () => {
      clearTimeout(timeout);
      resolve();
    });

    socket.on("message", (raw) => {
      try {
        const event = JSON.parse(raw.toString());

        if (event.type !== "ball") return;

        if (event.seq !== cursor + 1) {
          failure = new Error(
            `Client ${id}: expected ${cursor + 1}, received ${event.seq}`
          );
          return;
        }

        cursor = event.seq;

        if (typeof event.publishedAtNs !== "string") return;

        const latency = Number(process.hrtime.bigint() - BigInt(event.publishedAtNs)) / 1000000;

        if (!measurements.has(event.seq)) {
          measurements.set(event.seq, new Map());
        }

        measurements.get(event.seq)!.set(id, latency);

      } catch (error) {
        failure = error as Error;
      }
    });

    socket.on("error", (error) => {
      clearTimeout(timeout);
      failure = error;
      reject(error);
    });
  });
}

async function main() {
  try {
    const since = await getLatestSeq();

    console.log(`Connecting ${CLIENT_COUNT} clients...`);

    await Promise.all(
      Array.from({ length: CLIENT_COUNT }, (_, id) =>
        connectClient(id + 1, since)
      )
    );

    console.log(`${CLIENT_COUNT} clients connected.`);

    const firstTarget = (await getLatestSeq()) + 2;

    const targets = Array.from(
      { length: BALL_COUNT },
      (_, index) => firstTarget + index
    );

    console.log("Waiting for deliveries:", targets);

    const deadline = Date.now() + 45000;

    while (Date.now() < deadline) {
      if (failure) throw failure;

      const complete = targets.every(
        (seq) => measurements.get(seq)?.size === CLIENT_COUNT
      );

      if (complete) break;

      await new Promise((resolve) => setTimeout(resolve, 100));
    }

    const results = targets.map((seq) => {
      const latencies = [
        ...(measurements.get(seq)?.values() ?? []),
      ];

      return {
        sequence: seq,
        received: latencies.length,
        expected: CLIENT_COUNT,
        avgLatencyMs: latencies.length
          ? Number(
              (
                latencies.reduce((a, b) => a + b, 0) /
                latencies.length
              ).toFixed(2)
            )
          : null,
        maxLatencyMs: latencies.length
          ? Math.max(...latencies)
          : null,
        passed:
          latencies.length === CLIENT_COUNT &&
          latencies.every(
            (latency) => latency >= 0 && latency < MAX_LATENCY
          ),
      };
    });

    console.table(results);

    if (failure) throw failure;

    if (!results.every((result) => result.passed)) {
      throw new Error("Load test failed");
    }

    console.log("\nPASS: All 50 clients received every tested ball.");
    console.log("PASS: All recorded latencies were under 1 second.");

  } finally {
    sockets.forEach((socket) => socket.terminate());
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
