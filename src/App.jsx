import { useState, useEffect, useRef, useCallback } from "react";
import React from "react";
import { QRCodeSVG } from "qrcode.react";

/* ═══════════════════════════════════════════
   TRANSLATION
   ═══════════════════════════════════════════ */
async function translateText(text, src, tgt) {
  if (!text.trim() || src === tgt) return text;
  try {
    const r = await fetch(
      `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${src}|${tgt}`
    );
    const d = await r.json();
    return d.responseStatus === 200 ? d.responseData.translatedText : text;
  } catch (e) {
    console.error("Translation error:", e);
    return text;
  }
}

/* ═══════════════════════════════════════════
   LANGUAGES
   ═══════════════════════════════════════════ */
const LANGS = [
  { code: "ar", name: "Arabic", native: "العربية", dir: "rtl" },
  { code: "bn", name: "Bengali", native: "বাংলা" },
  { code: "my", name: "Burmese", native: "ဗမာစာ" },
  { code: "zh-CN", name: "Chinese (Simplified)", native: "中文(简体)" },
  { code: "zh-TW", name: "Chinese (Traditional)", native: "中文(繁體)" },
  { code: "hr", name: "Croatian", native: "Hrvatski" },
  { code: "cs", name: "Czech", native: "Čeština" },
  { code: "nl", name: "Dutch", native: "Nederlands" },
  { code: "en", name: "English", native: "English" },
  { code: "fa", name: "Farsi/Persian", native: "فارسی", dir: "rtl" },
  { code: "fr", name: "French", native: "Français" },
  { code: "de", name: "German", native: "Deutsch" },
  { code: "el", name: "Greek", native: "Ελληνικά" },
  { code: "gu", name: "Gujarati", native: "ગુજરાતી" },
  { code: "ht", name: "Haitian Creole", native: "Kreyòl Ayisyen" },
  { code: "he", name: "Hebrew", native: "עברית", dir: "rtl" },
  { code: "hi", name: "Hindi", native: "हिन्दी" },
  { code: "hu", name: "Hungarian", native: "Magyar" },
  { code: "id", name: "Indonesian", native: "Bahasa Indonesia" },
  { code: "it", name: "Italian", native: "Italiano" },
  { code: "ja", name: "Japanese", native: "日本語" },
  { code: "ko", name: "Korean", native: "한국어" },
  { code: "ms", name: "Malay", native: "Bahasa Melayu" },
  { code: "ne", name: "Nepali", native: "नेपाली" },
  { code: "no", name: "Norwegian", native: "Norsk" },
  { code: "pl", name: "Polish", native: "Polski" },
  { code: "pt", name: "Portuguese", native: "Português" },
  { code: "pa", name: "Punjabi", native: "ਪੰਜਾਬੀ" },
  { code: "ro", name: "Romanian", native: "Română" },
  { code: "ru", name: "Russian", native: "Русский" },
  { code: "so", name: "Somali", native: "Soomaali" },
  { code: "es", name: "Spanish", native: "Español" },
  { code: "sw", name: "Swahili", native: "Kiswahili" },
  { code: "sv", name: "Swedish", native: "Svenska" },
  { code: "tl", name: "Tagalog", native: "Tagalog" },
  { code: "ta", name: "Tamil", native: "தமிழ்" },
  { code: "te", name: "Telugu", native: "తెలుగు" },
  { code: "th", name: "Thai", native: "ไทย" },
  { code: "tr", name: "Turkish", native: "Türkçe" },
  { code: "uk", name: "Ukrainian", native: "Українська" },
  { code: "ur", name: "Urdu", native: "اردو", dir: "rtl" },
  { code: "vi", name: "Vietnamese", native: "Tiếng Việt" },
];

const SMAP = {
  "zh-CN": "zh-CN", "zh-TW": "zh-TW", en: "en-US", es: "es-ES",
  fr: "fr-FR", de: "de-DE", it: "it-IT", pt: "pt-BR", ru: "ru-RU",
  ja: "ja-JP", ko: "ko-KR", ar: "ar-SA", hi: "hi-IN", vi: "vi-VN",
  th: "th-TH", nl: "nl-NL", pl: "pl-PL", tr: "tr-TR", he: "he-IL",
  fa: "fa-IR", bn: "bn-IN", ta: "ta-IN", te: "te-IN", gu: "gu-IN",
  ur: "ur-PK",
};
const sLang = (c) => SMAP[c] || c;

/* ═══════════════════════════════════════════
   TEXT-TO-SPEECH
   ═══════════════════════════════════════════ */
function speakAloud(text, lang) {
  if (!text || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = sLang(lang);
  u.rate = 0.85;
  const voices = window.speechSynthesis.getVoices();
  const match =
    voices.find((v) => v.lang === sLang(lang)) ||
    voices.find((v) => v.lang.startsWith(lang)) ||
    voices.find((v) => v.lang.startsWith(lang.split("-")[0]));
  if (match) u.voice = match;
  window.speechSynthesis.speak(u);
}

if (typeof window !== "undefined" && window.speechSynthesis) {
  window.speechSynthesis.getVoices();
  window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
}

/* ═══════════════════════════════════════════
   SPEECH RECOGNITION (non-continuous, no duplication)
   ═══════════════════════════════════════════ */
function useSpeech(lang) {
  const [transcript, setTranscript] = useState("");
  const [interim, setInterim] = useState("");
  const [on, setOn] = useState(false);
  const recRef = useRef(null);
  const alive = useRef(false);
  const fullText = useRef("");

  const stop = useCallback(() => {
    alive.current = false;
    setOn(false);
    try { recRef.current?.stop(); } catch (e) {}
    recRef.current = null;
  }, []);

  const start = useCallback(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      alert("Speech recognition not supported in this browser. You can type instead.");
      return;
    }
    stop();
    fullText.current = "";
    setTranscript("");
    setInterim("");
    alive.current = true;

    function go() {
      if (!alive.current) return;
      const r = new SR();
      r.continuous = false;
      r.interimResults = true;
      r.lang = sLang(lang);
      r.onresult = (e) => {
        for (let i = 0; i < e.results.length; i++) {
          if (e.results[i].isFinal) {
            fullText.current += e.results[i][0].transcript + " ";
            setTranscript(fullText.current);
            setInterim("");
          } else {
            setInterim(e.results[i][0].transcript);
          }
        }
      };
      r.onerror = (e) => {
        if (e.error !== "no-speech" && e.error !== "aborted") {
          alive.current = false;
          setOn(false);
        }
      };
      r.onend = () => {
        if (alive.current) setTimeout(go, 100);
      };
      recRef.current = r;
      try { r.start(); } catch (e) {}
    }
    go();
    setOn(true);
  }, [lang, stop]);

  const clear = useCallback(() => {
    fullText.current = "";
    setTranscript("");
    setInterim("");
  }, []);

  const getText = useCallback(() => fullText.current, []);
  useEffect(() => () => stop(), [stop]);
  return { transcript, interim, on, start, stop, clear, getText };
}

/* ═══════════════════════════════════════════
   QR CODE
   ═══════════════════════════════════════════ */
function QR({ value, size = 120 }) {
  return (
    <QRCodeSVG value={value} size={size} level="M"
      bgColor="#ffffff" fgColor="#14425a"
      style={{ display: "block", borderRadius: 4 }} />
  );
}

/* ═══════════════════════════════════════════
   REAL-TIME MESSAGING VIA NTFY.SH
   Free pub/sub service — no signup, no API key
   Uses Server-Sent Events for instant delivery
   ═══════════════════════════════════════════ */
function useMessaging(sessionId, role) {
  const [messages, setMessages] = useState([]);
  const [connected, setConnected] = useState(false);
  const seenIds = useRef(new Set());
  const onRemoteRef = useRef(null);

  const topic = `medtranslate-${sessionId}`;

  const setOnRemoteMessage = useCallback((fn) => {
    onRemoteRef.current = fn;
  }, []);

  // Send a message
  const sendMessage = useCallback(async (msg) => {
    const id = `${msg.ts}-${msg.sender}-${Math.random().toString(36).slice(2,6)}`;
    msg._id = id;
    seenIds.current.add(id);
    setMessages((prev) => [...prev, msg]);

    // Publish to ntfy.sh
    try {
      await fetch(`https://ntfy.sh/${topic}`, {
        method: "POST",
        body: JSON.stringify(msg),
        headers: {
          "Content-Type": "application/json",
          "Title": "msg",
          "Tags": role,
        },
      });
    } catch (e) {
      console.error("Send error:", e);
    }
  }, [topic, role]);

  // Listen for messages via Server-Sent Events
  useEffect(() => {
    let eventSource = null;
    let active = true;
    let retryTimeout = null;

    function connect() {
      if (!active) return;
      // Use SSE to listen for real-time messages
      eventSource = new EventSource(`https://ntfy.sh/${topic}/sse`);

      eventSource.onopen = () => {
        if (active) setConnected(true);
      };

      eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.event === "message" && data.message) {
            const msg = JSON.parse(data.message);
            if (msg._id && !seenIds.current.has(msg._id)) {
              seenIds.current.add(msg._id);
              setMessages((prev) => [...prev, msg]);
              // Auto-speak if from other role
              if (msg.sender !== role && onRemoteRef.current) {
                onRemoteRef.current(msg);
              }
            }
          }
        } catch (e) {
          // Not a JSON message, ignore
        }
      };

      eventSource.onerror = () => {
        if (active) {
          setConnected(false);
          eventSource.close();
          retryTimeout = setTimeout(connect, 3000);
        }
      };
    }

    connect();

    // Also send periodic presence pings
    const presenceInterval = setInterval(() => {
      fetch(`https://ntfy.sh/${topic}`, {
        method: "POST",
        body: JSON.stringify({ _type: "presence", role, ts: Date.now() }),
        headers: { "Content-Type": "application/json", "Title": "presence", "Tags": "heartbeat", "Priority": "1" },
      }).catch(() => {});
    }, 15000);

    return () => {
      active = false;
      clearTimeout(retryTimeout);
      clearInterval(presenceInterval);
      if (eventSource) eventSource.close();
    };
  }, [topic, role]);

  return { messages, connected, sendMessage, setOnRemoteMessage };
}

/* ═══════════════════════════════════════════
   STYLES
   ═══════════════════════════════════════════ */
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');
*{box-sizing:border-box;margin:0;padding:0}
html,body,#root{height:100%;font-family:'DM Sans',system-ui,sans-serif;overflow:hidden}
:root{
  --doc:#14425a;--doc-grad:linear-gradient(135deg,#0b1e30,#14425a);
  --pat:#0c6b58;--pat-grad:linear-gradient(135deg,#073b2e,#0c6b58);
  --bg:#f0f4f7;--surface:#fff;--text:#1a2a3a;--text2:#6b7f94;--border:#e0e7ee;
  --bubble-other:#eaf0f6;
}
@keyframes fadeUp{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
@keyframes pulse{0%{transform:scale(.85);opacity:.35}100%{transform:scale(1.5);opacity:0}}
select{outline:none}select option{color:#333}
input[type=text]{outline:none}
::-webkit-scrollbar{width:3px}::-webkit-scrollbar-thumb{background:#cbd5e1;border-radius:3px}
`;

/* ═══════════════════════════════════════════
   COMPONENTS
   ═══════════════════════════════════════════ */
function Mic({ active, onClick, color, sz = 52 }) {
  return (
    <button onClick={onClick} style={{
      width: sz, height: sz, borderRadius: "50%", border: "none", cursor: "pointer",
      background: active ? "#dc2626" : color, color: "#fff", fontSize: sz * 0.38,
      display: "flex", alignItems: "center", justifyContent: "center",
      position: "relative", transition: "all .2s", flexShrink: 0,
      boxShadow: active ? "0 0 0 4px rgba(220,38,38,.2)" : `0 4px 14px ${color}33`,
    }}>
      {active && [0, 1, 2].map((i) => (
        <div key={i} style={{
          position: "absolute", width: sz + i * 16, height: sz + i * 16, borderRadius: "50%",
          border: "2px solid #dc2626", opacity: 0.3 - i * 0.08,
          animation: `pulse 1.8s ease-out ${i * 0.3}s infinite`, pointerEvents: "none",
        }} />
      ))}
      <span style={{ position: "relative", zIndex: 1 }}>{active ? "■" : "🎤"}</span>
    </button>
  );
}

function Bubble({ msg, mine, myRole }) {
  if (msg._type === "presence") return null; // Don't render presence pings
  const tgt = LANGS.find((l) => l.code === msg.targetLang);
  return (
    <div style={{
      display: "flex", justifyContent: mine ? "flex-end" : "flex-start",
      marginBottom: 10, animation: "fadeUp .3s ease",
    }}>
      <div style={{
        maxWidth: "84%", padding: "10px 14px", borderRadius: 16,
        borderBottomRightRadius: mine ? 4 : 16, borderBottomLeftRadius: mine ? 16 : 4,
        background: mine ? (myRole === "doctor" ? "var(--doc)" : "var(--pat)") : "var(--bubble-other)",
        color: mine ? "#fff" : "var(--text)", boxShadow: "0 1px 4px rgba(0,0,0,.06)",
      }}>
        <div style={{ fontSize: 10, opacity: 0.6, fontWeight: 700, marginBottom: 2, textTransform: "uppercase", letterSpacing: ".05em" }}>
          {msg.senderLabel}
        </div>
        <div style={{ fontSize: 15, lineHeight: 1.55 }}>{msg.originalText}</div>
        {msg.translatedText && msg.translatedText !== msg.originalText && (
          <div style={{
            marginTop: 6, paddingTop: 6,
            borderTop: `1px solid ${mine ? "rgba(255,255,255,.2)" : "rgba(0,0,0,.07)"}`,
            fontSize: 15, lineHeight: 1.55, direction: tgt?.dir || "ltr",
            display: "flex", alignItems: "flex-start", gap: 6,
          }}>
            <span style={{ flex: 1 }}>{msg.translatedText}</span>
            <button onClick={() => speakAloud(msg.translatedText, msg.targetLang)} style={{
              background: mine ? "rgba(255,255,255,.2)" : "rgba(0,0,0,.06)",
              border: "none", cursor: "pointer", fontSize: 16,
              borderRadius: 8, padding: "4px 8px", flexShrink: 0,
            }}>🔊</button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════
   INPUT BAR — works with both speech and typing
   ═══════════════════════════════════════════ */
function InputBar({ lang, color, onSend, placeholder }) {
  const { transcript, interim, on, start, stop, clear, getText } = useSpeech(lang);
  const [typedText, setTypedText] = useState("");
  const [sending, setSending] = useState(false);

  const handleSend = async () => {
    // Get text from speech OR typed input
    const speechVal = getText().trim();
    const typedVal = typedText.trim();
    const text = speechVal || typedVal;
    if (!text || sending) return;

    setSending(true);
    if (on) stop();

    try {
      await onSend(text);
    } catch (e) {
      console.error("Send error:", e);
    }

    clear();
    setTypedText("");
    setSending(false);
  };

  // Enable send button if there's any text from either source
  const hasText = (transcript.trim().length > 0) || (typedText.trim().length > 0);

  return (
    <div style={{ padding: 12, borderTop: "1px solid var(--border)", background: "var(--surface)", flexShrink: 0 }}>
      {/* Speech preview */}
      {(transcript || interim) && (
        <div style={{
          padding: "8px 12px", marginBottom: 8, borderRadius: 10, background: "#fef9c3",
          fontSize: 14, color: "var(--text)", border: "1px solid #fde68a",
          maxHeight: 70, overflowY: "auto",
        }}>
          🎤 {transcript}<span style={{ opacity: 0.4 }}>{interim}</span>
        </div>
      )}
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <Mic active={on} onClick={on ? stop : start} color={color} />
        <input
          type="text"
          value={typedText}
          onChange={(e) => setTypedText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") handleSend(); }}
          placeholder={on ? "Listening... press Send when done" : (placeholder || "Type a message...")}
          style={{
            flex: 1, padding: "12px 14px", borderRadius: 12,
            border: `1px solid ${on ? "#fde68a" : "var(--border)"}`,
            background: on ? "#fffef0" : "var(--bg)",
            color: "var(--text)", fontSize: 14,
          }}
        />
        <button
          onClick={handleSend}
          disabled={!hasText || sending}
          style={{
            padding: "12px 18px", borderRadius: 12, border: "none",
            background: hasText ? color : "var(--border)",
            color: hasText ? "#fff" : "var(--text2)",
            fontSize: 14, fontWeight: 700,
            cursor: hasText ? "pointer" : "default",
            transition: "all .2s", flexShrink: 0,
            opacity: sending ? 0.6 : 1,
          }}
        >
          {sending ? "..." : "Send"}
        </button>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════
   DOCTOR VIEW
   ═══════════════════════════════════════════ */
function DoctorView({ onBack, patientLang, setPatientLang, sessionId }) {
  const [docLang, setDocLang] = useState("en");
  const { messages, connected, sendMessage, setOnRemoteMessage } = useMessaging(sessionId, "doctor");
  const scrollRef = useRef(null);
  const qrUrl = `${window.location.origin}/join/${sessionId}`;

  useEffect(() => { scrollRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  useEffect(() => {
    setOnRemoteMessage((msg) => {
      if (msg.translatedText) speakAloud(msg.translatedText, msg.targetLang);
    });
  }, [setOnRemoteMessage]);

  const handleSend = async (text) => {
    const translated = await translateText(text, docLang, patientLang);
    await sendMessage({
      sender: "doctor", senderLabel: "Doctor",
      originalText: text, translatedText: translated,
      sourceLang: docLang, targetLang: patientLang, ts: Date.now(),
    });
    speakAloud(translated, patientLang);
  };

  const realMessages = messages.filter(m => !m._type);

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", background: "var(--bg)" }}>
      <div style={{ padding: "14px 16px", background: "var(--doc-grad)", color: "#fff", display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
        <button onClick={onBack} style={{ background: "rgba(255,255,255,.12)", border: "none", color: "#fff", padding: "6px 12px", borderRadius: 8, cursor: "pointer", fontSize: 13, fontWeight: 600 }}>←</button>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700, fontSize: 16 }}>Doctor Console</div>
          <div style={{ fontSize: 11, opacity: 0.5 }}>Session {sessionId}</div>
        </div>
        <div style={{
          display: "flex", alignItems: "center", gap: 5,
          background: connected ? "rgba(74,222,128,.15)" : "rgba(255,255,255,.1)",
          padding: "4px 10px", borderRadius: 12, fontSize: 11,
          color: connected ? "#4ade80" : "rgba(255,255,255,.5)", fontWeight: 600,
        }}>
          <div style={{ width: 6, height: 6, borderRadius: "50%", background: connected ? "#4ade80" : "rgba(255,255,255,.3)" }} />
          {connected ? "Connected" : "Waiting..."}
        </div>
      </div>

      <div style={{ padding: 14, display: "flex", gap: 14, background: "var(--surface)", borderBottom: "1px solid var(--border)", flexShrink: 0 }}>
        <div style={{ background: "#fff", borderRadius: 10, padding: 6, boxShadow: "0 2px 8px rgba(0,0,0,.05)", flexShrink: 0, border: "1px solid var(--border)" }}>
          <QR value={qrUrl} size={96} />
        </div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8, justifyContent: "center" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text2)", textTransform: "uppercase", letterSpacing: ".04em" }}>Patient scans QR code</div>
          <div style={{ fontSize: 10, color: "var(--text2)", lineHeight: 1.5, background: "#f8fafc", padding: "6px 8px", borderRadius: 8, border: "1px solid var(--border)", wordBreak: "break-all", userSelect: "all" }}>{qrUrl}</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <label style={{ fontSize: 12, color: "var(--text2)", display: "flex", alignItems: "center", gap: 4 }}>
              I speak: <select value={docLang} onChange={(e) => setDocLang(e.target.value)} style={{ padding: "3px 6px", borderRadius: 6, border: "1px solid var(--border)", background: "var(--bg)", color: "var(--text)", fontSize: 12 }}>{LANGS.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}</select>
            </label>
            <label style={{ fontSize: 12, color: "var(--text2)", display: "flex", alignItems: "center", gap: 4 }}>
              Patient: <select value={patientLang} onChange={(e) => setPatientLang(e.target.value)} style={{ padding: "3px 6px", borderRadius: 6, border: "1px solid var(--border)", background: "var(--bg)", color: "var(--text)", fontSize: 12 }}>{LANGS.filter((l) => l.code !== docLang).map((l) => <option key={l.code} value={l.code}>{l.native}</option>)}</select>
            </label>
          </div>
        </div>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: 14, minHeight: 0 }}>
        {!realMessages.length && (
          <div style={{ textAlign: "center", padding: 36, color: "var(--text2)", fontSize: 13 }}>
            <div style={{ fontSize: 32, marginBottom: 8 }}>🩺</div>
            Press 🎤 to speak, or type a message.<br />It will be translated and spoken aloud.
          </div>
        )}
        {realMessages.map((m, i) => <Bubble key={m._id || i} msg={m} mine={m.sender === "doctor"} myRole="doctor" />)}
        <div ref={scrollRef} />
      </div>

      <InputBar lang={docLang} color="var(--doc)" onSend={handleSend} placeholder="Type or speak..." />
    </div>
  );
}

/* ═══════════════════════════════════════════
   PATIENT VIEW
   ═══════════════════════════════════════════ */
function PatientView({ onBack, patientLang, setPatientLang, doctorLang, sessionId }) {
  const { messages, connected, sendMessage, setOnRemoteMessage } = useMessaging(sessionId, "patient");
  const scrollRef = useRef(null);
  const langInfo = LANGS.find((l) => l.code === patientLang);

  useEffect(() => { scrollRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  useEffect(() => {
    setOnRemoteMessage((msg) => {
      if (msg.translatedText) speakAloud(msg.translatedText, msg.targetLang);
    });
  }, [setOnRemoteMessage]);

  const handleSend = async (text) => {
    const translated = await translateText(text, patientLang, doctorLang);
    await sendMessage({
      sender: "patient", senderLabel: "Patient",
      originalText: text, translatedText: translated,
      sourceLang: patientLang, targetLang: doctorLang, ts: Date.now(),
    });
    speakAloud(translated, doctorLang);
  };

  const realMessages = messages.filter(m => !m._type);

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", background: "var(--bg)", direction: langInfo?.dir || "ltr" }}>
      <div style={{ padding: "14px 16px", background: "var(--pat-grad)", color: "#fff", flexShrink: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10 }}>
          <button onClick={onBack} style={{ background: "rgba(255,255,255,.12)", border: "none", color: "#fff", padding: "6px 12px", borderRadius: 8, cursor: "pointer", fontSize: 13, fontWeight: 600 }}>←</button>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 16 }}>Medical Translator</div>
            <div style={{ fontSize: 11, opacity: 0.5 }}>{connected ? "Connected to your doctor" : "Connecting..."}</div>
          </div>
          <div style={{
            display: "flex", alignItems: "center", gap: 5,
            background: connected ? "rgba(74,222,128,.15)" : "rgba(255,200,50,.15)",
            padding: "4px 10px", borderRadius: 12, fontSize: 11,
            color: connected ? "#4ade80" : "#fbbf24", fontWeight: 600,
          }}>
            <div style={{ width: 6, height: 6, borderRadius: "50%", background: connected ? "#4ade80" : "#fbbf24" }} />
            {connected ? "Connected" : "Connecting..."}
          </div>
        </div>
        <label style={{ fontSize: 13, opacity: 0.9, display: "flex", alignItems: "center", gap: 6 }}>
          Your language:
          <select value={patientLang} onChange={(e) => setPatientLang(e.target.value)} style={{ padding: "5px 8px", borderRadius: 8, border: "1px solid rgba(255,255,255,.3)", background: "rgba(255,255,255,.12)", color: "#fff", fontSize: 13 }}>
            {LANGS.map((l) => <option key={l.code} value={l.code} style={{ color: "#333" }}>{l.native} ({l.name})</option>)}
          </select>
        </label>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: 14, minHeight: 0 }}>
        {!realMessages.length && (
          <div style={{ textAlign: "center", padding: 36, color: "var(--text2)", fontSize: 13 }}>
            <div style={{ fontSize: 32, marginBottom: 8 }}>👋</div>
            Your doctor will speak and the<br />translation will appear here.<br />Press 🎤 or type to reply.
          </div>
        )}
        {realMessages.map((m, i) => <Bubble key={m._id || i} msg={m} mine={m.sender === "patient"} myRole="patient" />)}
        <div ref={scrollRef} />
      </div>

      <InputBar lang={patientLang} color="var(--pat)" onSend={handleSend} placeholder="Type or speak to your doctor..." />
    </div>
  );
}

/* ═══════════════════════════════════════════
   LANDING
   ═══════════════════════════════════════════ */
function Landing({ onRole, patientLang, setPatientLang }) {
  return (
    <div style={{
      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
      height: "100%", background: "linear-gradient(165deg,#0a1520 0%,#122a3d 40%,#1a5276 100%)",
      color: "#fff", padding: 24, textAlign: "center",
    }}>
      <div style={{ fontSize: 48, marginBottom: 4 }}>🌐</div>
      <h1 style={{ fontSize: 30, fontWeight: 800, margin: "0 0 2px", letterSpacing: "-.03em" }}>MedTranslate</h1>
      <p style={{ fontSize: 14, opacity: 0.45, marginBottom: 10 }}>Real-time medical translation</p>
      <div style={{ marginBottom: 28, display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ fontSize: 13, opacity: 0.6 }}>Patient speaks:</span>
        <select value={patientLang} onChange={(e) => setPatientLang(e.target.value)} style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid rgba(255,255,255,.25)", background: "rgba(255,255,255,.1)", color: "#fff", fontSize: 13 }}>
          {LANGS.filter((l) => l.code !== "en").map((l) => <option key={l.code} value={l.code} style={{ color: "#333" }}>{l.native} ({l.name})</option>)}
        </select>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 14, width: "100%", maxWidth: 320 }}>
        <button onClick={() => onRole("doctor")} style={{ padding: "16px 20px", borderRadius: 16, border: "1.5px solid rgba(255,255,255,.12)", background: "rgba(255,255,255,.06)", color: "#fff", fontSize: 16, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 14, textAlign: "left" }}>
          <span style={{ fontSize: 28, width: 44, textAlign: "center" }}>🩺</span>
          <div><div>I'm the Doctor</div><div style={{ fontSize: 11, opacity: 0.5, fontWeight: 400, marginTop: 2 }}>Start session & show QR</div></div>
        </button>
        <button onClick={() => onRole("patient")} style={{ padding: "16px 20px", borderRadius: 16, border: "1.5px solid rgba(255,255,255,.12)", background: "rgba(255,255,255,.06)", color: "#fff", fontSize: 16, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 14, textAlign: "left" }}>
          <span style={{ fontSize: 28, width: 44, textAlign: "center" }}>💬</span>
          <div><div>I'm the Patient</div><div style={{ fontSize: 11, opacity: 0.5, fontWeight: 400, marginTop: 2 }}>Join & talk with your doctor</div></div>
        </button>
      </div>
      <div style={{ marginTop: 32, fontSize: 11, opacity: 0.3, maxWidth: 280, lineHeight: 1.6 }}>Works best in Chrome or Edge. No app download needed.</div>
    </div>
  );
}

/* ═══════════════════════════════════════════
   APP
   ═══════════════════════════════════════════ */
export default function App() {
  const [role, setRole] = useState(null);
  const [patientLang, setPatientLang] = useState("es");
  const [sessionId] = useState(() => {
    const match = window.location.pathname.match(/\/join\/([a-zA-Z0-9]+)/);
    return match ? match[1] : Math.random().toString(36).slice(2, 8).toUpperCase();
  });

  useEffect(() => {
    if (window.location.pathname.match(/\/join\//i) && !role) setRole("patient");
  }, [role]);

  return (
    <>
      <style>{CSS}</style>
      <div style={{ height: "100%", maxWidth: 480, margin: "0 auto" }}>
        {!role && <Landing onRole={setRole} patientLang={patientLang} setPatientLang={setPatientLang} />}
        {role === "doctor" && <DoctorView onBack={() => { setRole(null); window.history.pushState({}, "", "/"); }} patientLang={patientLang} setPatientLang={setPatientLang} sessionId={sessionId} />}
        {role === "patient" && <PatientView onBack={() => { setRole(null); window.history.pushState({}, "", "/"); }} patientLang={patientLang} setPatientLang={setPatientLang} doctorLang="en" sessionId={sessionId} />}
      </div>
    </>
  );
}
