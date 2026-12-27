import { useEffect, useState } from "react";

type Prediction = {
  id: string;
  innings: number;
  over: number;
  bucket: string;
  points: number;
  settledAt: string | null;
};

type Leader = {
  rank: number;
  userId: string;
  name: string;
  points: number;
  predictions: number;
};

type PredictionProps = {
  token?: string;
  innings: number;
  legalBalls: number;
  lastBallOver?: number;
  seq: number;
  onSignIn: () => void;
};

export function PredictionPanel({
  token, innings, legalBalls, lastBallOver, seq, onSignIn,
}: PredictionProps) {
  const [history, setHistory] = useState<Prediction[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const currentOver = Math.floor(legalBalls / 6) + 1;
  const over = currentOver + Number(lastBallOver === currentOver);

  const existing = history.find(
    (item) => item.innings === innings && item.over === over
  );

  useEffect(() => {
    if (!token) return;

    let active = true;

    fetch("/api/matches/demo/predictions", {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((response) => {
        if (!response.ok) throw new Error("Unable to load predictions");
        return response.json();
      })
      .then((data) => {
        if (active) setHistory(data.predictions);
      })
      .catch(() => {
        if (active) setMessage("Unable to load predictions");
      });

    return () => { active = false; };
  }, [token, seq]);

  async function submit(bucket: string) {
    setBusy(true);
    setMessage("");

    try {
      const response = await fetch("/api/matches/demo/predictions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ innings, over, bucket }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Prediction failed");
      }

      setHistory((previous) => [data, ...previous]);
      setMessage("Prediction submitted.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }

  if (!token) {
    return (
      <section className="panel empty">
        <h2>Predict the next over</h2>
        <p>Sign in to participate in the free points challenge.</p>
        <button className="primary" onClick={onSignIn}>Sign in</button>
      </section>
    );
  }

  return (
    <div className="content-grid">
      <section className="panel">
        <h2>Predict the next over</h2>

        <p className="muted prediction-note">
          Virtual points only. Correct: 10 points. Adjacent bucket: 3 points.
        </p>

        {over <= 20 ? (
          <>
            <h3>Over {over}</h3>
            <div className="bucket-grid">
              {["0-5", "6-10", "11+"].map((bucket) => (
                <button
                  key={bucket}
                  className={`bucket ${existing?.bucket === bucket ? "selected" : ""}`}
                  disabled={busy || !!existing}
                  onClick={() => submit(bucket)}
                >
                  <strong>{bucket}</strong>
                  <span>runs</span>
                </button>
              ))}
            </div>
            {existing && <p className="green prediction-note">Prediction submitted and locked.</p>}
          </>
        ) : (
          <p className="muted">Waiting for the next innings.</p>
        )}

        {message && <p className="prediction-note" role="status">{message}</p>}
      </section>

      <section className="panel">
        <h2>Your predictions</h2>
        {history.length === 0 && <p className="empty">No predictions yet.</p>}
        {history.map((item) => (
          <div className="stat-row" key={item.id}>
            <div>
              <strong>Innings {item.innings} · Over {item.over}</strong>
              <p className="muted">{item.bucket} runs</p>
            </div>
            <strong className="green">
              {item.settledAt ? `${item.points} pts` : "Pending"}
            </strong>
          </div>
        ))}
      </section>
    </div>
  );
}

export function LeaderboardPanel({ seq }: { seq: number }) {
  const [rows, setRows] = useState<Leader[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    fetch("/api/matches/demo/leaderboard")
      .then((response) => {
        if (!response.ok) throw new Error("Leaderboard unavailable");
        return response.json();
      })
      .then((data) => {
        if (!active) return;
        setRows(data.leaderboard);
        setError("");
        setLoading(false);
      })
      .catch(() => {
        if (active) {
          setError("Unable to load leaderboard");
          setLoading(false);
        }
      });

    return () => { active = false; };
  }, [seq]);

  return (
    <section className="panel">
      <h2>Fan leaderboard</h2>
      <p className="prediction-note muted">Updated automatically with the live match.</p>

      {loading && <p className="empty">Loading leaderboard...</p>}
      {error && <p className="error">{error}</p>}

      {!loading && !error && rows.length === 0 && (
        <p className="empty">No settled predictions yet.</p>
      )}

      {rows.map((row) => (
        <div className="rank-row" key={row.userId}>
          <span className="rank">#{row.rank}</span>
          <div>
            <strong>{row.name}</strong>
            <p className="muted small">{row.predictions} predictions</p>
          </div>
          <strong className="green">{row.points} pts</strong>
        </div>
      ))}
    </section>
  );
}
