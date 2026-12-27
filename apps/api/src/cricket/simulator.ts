import { simulateBall } from "./engine.js";
import { DEMO_MATCH_ID } from "./demo.js";

export type BallEvent = {
  type: "ball";
  publishedAt?: number;
  publishedAtNs?: string;
} & Awaited<ReturnType<typeof simulateBall>>;

type BallListener = (event: BallEvent) => void;

const listeners = new Set<BallListener>();

let queue: Promise<void> = Promise.resolve();

export function subscribeToBalls(listener: BallListener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function simulateAndPublish(matchId = DEMO_MATCH_ID) {
  const operation = queue.then(async () => {
    const ball = await simulateBall(matchId);

    const event: BallEvent = {
        type: "ball",
        ...ball,
        publishedAt: Date.now(),
      publishedAtNs: process.hrtime.bigint().toString(),
    };

    for (const listener of listeners) {
      try {
        listener(event);
      } catch (error) {
        console.error("Ball listener failed:", error);
      }
    }

    return event;
  });

  queue = operation.then(
    () => undefined,
    () => undefined
  );

  return operation;
}

export function startSimulator() {
  let running = false;

  async function tick() {
    if (running) return;

    running = true;

    try {
      await simulateAndPublish();
    } catch (error) {
      console.error("Simulation failed:", error);
    } finally {
      running = false;
    }
  }

  void tick();

  const timer = setInterval(() => {
    void tick();
  }, 2500);

  return () => clearInterval(timer);
}
