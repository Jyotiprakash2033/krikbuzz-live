import { useState } from "react";
import type { FormEvent } from "react";

type Props = {
  token?: string;
  onSignIn: () => void;
};

const suggestions = [
  "Who is the top scorer?",
  "What is the current score?",
  "What is the run rate?",
  "How many runs in the last over?",
  "What is the target?",
];

export default function AskPanel({ token, onSignIn }: Props) {
  const [question, setQuestion] = useState("");
  const [asked, setAsked] = useState("");
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function ask(value: string) {
    if (!value.trim() || busy) return;

    setBusy(true);
    setError("");
    setAnswer("");
    setAsked(value);

    try {
      const response = await fetch("/api/matches/demo/ask", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ question: value }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Request failed");
      }

      setAnswer(data.answer);
      setQuestion("");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Request failed");
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void ask(question);
  }

  if (!token) {
    return (
      <section className="panel empty">
        <h2>Ask the match</h2>
        <p>Sign in to ask questions about verified match statistics.</p>
        <button className="primary" onClick={onSignIn}>Sign in</button>
      </section>
    );
  }

  return (
    <section className="panel">
      <h2>Ask the match</h2>
      <p className="muted prediction-note">
        Answers are calculated from the stored match data.
      </p>

      <div className="question-suggestions">
        {suggestions.map((item) => (
          <button
            className="secondary"
            key={item}
            disabled={busy}
            onClick={() => void ask(item)}
          >
            {item}
          </button>
        ))}
      </div>

      {asked && (
        <div className="answer-panel" aria-live="polite">
          <p className="muted small">{asked}</p>
          <p>{busy ? "Checking match data..." : answer}</p>
        </div>
      )}

      {error && <p role="alert" className="error">{error}</p>}

      <form className="chat-compose" onSubmit={submit}>
        <input
          aria-label="Match question"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Ask a question about the match"
          maxLength={300}
        />
        <button className="primary" disabled={busy || !question.trim()}>
          Ask
        </button>
      </form>
    </section>
  );
}
