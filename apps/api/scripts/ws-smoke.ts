import { WebSocket } from "ws";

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

function collectBalls(
  since: number,
  count: number
): Promise<number[]> {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(
      `ws://localhost:4000/ws?matchId=demo&since=${since}`
    );

    const sequences: number[] = [];

    const timeout = setTimeout(() => {
      socket.terminate();
      reject(new Error("WebSocket test timed out"));
    }, 30000);

    socket.on("message", (raw) => {
      const event = JSON.parse(raw.toString());

      if (event.type !== "ball") return;

      const expected = since + sequences.length + 1;

      if (event.seq !== expected) {
        clearTimeout(timeout);
        socket.close();
        reject(
          new Error(`Expected seq ${expected}, received ${event.seq}`)
        );
        return;
      }

      sequences.push(event.seq);
      console.log(`Received ball: ${event.seq}`);

      if (sequences.length === count) {
        clearTimeout(timeout);
        resolve(sequences);
        socket.close();
      }
    });

    socket.on("error", (error) => {
      clearTimeout(timeout);
      reject(error);
    });
  });
}

async function main() {
  const start = await getLatestSeq();

  console.log("\nTesting live delivery...");

  const live = await collectBalls(start, 3);
  const lastSeq = live[live.length - 1];

  console.log("PASS: Live delivery");

  console.log("\nDisconnected for 8 seconds...");

  await new Promise((resolve) => setTimeout(resolve, 8000));

  const latest = await getLatestSeq();
  const missed = latest - lastSeq;

  if (missed <= 0) {
    throw new Error("Simulator did not produce missed balls");
  }

  console.log(`Missed ${missed} deliveries. Reconnecting...`);

  await collectBalls(lastSeq, missed + 1);

  console.log("\nPASS: Ordered replay and return to live stream");
  console.log("All WebSocket smoke tests passed.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});