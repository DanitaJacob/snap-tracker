import { useState, useEffect } from "react";

const STORAGE_KEY = "snap-follower-log";

function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function formatShortDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function formatNum(n) {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + "M";
  if (n >= 1000) return (n / 1000).toFixed(1) + "K";
  return Number(n).toLocaleString();
}

function formatNumFull(n) {
  return Number(n).toLocaleString();
}

function LineChart({ data }) {
  const W = 440, H = 190;
  const PAD = { top: 20, right: 16, bottom: 36, left: 50 };
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;

  const counts = data.map(d => d.count);
  const minC = Math.min(...counts);
  const maxC = Math.max(...counts);
  const range = maxC - minC || 1;

  const xOf = i => PAD.left + (data.length === 1 ? innerW / 2 : (i / (data.length - 1)) * innerW);
  const yOf = c => PAD.top + innerH - ((c - minC) / range) * innerH;

  const pts = data.map((d, i) => [xOf(i), yOf(d.count)]);

  function smoothPath(pts) {
    if (pts.length < 2) return "";
    let d = `M ${pts[0][0]} ${pts[0][1]}`;
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      const cx = (x0 + x1) / 2;
      d += ` C ${cx} ${y0}, ${cx} ${y1}, ${x1} ${y1}`;
    }
    return d;
  }

  const linePath = pts.length > 1 ? smoothPath(pts) : "";
  const areaPath = linePath
    ? linePath + ` L ${pts[pts.length - 1][0]} ${PAD.top + innerH} L ${pts[0][0]} ${PAD.top + innerH} Z`
    : "";

  const yTicks = [minC, minC + range / 2, maxC];

  const [tooltip, setTooltip] = useState(null);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto", overflow: "visible" }} onMouseLeave={() => setTooltip(null)}>
      <defs>
        <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fffc00" stopOpacity="0.20" />
          <stop offset="100%" stopColor="#fffc00" stopOpacity="0.01" />
        </linearGradient>
        <filter id="glow">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>

      {/* Grid */}
      {yTicks.map((t, i) => (
        <g key={i}>
          <line x1={PAD.left} y1={yOf(t)} x2={PAD.left + innerW} y2={yOf(t)} stroke="#1e1e1e" strokeWidth="1" strokeDasharray="4 4" />
          <text x={PAD.left - 7} y={yOf(t) + 4} textAnchor="end" fill="#444" fontSize="9" fontFamily="DM Mono, monospace">
            {formatNum(t)}
          </text>
        </g>
      ))}

      {/* Area */}
      {areaPath && <path d={areaPath} fill="url(#areaGrad)" />}

      {/* Line */}
      {linePath && (
        <path d={linePath} fill="none" stroke="#fffc00" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" filter="url(#glow)" />
      )}

      {/* Dots */}
      {pts.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r={4} fill="#0a0a0a" stroke="#fffc00" strokeWidth="2.5" />
          <circle cx={x} cy={y} r={18} fill="transparent" style={{ cursor: "pointer" }}
            onMouseEnter={() => setTooltip(i)} onTouchStart={() => setTooltip(i)} />
        </g>
      ))}

      {/* Tooltip */}
      {tooltip !== null && (() => {
        const [x, y] = pts[tooltip];
        const d = data[tooltip];
        const bw = 108, bh = 44;
        const bx = Math.min(Math.max(x - bw / 2, PAD.left), W - PAD.right - bw);
        const by = Math.max(y - bh - 12, 0);
        return (
          <g>
            <rect x={bx} y={by} width={bw} height={bh} rx={7} fill="#1a1a1a" stroke="#2e2e2e" strokeWidth="1" />
            <text x={bx + bw / 2} y={by + 16} textAnchor="middle" fill="#fffc00" fontSize="13" fontFamily="DM Mono, monospace" fontWeight="bold">
              {formatNumFull(d.count)}
            </text>
            <text x={bx + bw / 2} y={by + 32} textAnchor="middle" fill="#666" fontSize="9" fontFamily="DM Mono, monospace">
              {formatShortDate(d.date)}{d.note ? ` · ${d.note}` : ""}
            </text>
          </g>
        );
      })()}

      {/* X axis labels */}
      {data.map((d, i) => {
        const x = xOf(i);
        const show = data.length <= 6 || i === 0 || i === data.length - 1 || i % Math.ceil(data.length / 5) === 0;
        return show ? (
          <text key={i} x={x} y={H - 4} textAnchor="middle" fill="#3a3a3a" fontSize="9" fontFamily="DM Mono, monospace">
            {formatShortDate(d.date)}
          </text>
        ) : null;
      })}
    </svg>
  );
}

export default function SnapTracker() {
  const [entries, setEntries] = useState([]);
  const [count, setCount] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState(false);
  const [deleteId, setDeleteId] = useState(null);
  const [tab, setTab] = useState("chart");

  useEffect(() => {
    (async () => {
      try {
        const value = localStorage.getItem(STORAGE_KEY);
        if (value) setEntries(JSON.parse(value));
      } catch {}
      setLoading(false);
    })();
  }, []);

  async function saveEntries(newEntries) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(newEntries));
    setEntries(newEntries);
  }

  async function handleAdd() {
    const num = parseInt(count.replace(/,/g, ""), 10);
    if (isNaN(num) || num < 0) return;
    const entry = { id: Date.now(), date: new Date().toISOString(), count: num, note: note.trim() };
    const updated = [entry, ...entries];
    await saveEntries(updated);
    setCount("");
    setNote("");
    setSaved(true);
    setTimeout(() => setSaved(false), 1800);
  }

  async function handleDelete(id) {
    const updated = entries.filter(e => e.id !== id);
    await saveEntries(updated);
    setDeleteId(null);
  }

  const sorted = [...entries].sort((a, b) => new Date(a.date) - new Date(b.date));
  const latest = entries[0];
  const prev = entries[1];
  const diff = latest && prev ? latest.count - prev.count : null;
  const pct = prev && prev.count > 0 ? ((diff / prev.count) * 100).toFixed(1) : null;
  const totalGrowth = sorted.length > 1 ? sorted[sorted.length - 1].count - sorted[0].count : null;
  const totalPct = sorted.length > 1 && sorted[0].count > 0
    ? (((sorted[sorted.length - 1].count - sorted[0].count) / sorted[0].count) * 100).toFixed(1) : null;

  return (
    <div style={{ minHeight: "100vh", background: "#0a0a0a", fontFamily: "'DM Mono', 'Courier New', monospace", color: "#f0ede6", display: "flex", flexDirection: "column", alignItems: "center" }}>

      {/* Header */}
      <div style={{ width: "100%", background: "linear-gradient(135deg, #fffc00 0%, #ffd600 100%)", padding: "28px 24px 20px", textAlign: "center", position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", top: -30, right: -30, width: 120, height: 120, borderRadius: "50%", background: "rgba(0,0,0,0.08)" }} />
        <div style={{ fontSize: 32, marginBottom: 2 }}>👻</div>
        <div style={{ fontFamily: "'Bebas Neue', 'Impact', sans-serif", fontSize: 28, letterSpacing: 4, color: "#111", fontWeight: 900 }}>SNAP TRACKER</div>
        <div style={{ fontSize: 11, color: "#333", letterSpacing: 2, marginTop: 2 }}>FOLLOWER GROWTH</div>
      </div>

      <div style={{ width: "100%", maxWidth: 480, padding: "20px 16px", boxSizing: "border-box" }}>

        {/* Stats row */}
        {latest && (
          <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
            <div style={{ flex: 1, background: "#161616", border: "1px solid #222", borderRadius: 12, padding: "12px 14px" }}>
              <div style={{ fontSize: 9, color: "#888", letterSpacing: 2, marginBottom: 4 }}>LATEST</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: "#fffc00", letterSpacing: -1 }}>{formatNumFull(latest.count)}</div>
              <div style={{ fontSize: 9, color: "#555", marginTop: 2 }}>{formatDate(latest.date)}</div>
            </div>
            {diff !== null && (
              <div style={{ flex: 1, background: "#161616", border: "1px solid #222", borderRadius: 12, padding: "12px 14px" }}>
                <div style={{ fontSize: 9, color: "#888", letterSpacing: 2, marginBottom: 4 }}>LAST CHANGE</div>
                <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: -1, color: diff >= 0 ? "#00e676" : "#ff5252" }}>
                  {diff >= 0 ? "+" : ""}{formatNumFull(diff)}
                </div>
                <div style={{ fontSize: 9, color: "#555", marginTop: 2 }}>{pct ? `${diff >= 0 ? "+" : ""}${pct}% vs prev` : ""}</div>
              </div>
            )}
            {totalGrowth !== null && (
              <div style={{ flex: 1, background: "#161616", border: "1px solid #222", borderRadius: 12, padding: "12px 14px" }}>
                <div style={{ fontSize: 9, color: "#888", letterSpacing: 2, marginBottom: 4 }}>ALL TIME</div>
                <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: -1, color: totalGrowth >= 0 ? "#00e676" : "#ff5252" }}>
                  {totalGrowth >= 0 ? "+" : ""}{formatNumFull(totalGrowth)}
                </div>
                <div style={{ fontSize: 9, color: "#555", marginTop: 2 }}>{totalPct ? `${totalGrowth >= 0 ? "+" : ""}${totalPct}%` : ""}</div>
              </div>
            )}
          </div>
        )}

        {/* Log input */}
        <div style={{ background: "#161616", border: "1px solid #252525", borderRadius: 14, padding: "18px 16px", marginBottom: 20 }}>
          <div style={{ fontSize: 10, color: "#666", letterSpacing: 2, marginBottom: 12 }}>LOG ENTRY</div>
          <input type="number" placeholder="Follower count" value={count}
            onChange={e => setCount(e.target.value)} onKeyDown={e => e.key === "Enter" && handleAdd()}
            style={{ width: "100%", background: "#0f0f0f", border: "1px solid #2a2a2a", borderRadius: 8, padding: "12px 14px", color: "#f0ede6", fontSize: 18, fontFamily: "inherit", boxSizing: "border-box", marginBottom: 10, outline: "none" }}
          />
          <input type="text" placeholder="Note (optional)" value={note}
            onChange={e => setNote(e.target.value)} onKeyDown={e => e.key === "Enter" && handleAdd()}
            style={{ width: "100%", background: "#0f0f0f", border: "1px solid #2a2a2a", borderRadius: 8, padding: "10px 14px", color: "#888", fontSize: 13, fontFamily: "inherit", boxSizing: "border-box", marginBottom: 14, outline: "none" }}
          />
          <button onClick={handleAdd} disabled={!count} style={{
            width: "100%", background: count ? "#fffc00" : "#1e1e1e", color: count ? "#111" : "#444",
            border: "none", borderRadius: 8, padding: "13px", fontSize: 13, fontFamily: "inherit",
            fontWeight: 700, letterSpacing: 2, cursor: count ? "pointer" : "not-allowed", transition: "all 0.2s",
          }}>
            {saved ? "✓ SAVED" : "+ LOG COUNT"}
          </button>
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
          {["chart", "history"].map(t => (
            <button key={t} onClick={() => setTab(t)} style={{
              flex: 1, padding: "9px", borderRadius: 8, border: "none",
              background: tab === t ? "#fffc00" : "#161616",
              color: tab === t ? "#111" : "#555",
              fontSize: 11, fontFamily: "inherit", fontWeight: 700,
              letterSpacing: 2, cursor: "pointer", transition: "all 0.2s", textTransform: "uppercase",
            }}>
              {t === "chart" ? "📈 Progress" : "📋 History"}
            </button>
          ))}
        </div>

        {/* Chart tab */}
        {tab === "chart" && (
          <div style={{ background: "#161616", border: "1px solid #222", borderRadius: 14, padding: "18px 16px", marginBottom: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <div style={{ fontSize: 10, color: "#666", letterSpacing: 2 }}>FOLLOWER PROGRESS</div>
              <div style={{ fontSize: 10, color: "#333" }}>{sorted.length} pts · hover to inspect</div>
            </div>
            {sorted.length < 2 ? (
              <div style={{ textAlign: "center", padding: "48px 0", color: "#2e2e2e", fontSize: 12, lineHeight: 2 }}>
                Log at least 2 entries<br />to see your progress chart 📈
              </div>
            ) : (
              <LineChart data={sorted} />
            )}
          </div>
        )}

        {/* History tab */}
        {tab === "history" && (
          <div style={{ background: "#161616", border: "1px solid #222", borderRadius: 14, overflow: "hidden", marginBottom: 20 }}>
            <div style={{ padding: "14px 16px 10px", borderBottom: "1px solid #1e1e1e" }}>
              <span style={{ fontSize: 10, color: "#666", letterSpacing: 2 }}>HISTORY</span>
              <span style={{ float: "right", fontSize: 10, color: "#333" }}>{entries.length} entries</span>
            </div>
            {loading ? (
              <div style={{ padding: 24, textAlign: "center", color: "#444", fontSize: 12 }}>Loading…</div>
            ) : entries.length === 0 ? (
              <div style={{ padding: 32, textAlign: "center", color: "#444", fontSize: 12 }}>
                No entries yet.<br />Log your first count above 👆
              </div>
            ) : entries.map((e, i) => {
              const prevE = entries[i + 1];
              const d = prevE ? e.count - prevE.count : null;
              return (
                <div key={e.id} style={{ display: "flex", alignItems: "center", padding: "12px 16px", borderBottom: i < entries.length - 1 ? "1px solid #1a1a1a" : "none", gap: 10 }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 16, fontWeight: 700, color: "#f0ede6", letterSpacing: -0.5 }}>{formatNumFull(e.count)}</div>
                    <div style={{ fontSize: 10, color: "#444", marginTop: 2 }}>{formatDate(e.date)}{e.note ? ` · ${e.note}` : ""}</div>
                  </div>
                  {d !== null && (
                    <div style={{ fontSize: 11, fontWeight: 700, color: d >= 0 ? "#00e676" : "#ff5252", minWidth: 52, textAlign: "right" }}>
                      {d >= 0 ? "+" : ""}{formatNumFull(d)}
                    </div>
                  )}
                  {deleteId === e.id ? (
                    <div style={{ display: "flex", gap: 6 }}>
                      <button onClick={() => handleDelete(e.id)} style={{ background: "#ff5252", color: "#fff", border: "none", borderRadius: 6, padding: "4px 8px", fontSize: 10, fontFamily: "inherit", cursor: "pointer" }}>DEL</button>
                      <button onClick={() => setDeleteId(null)} style={{ background: "#222", color: "#888", border: "none", borderRadius: 6, padding: "4px 8px", fontSize: 10, fontFamily: "inherit", cursor: "pointer" }}>✕</button>
                    </div>
                  ) : (
                    <button onClick={() => setDeleteId(e.id)} style={{ background: "transparent", color: "#333", border: "none", fontSize: 14, cursor: "pointer", padding: "4px" }}>⋯</button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div style={{ textAlign: "center", marginTop: 4, fontSize: 10, color: "#2a2a2a", letterSpacing: 1 }}>DATA SAVED TO YOUR DEVICE</div>
      </div>
    </div>
  );
}
