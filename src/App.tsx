import { FormEvent, useEffect, useRef, useState } from "react";

interface Candidate {
  constituency: string;
  name: string;
  party: string;
  education: string;
  criminal_cases: string;
  assets_inr: string;
  past_work: string;
  promises: string;
  source_url: string;
}

interface LogEntry {
  text: string;
  fromUser?: boolean;
}

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

const DISPLAY_FIELDS: Array<{ key: keyof Candidate; label: string }> = [
  { key: "party", label: "Party" },
  { key: "education", label: "Education" },
  { key: "criminal_cases", label: "Criminal cases" },
  { key: "assets_inr", label: "Assets (₹)" },
  { key: "past_work", label: "Past work" },
  { key: "promises", label: "Promises" },
  { key: "source_url", label: "Source" },
];

export default function App() {
  const [constituencies, setConstituencies] = useState<string[]>([]);
  const [selected, setSelected] = useState<string>("");
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [question, setQuestion] = useState<string>("");
  const [sending, setSending] = useState<boolean>(false);

  const historyRef = useRef<ChatMessage[]>([]);
  const versionRef = useRef<number>(0);

  useEffect(() => {
    let active = true;
    fetch("/api/constituencies")
      .then((res) => res.json())
      .then((names: unknown) => {
        if (active && Array.isArray(names)) {
          setConstituencies(names.filter((n): n is string => typeof n === "string"));
        }
      })
      .catch(() => {
        if (active) {
          setLog([{ text: "Could not load constituencies." }]);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  async function selectConstituency(name: string) {
    const version = ++versionRef.current;
    setSelected(name);
    historyRef.current = [];
    setLog([]);
    setCandidates([]);

    if (!name) return;

    try {
      const res = await fetch(`/api/candidates?constituency=${encodeURIComponent(name)}`);
      const rows = (await res.json()) as Candidate[];
      if (version !== versionRef.current) return;
      if (!Array.isArray(rows) || rows.length === 0) {
        setLog([{ text: `No candidate data for ${name} yet.` }]);
        return;
      }
      setCandidates(rows);
    } catch {
      if (version === versionRef.current) {
        setLog([{ text: "Could not load candidate data." }]);
      }
    }
  }

  function handleLocate() {
    if (!navigator.geolocation) {
      setLog((prev) => [...prev, { text: "Location not available. Choose from the list." }]);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch(
            `/api/locate?lat=${encodeURIComponent(pos.coords.latitude)}&lon=${encodeURIComponent(pos.coords.longitude)}`
          );
          const data = (await res.json()) as { constituency?: string | null };
          if (!data.constituency) {
            setLog((prev) => [
              ...prev,
              { text: "Your location is outside the loaded map. Choose from the list." },
            ]);
            return;
          }
          await selectConstituency(data.constituency);
        } catch {
          setLog((prev) => [...prev, { text: "Location not available. Choose from the list." }]);
        }
      },
      () => {
        setLog((prev) => [...prev, { text: "Location not available. Choose from the list." }]);
      }
    );
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const text = question.trim();
    if (!text) return;
    if (!selected) {
      setLog((prev) => [...prev, { text: "Choose your constituency first." }]);
      return;
    }

    const version = versionRef.current;
    setQuestion("");
    setLog((prev) => [...prev, { text, fromUser: true }]);
    historyRef.current = [...historyRef.current, { role: "user", content: text }];
    setSending(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          constituency: selected,
          messages: historyRef.current,
        }),
      });
      const data = (await res.json()) as { reply?: string };
      if (version !== versionRef.current) {
        setSending(false);
        return;
      }
      const reply = data.reply || "No reply received.";
      setLog((prev) => [...prev, { text: reply }]);
      if (res.ok) {
        historyRef.current = [...historyRef.current, { role: "assistant", content: reply }];
      } else {
        historyRef.current = historyRef.current.slice(0, -1);
      }
    } catch {
      if (version === versionRef.current) {
        historyRef.current = historyRef.current.slice(0, -1);
        setLog((prev) => [...prev, { text: "Could not reach the server." }]);
      }
    }

    setSending(false);
  }

  return (
    <main className="mx-auto max-w-[720px] px-5 py-6 text-[16px] leading-[1.5]">
      <h1 className="m-0 mb-1 text-[2rem] font-bold tracking-tight text-[#173b6c]">
        Know Your Candidates
      </h1>
      <p className="mb-4 text-[#1d2939]">
        Your location is used only to find your constituency. Check it against your voter ID.
      </p>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleLocate}
          className="cursor-pointer whitespace-nowrap rounded-lg border border-[#1f5fbf] bg-[#1f5fbf] px-[14px] py-[10px] text-white transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f5fbf]"
        >
          Use my location
        </button>
        <span className="text-[#1d2939]">or</span>
        <select
          aria-label="Choose constituency"
          value={selected}
          onChange={(e) => selectConstituency(e.target.value)}
          className="rounded-lg border border-[#c5d0df] bg-white px-[14px] py-[10px] text-[#1d2939] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f5fbf]"
        >
          <option value="">Choose constituency</option>
          {constituencies.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </div>

      <section aria-label="Candidates">
        {candidates.map((candidate) => (
          <article
            key={`${candidate.constituency}-${candidate.name}`}
            className="my-3 rounded-[10px] border border-[#dde4ee] bg-white px-4 py-3 [overflow-wrap:anywhere]"
          >
            <h2 className="m-0 text-[1.1rem] font-semibold text-[#1d2939]">{candidate.name}</h2>
            <dl className="mt-2 grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1">
              {DISPLAY_FIELDS.map(({ key, label }) => {
                const value = candidate[key] || "Not available";
                const isExternalUrl = key === "source_url" && /^https?:\/\//.test(value);
                return (
                  <div key={key} className="contents">
                    <dt className="text-[#5b6b82]">{label}</dt>
                    <dd className={`m-0 ${key === "assets_inr" ? "tabular-nums" : ""}`}>
                      {isExternalUrl ? (
                        <a
                          href={value}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#1f5fbf] underline break-all"
                        >
                          {value}
                        </a>
                      ) : (
                        value
                      )}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </article>
        ))}
      </section>

      <section aria-label="Chat log" className="my-4 space-y-3">
        {log.map((entry, idx) => (
          <p
            key={idx}
            className={`whitespace-pre-wrap rounded-[10px] border border-[#dde4ee] px-[14px] py-[10px] ${
              entry.fromUser ? "bg-[#e5efff]" : "bg-white"
            }`}
          >
            {entry.text}
          </p>
        ))}
      </section>

      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={1000}
          aria-label="Your question"
          placeholder="What matters to you? e.g. water, schools, no criminal cases"
          className="min-w-0 flex-1 rounded-lg border border-[#c5d0df] bg-white px-[14px] py-[10px] text-[#1d2939] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f5fbf]"
        />
        <button
          type="submit"
          disabled={sending}
          className="cursor-pointer whitespace-nowrap rounded-lg border border-[#1f5fbf] bg-[#1f5fbf] px-[14px] py-[10px] text-white transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f5fbf]"
        >
          Send
        </button>
      </form>
    </main>
  );
}
