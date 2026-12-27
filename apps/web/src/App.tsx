import AskPanel from "./AskPanel";
import ChatPanel from "./ChatPanel";
import { PredictionPanel, LeaderboardPanel } from "./FanPanels";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";

type Score = {
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  battingTeam: string;
  bowlingTeam: string;
  target: number | null;
};

type Ball = {
  type?: string;
  seq: number;
  innings: number;
  over: number;
  legalBallIndex: number;
  batter: string;
  bowler: string;
  batterRuns: number;
  extras: number;
  extraType: string;
  isLegal: boolean;
  wicket: boolean;
  commentary: string | null;
  scoreAfter: Score;
};

type Match = {
  id: string;
  teamA: string;
  teamB: string;
  lastSeq: number;
  activeInnings: number;
  score: Score | null;
};

type Session = {
  token: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
};

function getSession(): Session | null {
  try {
    return JSON.parse(localStorage.getItem("krikbuzz-session") || "null");
  } catch {
    return null;
  }
}

function ballLabel(ball: Ball): string {
  if (ball.wicket) return "W";
  if (ball.extraType === "WIDE") return "Wd";
  if (ball.extraType === "NO_BALL") return "Nb";
  return String(ball.batterRuns);
}

function ballDescription(ball: Ball): string {
  if (ball.wicket) return `${ball.batter} is out.`;
  if (ball.extraType === "WIDE") return "Wide ball. One extra run.";
  if (ball.extraType === "NO_BALL") return "No-ball. One extra run.";
  if (ball.batterRuns === 6) return `${ball.batter} hits a six.`;
  if (ball.batterRuns === 4) return `${ball.batter} scores a boundary.`;
  if (ball.batterRuns === 0) return "Dot ball.";
  return `${ball.batter} scores ${ball.batterRuns} run(s).`;
}

function App() {
  const [match, setMatch] = useState<Match | null>(null);
  const [balls, setBalls] = useState<Ball[]>([]);
  const [connection, setConnection] = useState("Connecting");
  const [session, setSession] = useState<Session | null>(getSession);
  const [showAuth, setShowAuth] = useState(false);
  const [signup, setSignup] = useState(false);
  const [authError, setAuthError] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState("Live");

  useEffect(() => {
    let stopped = false;
    let socket: WebSocket | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let cursor = 0;
    let initialized = false;
    let attempts = 0;

    function retry() {
      if (stopped) return;
      setConnection("Reconnecting");
      timer = setTimeout(
        connect,
        Math.min(1000 * 2 ** attempts++, 10000)
      );
    }

    async function connect() {
      try {
        if (!initialized) {
          const response = await fetch("/api/matches");
          if (!response.ok) throw new Error("Match unavailable");

          const data: { matches: Match[] } = await response.json();
          const demo = data.matches.find((item) => item.id === "demo");

          if (!demo) throw new Error("Demo match unavailable");

          const history = await fetch(
            `/api/matches/demo/balls?since=${Math.max(0, demo.lastSeq - 30)}`
          );

          if (!history.ok) throw new Error("History unavailable");

          const result: { balls: Ball[] } = await history.json();

          if (stopped) return;

          const latest = result.balls[result.balls.length - 1];

          cursor = Math.max(demo.lastSeq, latest?.seq ?? 0);

          setMatch(
            latest && latest.seq > demo.lastSeq
              ? {
                  ...demo,
                  lastSeq: latest.seq,
                  activeInnings: latest.innings,
                  score: latest.scoreAfter,
                }
              : demo
          );

          setBalls(result.balls.slice(-80).reverse());
          initialized = true;
        }

        if (stopped) return;

        const protocol = location.protocol === "https:" ? "wss:" : "ws:";

        socket = new WebSocket(
          `${protocol}//${location.host}/ws?matchId=demo&since=${cursor}`
        );

        socket.onopen = () => {
          attempts = 0;
          setConnection("Connected");
          window.dispatchEvent(new Event("krikbuzz:connected"));
        };

        socket.onmessage = ({ data }) => {
          if (stopped) return;

          try {
            const ball: Ball = JSON.parse(data);

            if (ball.type === "commentary" && typeof ball.commentary === "string") {
              setBalls((previous) => previous.map((item) =>
                item.seq === ball.seq ? { ...item, commentary: ball.commentary } : item
              ));
              return;
            }

            if (ball.type !== "ball") {
              window.dispatchEvent(new CustomEvent("krikbuzz:match-event", {
                detail: ball,
              }));
              return;
            }

            if (ball.seq <= cursor) return;

            if (ball.seq !== cursor + 1) {
              socket?.close();
              return;
            }

            cursor = ball.seq;

            setBalls((previous) => [ball, ...previous].slice(0, 80));

            setMatch((previous) =>
              previous
                ? {
                    ...previous,
                    lastSeq: ball.seq,
                    activeInnings: ball.innings,
                    score: ball.scoreAfter,
                  }
                : previous
            );
          } catch {
            socket?.close();
          }
        };

        socket.onerror = () => socket?.close();
        socket.onclose = retry;

      } catch {
        retry();
      }
    }

    void connect();

    return () => {
      stopped = true;
      clearTimeout(timer);
      socket?.close();
    };
  }, []);

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setBusy(true);
    setAuthError("");

    const form = new FormData(event.currentTarget);

    const body = {
      email: form.get("email"),
      password: form.get("password"),
      ...(signup ? { name: form.get("name") } : {}),
    };

    try {
      const response = await fetch(
        `/api/auth/${signup ? "signup" : "login"}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      );

      const data = await response.json();

      if (!response.ok) throw new Error(data.error || "Authentication failed");

      localStorage.setItem("krikbuzz-session", JSON.stringify(data));

      setSession(data);
      setShowAuth(false);

    } catch (error) {
      setAuthError(
        error instanceof Error ? error.message : "Request failed"
      );
    } finally {
      setBusy(false);
    }
  }

  function logout() {
    localStorage.removeItem("krikbuzz-session");
    setSession(null);
  }

  const score = match?.score;
  const recent = balls.filter((ball) => ball.innings === match?.activeInnings).slice(0, 6).reverse();
  const tabs = ["Live", "Predictions", "Leaderboard", "Chat", "Ask AI"];

  return (
    <>
      <header className="header">
        <div className="header-inner">
          <div className="brand">
            <span className="brand-mark">K</span>
            <span>Krikbuzz<span className="green"> Live</span></span>
          </div>

          {session ? (
            <div className="account">
              <span>{session.user.name}</span>
              <button className="secondary" onClick={logout}>Sign out</button>
            </div>
          ) : (
            <button className="primary" onClick={() => setShowAuth(true)}>
              Sign in
            </button>
          )}
        </div>
      </header>

      <main className="container">
        <div className="match-heading">
          <div>
            <p className="eyebrow">MATCH CENTRE</p>
            <h1>India vs Australia</h1>
            <p className="muted">Simulated T20 · Demo match</p>
          </div>

          <span className={`connection ${connection === "Connected" ? "online" : ""}`} role="status">
            <span className="status-dot" />
            {connection}
          </span>
        </div>

        {!score ? (
          <section className="panel loading" role="status">
            Loading live match...
          </section>
        ) : (
          <section className="scorecard" aria-live="polite">
            <div className="score-header">
              <span className="live-badge">● LIVE</span>
              <span className="muted">Innings {((match!.activeInnings - 1) % 2) + 1}</span>
            </div>

            <div className="score-main">
              <div>
                <div className="team">
                  <span className="team-avatar">
                    {score.battingTeam.slice(0, 3).toUpperCase()}
                  </span>
                  {score.battingTeam}
                </div>
                <div className="score-number">
                  {score.runs}<span>/{score.wickets}</span>
                </div>
                <div className="muted">{score.overs} overs of 20</div>
              </div>

              <div className="score-stats">
                <span className="muted">RUN RATE</span>
                <strong>{score.runRate.toFixed(2)}</strong>
                {score.target && (
                  <span className="target">Target {score.target}</span>
                )}
              </div>
            </div>

            <div className="progress">
              <div style={{ width: `${Math.min(score.legalBalls / 120 * 100, 100)}%` }} />
            </div>

            <div className="score-footer">
              <div>
                <p className="muted small">RECENT DELIVERIES</p>
                <div className="recent-balls">
                  {recent.length === 0 && <span className="muted">Awaiting delivery</span>}
                  {recent.map((ball) => (
                    <span
                      key={ball.seq}
                      className={`ball ${ball.wicket ? "wicket" : ball.batterRuns >= 4 ? "boundary" : ""}`}
                    >
                      {ballLabel(ball)}
                    </span>
                  ))}
                </div>
              </div>
              <span className="muted small">SEQ #{match?.lastSeq}</span>
            </div>
          </section>
        )}

        <nav className="tabs" aria-label="Match sections">
          {tabs.map((item) => (
            <button
              key={item}
              className={item === tab ? "active" : ""}
              onClick={() => setTab(item)}
              aria-pressed={item === tab}
            >
              {item}
            </button>
          ))}
        </nav>

        {tab === "Live" ? (
          <div className="content-grid">
            <section className="panel feed">
              <div className="panel-heading">
                <h2>Ball by ball</h2>
                <span className="muted small">Latest first</span>
              </div>

              {balls.length === 0 && (
                <div className="empty">Waiting for the first delivery.</div>
              )}

              {balls.map((ball) => (
                <article className="delivery" key={ball.seq}>
                  <div className="delivery-time">
                    <strong>{ball.scoreAfter.overs}</strong>
                    <span>#{ball.seq}</span>
                  </div>

                  <span className={`ball ${ball.wicket ? "wicket" : ball.batterRuns >= 4 ? "boundary" : ""}`}>
                    {ballLabel(ball)}
                  </span>

                  <div className="delivery-text">
                    <strong>{ball.bowler} to {ball.batter}</strong>
                    <p>{ball.commentary || ballDescription(ball)}</p>
                  </div>
                </article>
              ))}
            </section>

            <aside className="sidebar">
              <section className="panel">
                <h2>Match overview</h2>
                <div className="stat-row">
                  <span>Format</span><strong>T20</strong>
                </div>
                <div className="stat-row">
                  <span>Batting</span><strong>{score?.battingTeam || "--"}</strong>
                </div>
                <div className="stat-row">
                  <span>Bowling</span><strong>{score?.bowlingTeam || "--"}</strong>
                </div>
                <div className="stat-row">
                  <span>Legal deliveries</span><strong>{score?.legalBalls ?? 0}</strong>
                </div>
              </section>

              <section className="panel">
                <h2>Live connection</h2>
                <div className="stat-row">
                  <span>WebSocket</span><strong className="green">{connection}</strong>
                </div>
                <div className="stat-row">
                  <span>Last sequence</span><strong>{match?.lastSeq ?? 0}</strong>
                </div>
                <p className="muted small">
                  Missed deliveries are automatically recovered after reconnecting.
                </p>
              </section>
            </aside>
          </div>
        ) : tab === "Predictions" ? (
          <PredictionPanel
            token={session?.token}
            innings={match?.activeInnings ?? 1}
            legalBalls={score?.legalBalls ?? 0}
            lastBallOver={balls[0]?.innings === match?.activeInnings ? balls[0]?.over : undefined}
            seq={match?.lastSeq ?? 0}
            onSignIn={() => setShowAuth(true)}
          />
        ) : tab === "Leaderboard" ? (
          <LeaderboardPanel seq={match?.lastSeq ?? 0} />
        ) : tab === "Chat" ? (
          <ChatPanel token={session?.token} onSignIn={() => setShowAuth(true)} />
        ) : tab === "Ask AI" ? (
          <AskPanel token={session?.token} onSignIn={() => setShowAuth(true)} />
        ) : (
          <section className="panel empty">
            <h2>{tab}</h2>
            <p>This feature will be connected in the next development milestone.</p>
          </section>
        )}
      </main>

      {showAuth && (
        <div className="modal-backdrop">
          <section className="modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
            <div className="panel-heading">
              <h2 id="auth-title">{signup ? "Create account" : "Sign in"}</h2>
              <button className="secondary" onClick={() => setShowAuth(false)} aria-label="Close">×</button>
            </div>

            <form onSubmit={handleAuth}>
              {signup && (
                <label>Name<input name="name" required autoComplete="name" /></label>
              )}

              <label>Email<input name="email" type="email" required autoComplete="email" /></label>
              <label>Password<input name="password" type="password" required minLength={signup ? 8 : 1} autoComplete={signup ? "new-password" : "current-password"} /></label>

              {authError && <p className="error" role="alert">{authError}</p>}

              <button className="primary full" disabled={busy}>
                {busy ? "Please wait..." : signup ? "Create account" : "Sign in"}
              </button>
            </form>

            <button className="text-button" onClick={() => { setSignup(!signup); setAuthError(""); }}>
              {signup ? "Already registered? Sign in" : "New fan? Create an account"}
            </button>
          </section>
        </div>
      )}
    </>
  );
}

export default App;




