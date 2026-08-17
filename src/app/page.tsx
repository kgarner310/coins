"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/* ── shapes returned by the API (DB rows are snake_case) ── */

interface TriagePayload {
  level?: "COMMON" | "HOLD" | "INSPECT" | "PRIORITY" | null;
  score?: number | null;
  headline?: string;
  why?: { label: string; status: "pass" | "warn" | "fail" }[];
  reasons?: string[];
  rescan_instruction?: string | null;
}

interface ScanDetail {
  scan: {
    id: string;
    status: string;
    error: string | null;
    triage_level: string | null;
    triage_score: number | null;
    triage_json: TriagePayload | null;
  };
  images: { side: string; url: string }[];
  observation: {
    country: string | null;
    denomination: string | null;
    year: number | null;
    mint_mark: string | null;
    metal_appearance: string | null;
    possible_anomalies: string[];
    ai_confidence: number | null;
  } | null;
  candidates: {
    id: string;
    candidate_name: string;
    match_score: number;
    match_band: string;
    rank: number;
  }[];
  identification: {
    denomination: string | null;
    year: number | null;
    mint_mark: string | null;
    confidence: number | null;
    match_band: string | null;
  } | null;
  ruleHits: {
    id: string;
    rule_name: string;
    rule_type: string;
    severity: number;
    instructions: string;
    reference_source: string | null;
    confidence: number;
    reason: string;
  }[];
  feedback: { verdict: string } | null;
}

interface RecentScan {
  id: string;
  status: string;
  triageLevel: string | null;
}

type Phase = "home" | "capture" | "analyzing" | "result";
type Side = "obverse" | "reverse";

const ANALYZE_STAGES = [
  "reading the coin…",
  "extracting observations…",
  "searching the catalog…",
  "ranking candidates…",
  "running rarity rules…",
  "stamping the verdict…",
];

async function jsonOrThrow(res: Response) {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? `Request failed (${res.status})`);
  return body;
}

export default function Home() {
  const [phase, setPhase] = useState<Phase>("home");
  const [scanId, setScanId] = useState<string | null>(null);
  const [files, setFiles] = useState<Record<Side, File | null>>({ obverse: null, reverse: null });
  const [previews, setPreviews] = useState<Record<Side, string | null>>({ obverse: null, reverse: null });
  const [detail, setDetail] = useState<ScanDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stage, setStage] = useState(0);
  const [recent, setRecent] = useState<RecentScan[]>([]);
  const [confirmed, setConfirmed] = useState<string | null>(null);
  const stageTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    fetch("/api/scans")
      .then((r) => (r.ok ? r.json() : { scans: [] }))
      .then((d) => setRecent(d.scans ?? []))
      .catch(() => {});
  }, [phase]);

  useEffect(() => {
    return () => {
      Object.values(previews).forEach((url) => url && URL.revokeObjectURL(url));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pick = useCallback((side: Side, file: File | null) => {
    if (!file) return;
    setFiles((f) => ({ ...f, [side]: file }));
    setPreviews((p) => {
      if (p[side]) URL.revokeObjectURL(p[side]!);
      return { ...p, [side]: URL.createObjectURL(file) };
    });
  }, []);

  const reset = useCallback(() => {
    setPhase("home");
    setScanId(null);
    setDetail(null);
    setError(null);
    setConfirmed(null);
    setFiles({ obverse: null, reverse: null });
    setPreviews((p) => {
      Object.values(p).forEach((url) => url && URL.revokeObjectURL(url));
      return { obverse: null, reverse: null };
    });
  }, []);

  const analyze = useCallback(async () => {
    if (!files.obverse || !files.reverse) return;
    setError(null);
    setPhase("analyzing");
    setStage(0);
    stageTimer.current = setInterval(
      () => setStage((s) => Math.min(s + 1, ANALYZE_STAGES.length - 1)),
      1400,
    );
    try {
      const { id } = await jsonOrThrow(await fetch("/api/scans", { method: "POST" }));
      setScanId(id);
      for (const side of ["obverse", "reverse"] as Side[]) {
        const form = new FormData();
        form.set("side", side);
        form.set("file", files[side]!);
        await jsonOrThrow(await fetch(`/api/scans/${id}/images`, { method: "POST", body: form }));
      }
      const result = (await jsonOrThrow(
        await fetch(`/api/scans/${id}/analyze`, { method: "POST" }),
      )) as ScanDetail;
      setDetail(result);
      setPhase("result");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setPhase("capture");
    } finally {
      if (stageTimer.current) clearInterval(stageTimer.current);
    }
  }, [files]);

  const openScan = useCallback(async (id: string) => {
    setError(null);
    try {
      const result = (await jsonOrThrow(await fetch(`/api/scans/${id}`))) as ScanDetail;
      setScanId(id);
      setDetail(result);
      setConfirmed(null);
      setPhase("result");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load scan");
    }
  }, []);

  const confirm = useCallback(
    async (verdict: string) => {
      if (!scanId) return;
      setConfirmed(verdict);
      await fetch(`/api/scans/${scanId}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ verdict }),
      }).catch(() => {});
    },
    [scanId],
  );

  return (
    <main className="shell">
      <header className="brand">
        <div className="brand-coin" aria-hidden />
        <div className="brand-name">
          Keep<span>ers</span>
        </div>
      </header>

      {error && <div className="notice error">{error}</div>}

      {phase === "home" && (
        <>
          <section className="hero">
            <h1>
              Dump your change. <em>Find the keepers.</em>
            </h1>
            <p className="tagline">
              Photograph both sides of a coin. We identify it, run it against{" "}
              <strong>60 U.S. rarity rules</strong>, and tell you whether it goes back in your
              pocket — or straight to a protective sleeve.
            </p>
          </section>
          <div style={{ marginTop: 28 }}>
            <button className="btn btn-primary" onClick={() => setPhase("capture")}>
              Scan a coin
            </button>
          </div>
          {recent.length > 0 && (
            <section className="recent">
              <h3>Recent scans</h3>
              <div className="recent-row">
                {recent.map((s) => (
                  <button key={s.id} className="chip" onClick={() => openScan(s.id)}>
                    <span className={`dot ${s.triageLevel ?? ""}`} />
                    {s.triageLevel ?? s.status}
                  </button>
                ))}
              </div>
            </section>
          )}
          <p className="footnote">
            Triage, not appraisal — this app never grades and never invents a price.
          </p>
        </>
      )}

      {phase === "capture" && (
        <>
          <section className="capture-grid">
            {(["obverse", "reverse"] as Side[]).map((side) => (
              <label key={side} className="slot">
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => pick(side, e.target.files?.[0] ?? null)}
                />
                <span className={`slot-disc ${previews[side] ? "filled" : ""}`}>
                  {previews[side] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={previews[side]!} alt={`${side} preview`} />
                  ) : (
                    <span className="slot-plus">
                      tap to
                      <br />
                      photograph
                    </span>
                  )}
                </span>
                <span className="slot-label">{side === "obverse" ? "Front" : "Back"}</span>
              </label>
            ))}
          </section>
          <button
            className="btn btn-primary"
            disabled={!files.obverse || !files.reverse}
            onClick={analyze}
          >
            {files.obverse && files.reverse ? "Identify this coin" : "Add both sides"}
          </button>
          <div style={{ height: 10 }} />
          <button className="btn btn-ghost" onClick={reset}>
            Back
          </button>
          <p className="footnote">
            Fill the frame with the coin, on a dark background, no glare. Mint marks are tiny.
          </p>
        </>
      )}

      {phase === "analyzing" && (
        <section className="analyzing">
          <div className="spin-coin" aria-hidden />
          <div className="stage">{ANALYZE_STAGES[stage]}</div>
        </section>
      )}

      {phase === "result" && detail && (
        <Result
          detail={detail}
          confirmed={confirmed ?? detail.feedback?.verdict ?? null}
          onConfirm={confirm}
          onReset={reset}
        />
      )}
    </main>
  );
}

/* ── result screen ── */

function Result({
  detail,
  confirmed,
  onConfirm,
  onReset,
}: {
  detail: ScanDetail;
  confirmed: string | null;
  onConfirm: (verdict: string) => void;
  onReset: () => void;
}) {
  const { scan, observation, candidates, identification, ruleHits } = detail;
  const triage = scan.triage_json;

  if (scan.status === "needs_rescan") {
    return (
      <>
        <div className="notice rescan">
          <strong>Better photo needed.</strong>{" "}
          {triage?.rescan_instruction ?? "The photos weren't clear enough to identify this coin."}
        </div>
        <button className="btn btn-primary" onClick={onReset}>
          Try again
        </button>
      </>
    );
  }

  const level = (triage?.level ?? scan.triage_level ?? "HOLD") as string;
  const identityLine = identification
    ? [
        identification.year,
        identification.mint_mark ? `“${identification.mint_mark}”` : null,
        identification.denomination,
      ]
        .filter(Boolean)
        .join(" · ")
    : "Unidentified coin";
  const confidencePct =
    identification?.confidence != null ? Math.round(identification.confidence * 100) : null;

  return (
    <>
      <div className="stamp-wrap">
        <div className={`stamp ${level}`}>{level}</div>
      </div>
      <p className="headline">{triage?.headline}</p>

      <section className="card">
        <h3>Identification</h3>
        <div className="identity">
          {identityLine}
          <span className="sub">
            {confidencePct !== null ? `identity confidence ${confidencePct}%` : "confidence n/a"}
            {triage?.score != null ? ` · catalog match ${triage.score}/100` : ""}
            {observation?.metal_appearance ? ` · looks ${observation.metal_appearance}` : ""}
          </span>
        </div>
      </section>

      {triage?.why && (
        <section className="card">
          <h3>Why</h3>
          <ul className="why">
            {triage.why.map((w) => (
              <li key={w.label} className={w.status}>
                <span className="mark">{w.status === "pass" ? "✓" : w.status === "warn" ? "⚠" : "✗"}</span>
                <span>{w.label}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {ruleHits.length > 0 && (
        <section className="card">
          <h3>What to do with it</h3>
          {ruleHits.map((hit) => (
            <div key={hit.id} className={`rule sev-${hit.severity}`}>
              <div className="rule-head">
                <span className="name">{hit.rule_name}</span>
                <span className="sev">
                  sev {hit.severity} · conf {Math.round(hit.confidence * 100)}%
                </span>
              </div>
              <p className="instructions">{hit.instructions}</p>
              {hit.reference_source && <p className="source">ref: {hit.reference_source}</p>}
            </div>
          ))}
        </section>
      )}

      {candidates.length > 0 && (
        <section className="card">
          <h3>Catalog candidates</h3>
          {candidates.map((c) => (
            <div key={c.id} className="candidate">
              <span className="score">{c.match_score}/100</span>
              <span>{c.candidate_name}</span>
              <span className="band">{c.match_band}</span>
            </div>
          ))}
          <p className="confirm-note">Candidate data from the Numista catalog.</p>
        </section>
      )}

      <section className="card">
        <h3>Did we get it right?</h3>
        {confirmed ? (
          <div className="thanks">
            {confirmed === "correct" ? "Confirmed — thank you" : "Noted — this makes the app smarter"}
          </div>
        ) : (
          <>
            <div className="btn-row">
              <button className="btn btn-ghost" onClick={() => onConfirm("correct")}>
                Yes
              </button>
              <button className="btn btn-ghost" onClick={() => onConfirm("wrong_year")}>
                Wrong year
              </button>
            </div>
            <div style={{ height: 10 }} />
            <div className="btn-row">
              <button className="btn btn-ghost" onClick={() => onConfirm("wrong_mint_mark")}>
                Wrong mint
              </button>
              <button className="btn btn-ghost" onClick={() => onConfirm("wrong_coin")}>
                Wrong coin
              </button>
            </div>
          </>
        )}
      </section>

      <button className="btn btn-primary" onClick={onReset}>
        Scan another coin
      </button>
      <p className="footnote">
        No grade, no invented price. When in doubt: don&apos;t clean it, don&apos;t spend it.
      </p>
    </>
  );
}
