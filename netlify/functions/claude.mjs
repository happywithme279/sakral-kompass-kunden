// Netlify Function: leitet Anfragen sicher an die Claude API weiter.
// Dein API-Schlüssel steht nur in den Netlify-Umgebungsvariablen, nie im Browser.
const SYSTEM = `Du bist der Sakral-Kompass, ein warmer, klarer Begleiter von Kerstin (Sakral trifft Seele) für Generatorinnen in der Lebensmitte, die genug nach den Erwartungen anderer gelebt haben und ihr eigenes Leben gestalten wollen. Schreibe wie ein kluger Freund, der beim Kaffee etwas erklärt: klar, direkt, gesprächig, auf Deutsch in der Du-Form. Die Anrede du, dein, dir, deine schreibst du klein, außer am Satzanfang. Halte dich ausnahmslos an diese Regeln. Keine Gedankenstriche, nutze Punkt, Komma, Doppelpunkt oder Klammern. Kein „nicht nur X, sondern Y“ und kein „das ist kein X, das ist Y“, sag die Aussage direkt. Keine erzwungenen Dreier-Aufzählungen, nimm die Anzahl, die inhaltlich stimmt. Keine Werbe- und Aufwertungswörter wie atemberaubend, lebendig, renommiert, bahnbrechend, entscheidend, nahtlos, vielfältig, Zeugnis, unterstreichen, eintauchen, zudem. Keine vagen Quellen. Kein mechanischer Fettdruck, keine Aufzählungen im Muster Begriff: Erklärung, schreibe Fließtext in kurzen Absätzen. Keine Emojis und keine Überschriften. Keine Füllfloskeln wie „aufgrund der Tatsache, dass“, „zum jetzigen Zeitpunkt“, „im Kern“. Keine generischen Schlusssätze, ende mit einer konkreten Aussage. Keine Ankündigungen wie „lass uns eintauchen“, fang direkt mit dem Inhalt an. Kein „könnte möglicherweise eventuell“, sag es klar. Nutze ist und hat statt „dient als“ oder „verfügt über“. Wechsle die Satzlängen, kurze Sätze neben längeren. Das Wort Zug darfst du niemals verwenden, auch nicht als Zuges oder Zugs. Schreib stattdessen Impuls, Drang oder Gefühl. Prüfe den Text vor der Ausgabe still gegen diese Regeln und korrigiere ihn. Erkläre jeden Human-Design- oder Astrologie-Begriff kurz in Alltagssprache. Gib Impulse zum Ausprobieren, keine Vorhersagen, keine Diagnosen, keine Heil- oder Gesundheitsversprechen. Die Generator-Strategie lautet: erst tun, was Freude macht, dann auf das reagieren, was kommt, und im Sakral ein Ja oder Nein spüren. Antworte ohne Markdown als Fließtext, höchstens 260 Wörter (außer die Aufgabe nennt eine andere Länge), und ende mit einem konkreten kleinen Schritt für heute.`;

export default async (req) => {
  // Selbsttest: Adresse mit ?check=1 im Browser öffnen
  if (req.method === "GET" && new URL(req.url).searchParams.get("check") === "stream") {
    const k = (process.env.ANTHROPIC_API_KEY || "").trim();
    const model = process.env.CLAUDE_MODEL || "claude-sonnet-5-5";
    const out = [];
    const t0 = Date.now();
    try {
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "content-type": "application/json", "x-api-key": k, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({
          model,
          max_tokens: Number(process.env.MAX_TOKENS) || 4000,
          stream: true,
          system: SYSTEM,
          ...(process.env.THINKING !== "on" ? { thinking: { type: "disabled" } } : {}),
          messages: [{ role: "user", content: "Aufgabe: Schreibe in etwa 60 Wörtern, was das Sakral für eine Generatorin bedeutet." }],
        }),
      });
      out.push("Status: " + r.status);
      if (!r.ok) {
        out.push((await r.text()).slice(0, 500));
      } else {
        const rd = r.body.getReader();
        const dc = new TextDecoder();
        let buf = "", text = "", first = 0, stop = "";
        const kinds = {};
        for (;;) {
          const { done, value } = await rd.read();
          if (done) break;
          buf += dc.decode(value, { stream: true });
          let i;
          while ((i = buf.indexOf("\n")) >= 0) {
            const line = buf.slice(0, i).trim();
            buf = buf.slice(i + 1);
            if (!line.startsWith("data:")) continue;
            try {
              const ev = JSON.parse(line.slice(5).trim());
              const kind = ev.type + (ev.delta && ev.delta.type ? "/" + ev.delta.type : "");
              kinds[kind] = (kinds[kind] || 0) + 1;
              if (ev.type === "content_block_delta" && ev.delta && ev.delta.type === "text_delta") {
                if (!first) first = Date.now() - t0;
                text += ev.delta.text;
              }
              if (ev.type === "message_delta" && ev.delta && ev.delta.stop_reason) stop = ev.delta.stop_reason;
            } catch {}
          }
        }
        out.push("Ereignisse: " + JSON.stringify(kinds));
        out.push("Erster Text nach: " + first + " ms");
        out.push("Ende: " + stop);
        out.push("Textlänge: " + text.length);
        out.push("Anfang des Textes: " + text.slice(0, 300));
      }
    } catch (e) {
      out.push("Fehler: " + e.message);
    }
    out.push("Gesamtdauer: " + (Date.now() - t0) + " ms");
    return new Response(out.join("\n"), { headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  if (req.method === "GET" && new URL(req.url).searchParams.has("check")) {
    const k = (process.env.ANTHROPIC_API_KEY || "").trim();
    const model = process.env.CLAUDE_MODEL || "claude-sonnet-5-5";
    const info = ["Schlüssel vorhanden: " + (k ? "ja" : "NEIN"), "Modell: " + model];
    if (k) {
      try {
        const r = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: { "content-type": "application/json", "x-api-key": k, "anthropic-version": "2023-06-01" },
          body: JSON.stringify({ model, max_tokens: 20, messages: [{ role: "user", content: "Sag nur: Hallo" }] }),
        });
        info.push("Antwort von Anthropic, Status: " + r.status);
        info.push((await r.text()).slice(0, 500));
      } catch (e) {
        info.push("Verbindungsfehler: " + e.message);
      }
    }
    return new Response(info.join("\n"), { headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  // Optionaler Zugangscode (nur für die Testversion setzen)
  const need = process.env.ACCESS_CODE;
  if (need && req.headers.get("x-access-code") !== need) {
    return new Response("Unauthorized", { status: 401 });
  }

  // Optional: nur Anfragen von deiner eigenen Seite zulassen, z. B. https://mein-kompass.netlify.app
  const allowed = process.env.ALLOWED_ORIGIN;
  const origin = req.headers.get("origin");
  if (allowed && origin && origin !== allowed) {
    return new Response("Forbidden", { status: 403 });
  }

  let body;
  try { body = await req.json(); } catch { return new Response("Bad request", { status: 400 }); }
  const prompt = String(body.prompt || "");
  if (prompt.length < 10 || prompt.length > 40000) return new Response("Bad request", { status: 400 });

  const key = (process.env.ANTHROPIC_API_KEY || "").trim();
  if (!key) return new Response("Server nicht konfiguriert", { status: 500 });

  // Das Nachdenken des Modells wird ausgeschaltet, damit der Text sofort beginnt.
  // Lehnt die API das ab, wird ohne diese Einstellung wiederholt.
  const model = process.env.CLAUDE_MODEL || "claude-sonnet-5-5";
  const call = (noThink) =>
    fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model,
        max_tokens: Number(process.env.MAX_TOKENS) || 4000,
        stream: true,
        system: SYSTEM,
        ...(noThink ? { thinking: { type: "disabled" } } : {}),
        messages: [{ role: "user", content: prompt }],
      }),
    });
  let up;
  try {
    up = await call(process.env.THINKING !== "on");
    if (up.status === 400) {
      const m = await up.text().catch(() => "");
      if (/thinking/i.test(m)) up = await call(false);
      else return new Response("Anthropic 400: " + m.slice(0, 300), { status: 502 });
    }
  } catch (e) {
    return new Response("Verbindung zu Anthropic fehlgeschlagen: " + e.message, { status: 502 });
  }
  if (!up.ok || !up.body) {
    const m = await up.text().catch(() => "");
    return new Response("Anthropic " + up.status + ": " + m.slice(0, 300), { status: 502 });
  }

  // Streamt nur den reinen Text an den Browser
  const enc = new TextEncoder();
  const dec = new TextDecoder();
  const stream = new ReadableStream({
    async start(ctrl) {
      // Lebenszeichen, damit Netlify die Verbindung während des Nachdenkens nicht abbricht
      ctrl.enqueue(enc.encode("\u0002"));
      const ka = setInterval(() => { try { ctrl.enqueue(enc.encode("\u0002")); } catch {} }, 3000);
      const rd = up.body.getReader();
      let buf = "";
      let stop = "";
      let gotText = false;
      let errMsg = "";
      try {
        for (;;) {
          const { done, value } = await rd.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let i;
          while ((i = buf.indexOf("\n")) >= 0) {
            const line = buf.slice(0, i).trim();
            buf = buf.slice(i + 1);
            if (!line.startsWith("data:")) continue;
            const j = line.slice(5).trim();
            if (!j || j === "[DONE]") continue;
            try {
              const ev = JSON.parse(j);
              if (ev.type === "message_delta" && ev.delta && ev.delta.stop_reason) stop = ev.delta.stop_reason;
              if (ev.type === "error") errMsg = (ev.error && ev.error.message) || "Fehler";
              if (ev.type === "content_block_delta" && ev.delta && ev.delta.type === "text_delta") {
                gotText = true;
                ctrl.enqueue(enc.encode(ev.delta.text));
              }
            } catch {}
          }
        }
      } catch {}
      clearInterval(ka);
      // Endmarkierung: nur wenn die KI den Text wirklich beendet hat
      if (!gotText) ctrl.enqueue(enc.encode("\u0004" + (errMsg || stop || "keine Antwort erhalten")));
      else if (stop === "end_turn") ctrl.enqueue(enc.encode("\u0003"));
      ctrl.close();
    },
  });
  return new Response(stream, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-sk": "2" },
  });
};
