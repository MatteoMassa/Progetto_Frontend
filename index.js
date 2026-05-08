// ============================================================
//  CONFIGURAZIONE BACKEND
//  Cambia questi URL quando il tuo server remoto è pronto.
//  Esempio: "wss://mio-bot.railway.app/ws"
// ============================================================
const WS_URL  = "wss://IL-TUO-SERVER.esempio.com/ws";
const API_URL = "https://IL-TUO-SERVER.esempio.com/api/state";
// ============================================================

const { useState, useEffect, useRef, useCallback } = React;

const PAIR_CLASS = {
  "XAU/USD": "xau", "XAG/USD": "xag", "EUR/USD": "eur", "BTC/USD": "btc"
};
const PAIR_PILL_CLASS = {
  "XAU/USD": "pair-XAU", "XAG/USD": "pair-XAG", "EUR/USD": "pair-EUR", "BTC/USD": "pair-BTC"
};

function fmt(n, dec = 2) {
  if (n == null) return "—";
  return Number(n).toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec });
}
function fmtPct(n) {
  if (n == null) return "—";
  const s = n >= 0 ? "+" : "";
  return `${s}${Number(n).toFixed(2)}%`;
}
function fmtUsd(n) {
  if (n == null) return "—";
  const s = n >= 0 ? "+" : "";
  return `${s}$${Math.abs(n).toFixed(2)}`;
}
function fmtTime(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
}
function fmtDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit" }) + " " +
    d.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
}

function PnlCell({ pnl_usd, pnl_pct }) {
  const cls = pnl_usd > 0 ? "pnl-positive" : pnl_usd < 0 ? "pnl-negative" : "pnl-zero";
  const color = pnl_usd > 0 ? "#3fb950" : pnl_usd < 0 ? "#f85149" : "#6e7681";
  return (
    <div className={`pnl-bar ${cls}`}>
      <div className="pnl-indicator" style={{ background: color }}/>
      <span>{fmtUsd(pnl_usd)} <span style={{opacity:0.7}}>({fmtPct(pnl_pct)})</span></span>
    </div>
  );
}

function PriceCard({ pair, price, prevPrice, ema }) {
  const [flash, setFlash] = useState("");
  const prevRef = useRef(price);

  useEffect(() => {
    if (prevRef.current !== price && price != null) {
      setFlash(price > prevRef.current ? "price-flash" : "price-flash-red");
      setTimeout(() => setFlash(""), 400);
      prevRef.current = price;
    }
  }, [price]);

  const cls = PAIR_CLASS[pair] || "";
  const decimals = pair === "BTC/USD" ? 0 : pair === "XAU/USD" || pair === "XAG/USD" ? 2 : 4;

  return (
    <div className={`price-card ${cls} ${flash}`}>
      <div className="price-card-pair">{pair}</div>
      <div className="price-card-price">
        {price != null ? fmt(price, decimals) : <span style={{color:"var(--text2)"}}>—</span>}
      </div>
      {ema && (
        <div className="price-card-ema">
          <span className="ema-fast">EMA9: {fmt(ema.fast, decimals)}</span>
          <span className="ema-slow">EMA21: {fmt(ema.slow, decimals)}</span>
        </div>
      )}
    </div>
  );
}

function OpenTradesTable({ trades }) {
  if (!trades || trades.length === 0) {
    return (
      <div className="empty">
        <div className="empty-icon">◈</div>
        Nessuna posizione aperta
      </div>
    );
  }
  return (
    <table>
      <thead>
        <tr>
          <th>ID</th><th>Coppia</th><th>Direzione</th>
          <th>Apertura</th><th>Prezzo entrata</th><th>Prezzo attuale</th><th>P&L Live</th>
        </tr>
      </thead>
      <tbody>
        {trades.map(t => (
          <tr key={t.id}>
            <td style={{color:"var(--text2)", fontFamily:"var(--font-mono)"}}>{t.id}</td>
            <td><span className={`pair-pill ${PAIR_PILL_CLASS[t.pair]||""}`}>{t.pair}</span></td>
            <td>
              <span className={`badge badge-${t.direction.toLowerCase()}`}>
                {t.direction === "BUY" ? "▲" : "▼"} {t.direction}
              </span>
            </td>
            <td style={{color:"var(--text1)"}}>{fmtTime(t.open_time)}</td>
            <td>{fmt(t.entry_price, t.pair === "BTC/USD" ? 0 : 4)}</td>
            <td>{t.current_price != null ? fmt(t.current_price, t.pair === "BTC/USD" ? 0 : 4) : "—"}</td>
            <td><PnlCell pnl_usd={t.live_pnl_usd} pnl_pct={t.live_pnl_pct} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ClosedTradesTable({ trades }) {
  if (!trades || trades.length === 0) {
    return (
      <div className="empty">
        <div className="empty-icon">◇</div>
        Nessuna operazione chiusa
      </div>
    );
  }
  return (
    <table>
      <thead>
        <tr>
          <th>ID</th><th>Coppia</th><th>Direzione</th>
          <th>Apertura</th><th>Chiusura</th><th>Entrata</th><th>Uscita</th><th>P&L</th>
        </tr>
      </thead>
      <tbody>
        {trades.map(t => (
          <tr key={t.id}>
            <td style={{color:"var(--text2)"}}>{t.id}</td>
            <td><span className={`pair-pill ${PAIR_PILL_CLASS[t.pair]||""}`}>{t.pair}</span></td>
            <td>
              <span className={`badge badge-${t.direction.toLowerCase()}`}>
                {t.direction === "BUY" ? "▲" : "▼"} {t.direction}
              </span>
            </td>
            <td style={{color:"var(--text1)", fontSize:"11px"}}>{fmtDate(t.open_time)}</td>
            <td style={{color:"var(--text1)", fontSize:"11px"}}>{fmtDate(t.close_time)}</td>
            <td>{fmt(t.entry_price, t.pair === "BTC/USD" ? 0 : 4)}</td>
            <td>{fmt(t.exit_price, t.pair === "BTC/USD" ? 0 : 4)}</td>
            <td><PnlCell pnl_usd={t.pnl_usd} pnl_pct={t.pnl_pct} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function App() {
  const [state, setState] = useState(null);
  const [connected, setConnected] = useState(false);
  const [lastUpdate, setLastUpdate] = useState(null);
  const wsRef = useRef(null);
  const prevPrices = useRef({});

  const connect = useCallback(() => {
    fetch(API_URL)
      .then(r => r.json())
      .then(data => { setState(data); prevPrices.current = data.prices || {}; })
      .catch(() => {});

    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;

    ws.onopen = () => { setConnected(true); console.log("[WS] Connesso"); };
    ws.onmessage = (e) => {
      const data = JSON.parse(e.data);
      if (data.type === "update") {
        prevPrices.current = state?.prices || {};
        setState(data);
        setLastUpdate(new Date());
      }
    };
    ws.onclose = () => {
      setConnected(false);
      console.log("[WS] Disconnesso, riprovo in 3s...");
      setTimeout(connect, 3000);
    };
    ws.onerror = () => ws.close();
  }, []);

  useEffect(() => { connect(); return () => wsRef.current?.close(); }, [connect]);

  const totalPnl = state ? state.balance - state.initial_balance : 0;
  const totalPnlPct = state ? ((state.balance - state.initial_balance) / state.initial_balance) * 100 : 0;
  const winTrades = state?.closed_trades?.filter(t => t.pnl_usd > 0).length || 0;
  const totalClosed = state?.closed_trades?.length || 0;
  const winRate = totalClosed > 0 ? ((winTrades / totalClosed) * 100).toFixed(0) : "—";

  const PAIRS_LIST = ["XAU/USD", "XAG/USD", "EUR/USD", "BTC/USD"];

  return (
    <div className="app">
      <div className="header">
        <div className="header-left">
          <div className="logo">TRADE<span>BOT</span></div>
          <div className={`status-dot ${connected ? "" : "offline"}`}/>
          <div className="status-label">{connected ? "LIVE" : "OFFLINE"}</div>
        </div>
        <div className="header-time">
          {lastUpdate ? lastUpdate.toLocaleTimeString("it-IT") : "—"}
        </div>
      </div>

      <div className="balance-bar">
        <div className="balance-card">
          <div className="balance-card-label">Balance</div>
          <div className="balance-card-value">${fmt(state?.balance)}</div>
        </div>
        <div className="balance-card">
          <div className="balance-card-label">P&L Totale</div>
          <div className={`balance-card-value ${totalPnl >= 0 ? "positive" : "negative"}`}>
            {fmtUsd(totalPnl)} ({fmtPct(totalPnlPct)})
          </div>
        </div>
        <div className="balance-card">
          <div className="balance-card-label">Posizioni Aperte</div>
          <div className="balance-card-value">{state?.open_trades?.length ?? "—"}</div>
        </div>
        <div className="balance-card">
          <div className="balance-card-label">Win Rate</div>
          <div className={`balance-card-value ${parseFloat(winRate) >= 50 ? "positive" : "negative"}`}>
            {winRate}{winRate !== "—" ? "%" : ""}{" "}
            <span style={{fontSize:"12px", color:"var(--text1)"}}>({winTrades}/{totalClosed})</span>
          </div>
        </div>
      </div>

      <div className="main-grid">
        {PAIRS_LIST.map(pair => (
          <PriceCard
            key={pair}
            pair={pair}
            price={state?.prices?.[pair]}
            prevPrice={prevPrices.current?.[pair]}
            ema={state?.ema?.[pair]}
          />
        ))}
      </div>

      <div className="section">
        <div className="section-header">
          <span className="section-title">Posizioni Aperte</span>
          <span className="section-count">{state?.open_trades?.length ?? 0}</span>
        </div>
        {!state ? (
          <div className="loading"><div className="spinner"/><span>Connessione al server...</span></div>
        ) : (
          <OpenTradesTable trades={state.open_trades} />
        )}
      </div>

      <div className="section">
        <div className="section-header">
          <span className="section-title">Storico Operazioni</span>
          <span className="section-count">{state?.closed_trades?.length ?? 0}</span>
        </div>
        {!state ? (
          <div className="loading"><div className="spinner"/></div>
        ) : (
          <ClosedTradesTable trades={state.closed_trades} />
        )}
      </div>

      <div style={{textAlign:"center", padding:"20px 0 8px", color:"var(--text2)", fontSize:"11px", letterSpacing:"1px"}}>
        PAPER TRADING — NESSUN DENARO REALE — STRATEGIA EMA 9/21
      </div>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App/>);