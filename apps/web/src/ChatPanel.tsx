import { useEffect, useState } from "react";
import type { FormEvent } from "react";

type Message = {
  id: string;
  text: string;
  createdAt: string;
  user: { id: string; name: string };
};

type Props = {
  token?: string;
  onSignIn: () => void;
};

export default function ChatPanel({ token, onSignIn }: Props) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function merge(incoming: Message[]) {
    setMessages((previous) => {
      const unique = new Map(
        [...previous, ...incoming].map((message) => [message.id, message])
      );

      return [...unique.values()]
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .slice(-50);
    });
  }

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const response = await fetch("/api/matches/demo/chat");
        if (!response.ok) throw new Error("Chat unavailable");
        const data = await response.json();
        if (active) merge(data.messages);
      } catch {
        if (active) setError("Unable to load chat");
      }
    }

    function onEvent(event: Event) {
      const data = (event as CustomEvent).detail;

      if (data.type === "chat" && data.message) {
        merge([data.message]);
      }
    }

    window.addEventListener("krikbuzz:match-event", onEvent);
    window.addEventListener("krikbuzz:connected", load);

    void load();

    const refresh = setInterval(load, 10000);

    return () => {
      active = false;
      clearInterval(refresh);
      window.removeEventListener("krikbuzz:match-event", onEvent);
      window.removeEventListener("krikbuzz:connected", load);
    };
  }, []);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!text.trim() || busy) return;

    setError("");
    setBusy(true);

    try {
      const response = await fetch("/api/matches/demo/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ text }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Message failed");
      }

      merge([data]);
      setText("");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Message failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <div className="panel-heading">
        <h2>Fan chat</h2>
        <span className="green small">Moderated</span>
      </div>

      <div className="chat-messages" role="log">
        {messages.length === 0 && (
          <p className="empty">No messages yet. Start the conversation about the match.</p>
        )}

        {messages.map((message) => (
          <article className="chat-message" key={message.id}>
            <div className="chat-avatar">{message.user.name.charAt(0).toUpperCase()}</div>
            <div className="chat-body">
              <strong>{message.user.name}</strong>
              <p>{message.text}</p>
            </div>
            <span className="muted small">
              {new Date(message.createdAt).toLocaleTimeString([], {
                hour: "2-digit", minute: "2-digit",
              })}
            </span>
          </article>
        ))}
      </div>

      {error && <p className="error prediction-note" role="alert">{error}</p>}

      {token ? (
        <form className="chat-compose" onSubmit={send}>
          <input
            aria-label="Chat message"
            placeholder="Talk about the match..."
            maxLength={300}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <button className="primary" disabled={busy || !text.trim()}>
            {busy ? "Checking..." : "Send"}
          </button>
        </form>
      ) : (
        <button className="primary" onClick={onSignIn}>Sign in to chat</button>
      )}
    </section>
  );
}
