export type MatchEvent = {
  type: "chat" | "commentary" | "leaderboard";
  matchId: string;
  [key: string]: unknown;
};

type Listener = (event: MatchEvent) => void;

const listeners = new Set<Listener>();

export function subscribeToMatchEvents(listener: Listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function publishMatchEvent(event: MatchEvent) {
  for (const listener of listeners) {
    try {
      listener(event);
    } catch (error) {
      console.error("Match event listener failed:", error);
    }
  }
}
