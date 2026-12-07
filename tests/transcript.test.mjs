// Run: node tests/transcript.test.mjs
// Exercises api/transcript.js against simulated YouTube responses (no network).
import assert from "node:assert/strict";
import handler from "../api/transcript.js";
import { getTranscript } from "../server/transcript/service.js";
import { toRomanUrdu } from "../server/transcript/romanUrdu.js";
import { parseYouTubeId, isTranscriptPayload, toSrt, transcriptFileName } from "../src/lib/youtube.js";

const tracks = [
  { baseUrl: "https://www.youtube.com/api/timedtext?v=X&lang=en&kind=asr", languageCode: "en", kind: "asr", name: { simpleText: "English (auto-generated)" } },
  { baseUrl: "https://www.youtube.com/api/timedtext?v=X&lang=es", languageCode: "es", name: { runs: [{ text: "Spanish" }] } },
  { baseUrl: "https://www.youtube.com/api/timedtext?v=X&lang=en-GB", languageCode: "en-GB", name: { simpleText: "English (UK)" } },
];
const json3 = { events: [{ tStartMs: 0, dDurationMs: 1500, segs: [{ utf8: "Hello " }, { utf8: "world" }] }, { tStartMs: 1600 }, { tStartMs: 65000, dDurationMs: 900, segs: [{ utf8: "second\nline" }] }] };
const xml = `<transcript><text start="0.5" dur="1.2">Tom &amp;amp; Jerry &#39;hi&#39;</text><text start="3" dur="1">bye</text></transcript>`;

let scenario;
globalThis.fetch = async (url, opts = {}) => {
  url = String(url);
  const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
  if (url.includes("api.supadata.ai/v1/transcript")) {
    return json({
      content: [
        { text: "Generated transcript", offset: 0, duration: 2000 }
      ],
      lang: "en",
      availableLangs: ["en"]
    });
  }
  if (url.includes("youtubei/v1/player")) {
    if (scenario === "ratelimit") return new Response("", { status: 429 });
    if (scenario === "unavailable") return json({ playabilityStatus: { status: "ERROR" } });
    if (scenario === "nocaptions") return json({ playabilityStatus: { status: "OK" }, videoDetails: { title: "T" } });
    if (scenario === "login") return json({ playabilityStatus: { status: "LOGIN_REQUIRED" } });
    if (scenario === "hindiOnly" || scenario === "noTranslate") return json({ playabilityStatus: { status: "OK" }, videoDetails: { title: "Hindi video" }, captions: { playerCaptionsTracklistRenderer: { captionTracks: [{ baseUrl: "https://www.youtube.com/api/timedtext?v=X&lang=hi&kind=asr", languageCode: "hi", kind: "asr", name: { simpleText: "Hindi (auto-generated)" }, isTranslatable: true }] } } });
    if (scenario === "urduVideo") return json({ playabilityStatus: { status: "OK" }, videoDetails: { title: "پاکستان کا سب سے بڑا شہر", author: "Chan" }, captions: { playerCaptionsTracklistRenderer: { captionTracks: [{ baseUrl: "https://www.youtube.com/api/timedtext?v=X&lang=ur&kind=asr", languageCode: "ur", kind: "asr", name: { simpleText: "Urdu (auto-generated)" } }] } } });
    if (scenario === "private") return json({ playabilityStatus: { status: "LOGIN_REQUIRED", reason: "This video is private" } });
    if (scenario === "unicode") return json({ playabilityStatus: { status: "OK" }, videoDetails: { title: "اردو ویڈیو" }, captions: { playerCaptionsTracklistRenderer: { captionTracks: [{ baseUrl: "https://www.youtube.com/api/timedtext?v=X&lang=ur", languageCode: "ur", name: { simpleText: "Urdu" } }, { baseUrl: "https://www.youtube.com/api/timedtext?v=X&lang=hi&kind=asr", languageCode: "hi", kind: "asr", name: { simpleText: "Hindi (auto-generated)" } }] } } });
    return json({ playabilityStatus: { status: "OK" }, videoDetails: { title: "My Video", author: "Me" }, captions: { playerCaptionsTracklistRenderer: { captionTracks: tracks } } });
  }
  if (url.includes("/watch?v=")) return new Response("<html>no player</html>");
  if (url.includes("timedtext")) {
    if (scenario === "urduVideo") return json({ events: [{ tStartMs: 0, dDurationMs: 2000, segs: [{ utf8: "آپ کیسے ہیں؟" }] }, { tStartMs: 2000, dDurationMs: 2000, segs: [{ utf8: "میں نے کہا کہ یہ کام بہت مشکل ہے۔" }] }] });
    if (scenario === "hindiOnly" || scenario === "noTranslate") {
      if (url.includes("tlang=en")) return scenario === "noTranslate" ? new Response("") : json({ events: [{ tStartMs: 0, dDurationMs: 2000, segs: [{ utf8: "Hello world" }] }] });
      return json({ events: [{ tStartMs: 0, dDurationMs: 2000, segs: [{ utf8: "नमस्ते दुनिया" }] }] });
    }
    if (scenario === "unicode") return json({ events: [{ tStartMs: 0, dDurationMs: 2000, segs: [{ utf8: url.includes("lang=ur") ? "السلام علیکم" : "नमस्ते दुनिया" }] }] });
    if (scenario === "xml" && url.includes("fmt=json3")) return new Response("");
    if (url.includes("fmt=json3")) return json(json3);
    return new Response(xml);
  }
  throw new Error("unexpected " + url);
};

const run = async (name, fn) => {
  try { await fn(); console.log("PASS", name); } catch (e) { console.log("FAIL", name, e.message); process.exitCode = 1; }
};
const call = async (query) => {
  let status, body; const headers = {};
  const res = { setHeader: (k, v) => (headers[k] = v), status: (s) => ((status = s), res), json: (b) => ((body = b), res) };
  await handler({ method: "GET", query }, res);
  return { status, body, headers };
};

await run("prefers manual English (en-GB) over auto en? picks exact 'en' first", async () => {
  scenario = "ok";
  const d = await getTranscript("dQw4w9WgXcQ", "en");
  assert.equal(d.language, "en"); assert.equal(d.isAutoGenerated, true);
  assert.deepEqual(d.segments.map((s) => s.text), ["Hello world", "second line"]);
  assert.equal(d.segments[1].start, 65); assert.equal(d.title, "My Video");
  assert.equal(d.availableLanguages.length, 3);
});
await run("language selection es", async () => { scenario = "ok"; const d = await getTranscript("dQw4w9WgXcQ", "es"); assert.equal(d.languageName, "Spanish"); assert.equal(d.isAutoGenerated, false); });
await run("XML fallback when json3 empty, entities decoded", async () => {
  scenario = "xml"; const d = await getTranscript("dQw4w9WgXcQ", "en");
  assert.equal(d.segments[0].text, "Tom &amp; Jerry 'hi'".replace("&amp;", "&")); assert.equal(d.segments.length, 2);
});
await run("200 + cache header via handler", async () => { scenario = "ok"; const r = await call({ v: "https://youtu.be/dQw4w9WgXcQ" }); assert.equal(r.status, 200); assert.match(r.headers["Cache-Control"], /s-maxage=86400/); });
await run("400 invalid URL", async () => { const r = await call({ v: "https://vimeo.com/1" }); assert.equal(r.status, 400); });
await run("404 no captions", async () => { scenario = "nocaptions"; const r = await call({ v: "dQw4w9WgXcQ" }); assert.equal(r.status, 404); assert.match(r.body.error, /no captions/); });
await run("404 unavailable video", async () => { scenario = "unavailable"; const r = await call({ v: "dQw4w9WgXcQ" }); assert.equal(r.status, 404); assert.match(r.body.error, /unavailable/); });
await run("503 bot-check / login required", async () => { scenario = "login"; const r = await call({ v: "dQw4w9WgXcQ" }); assert.equal(r.status, 503); });
await run("Vercel uses Supadata when YouTube requires login", async () => {
  const previousVercel = process.env.VERCEL;
  const previousKey = process.env.SUPADATA_API_KEY;

  process.env.VERCEL = "1";
  process.env.SUPADATA_API_KEY = "test-key";
  scenario = "login";

  try {
    const d = await getTranscript("dQw4w9WgXcQ");

    assert.equal(d.language, "en");
    assert.equal(d.languageName, "English");
    assert.equal(d.segments[0].text, "Generated transcript");
    assert.equal(d.segments[0].start, 0);
    assert.equal(d.segments[0].duration, 2);
    assert.equal(d.isAutoGenerated, true);
  } finally {
    if (previousVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = previousVercel;

    if (previousKey === undefined) delete process.env.SUPADATA_API_KEY;
    else process.env.SUPADATA_API_KEY = previousKey;
  }
});
await run("503 rate limited", async () => { scenario = "ratelimit"; const r = await call({ v: "dQw4w9WgXcQ" }); assert.equal(r.status, 503); });
await run("405 on POST", async () => { let s; const res = { setHeader() {}, status: (x) => ((s = x), res), json: () => res }; await handler({ method: "POST", query: {} }, res); assert.equal(s, 405); });

await run("private video -> 404 with private message", async () => { scenario = "private"; const r = await call({ v: "dQw4w9WgXcQ" }); assert.equal(r.status, 404); assert.match(r.body.error, /private/); });
await run("Urdu + Hindi captions keep their text", async () => {
  scenario = "unicode";
  const ur = await getTranscript("dQw4w9WgXcQ", "ur-Arab"); assert.equal(ur.segments[0].text, "السلام علیکم"); assert.equal(ur.isAutoGenerated, false);
  const roman = await getTranscript("dQw4w9WgXcQ", "ur"); assert.equal(roman.segments[0].text, "Assalam alaikum");
  const hi = await getTranscript("dQw4w9WgXcQ", "hi"); assert.equal(hi.segments[0].text, "नमस्ते दुनिया"); assert.equal(hi.isAutoGenerated, true);
});
await run("successful API response passes the page's shape check", async () => { scenario = "ok"; const r = await call({ v: "dQw4w9WgXcQ" }); assert.equal(isTranscriptPayload(r.body), true); });

// ---- Frontend helpers (src/lib/youtube.js) ----
await run("URL formats", async () => {
  const id = "dQw4w9WgXcQ";
  for (const u of [
    `https://www.youtube.com/watch?v=${id}`, `https://youtu.be/${id}`, `https://www.youtube.com/shorts/${id}`,
    `https://www.youtube.com/embed/${id}`, `https://www.youtube.com/watch?v=${id}&list=PL123&t=42s`,
    `https://youtu.be/${id}?si=abc&t=10`, `https://m.youtube.com/watch?feature=share&v=${id}`,
    `https://www.youtube.com/live/${id}?si=x`, `youtube.com/watch?v=${id}`, id,
  ]) assert.equal(parseYouTubeId(u), id, u);
  for (const bad of ["", "hello", "https://vimeo.com/123", "https://www.youtube.com/watch?v=short", "https://evil.com/watch?v=dQw4w9WgXcQ", "https://www.youtube.com/@channel"])
    assert.equal(parseYouTubeId(bad), null, bad);
});
await run("shape check rejects the payloads that caused the .map() crash", async () => {
  for (const bad of [null, {}, { error: "x" }, { videoId: "a", segments: [] }, { videoId: "a" }, { videoId: "a", segments: [{ text: 1, start: 0 }] }, "export default function handler"])
    assert.equal(isTranscriptPayload(bad), false, JSON.stringify(bad));
  assert.equal(isTranscriptPayload({ videoId: "a", segments: [{ text: "hi", start: 0 }] }), true);
});
await run("SRT output is valid and non-overlapping", async () => {
  const srt = toSrt([{ start: 0, duration: 5, text: "one" }, { start: 3, duration: 1, text: "two" }, { start: 3661.25, duration: 0, text: "اردو" }]);
  const cues = srt.trim().split("\n\n");
  assert.equal(cues.length, 3);
  assert.equal(cues[0], "1\n00:00:00,000 --> 00:00:03,000\none");
  assert.equal(cues[1], "2\n00:00:03,000 --> 00:00:04,000\ntwo");
  assert.equal(cues[2], "3\n01:01:01,250 --> 01:01:03,250\nاردو");
  for (const c of cues) assert.match(c, /^\d+\n\d{2}:\d{2}:\d{2},\d{3} --> \d{2}:\d{2}:\d{2},\d{3}\n.+$/);
});
await run("download file names are safe and keep Unicode", async () => {
  assert.equal(transcriptFileName('A/B: "test"?', "abcDEF12345", "txt"), "A B test - transcript-abcDEF12345.txt");
  assert.equal(transcriptFileName("اردو ویڈیو", "abcDEF12345", "srt"), "اردو ویڈیو - transcript-abcDEF12345.srt");
  assert.equal(transcriptFileName("", "abcDEF12345", "txt"), "transcript-abcDEF12345.txt");
});

await run("English video → English by default", async () => {
  scenario = "ok";
  const d = await getTranscript("dQw4w9WgXcQ");
  assert.match(d.language, /^en/); assert.equal(d.translatedFrom, null); assert.equal(d.segments[0].text, "Hello world");
});
await run("Hindi video → Hindi by default (no translation)", async () => {
  scenario = "hindiOnly";
  const d = await getTranscript("dQw4w9WgXcQ");
  assert.equal(d.segments[0].text, "नमस्ते दुनिया"); assert.equal(d.language, "hi"); assert.equal(d.translatedFrom, null);
  assert.ok(d.availableLanguages.some((l) => l.code === "en" && l.translated)); // English translation offered in the dropdown
});
await run("Urdu video → Roman Urdu by default, title too", async () => {
  scenario = "urduVideo";
  const d = await getTranscript("dQw4w9WgXcQ");
  assert.deepEqual(d.segments.map((x) => x.text), ["Aap kaise hain?", "Main ne kaha keh yeh kaam bohat mushkil hai."]);
  assert.equal(d.title, "Pakistan ka sab se bara shehar");
  assert.equal(d.language, "ur"); assert.equal(d.languageName, "Roman Urdu"); assert.equal(d.script, "roman");
  const codes = d.availableLanguages.map((l) => l.code);
  assert.ok(codes.includes("ur") && codes.includes("ur-Arab") && codes.includes("en"));
  assert.equal(isTranscriptPayload(d), true);
});
await run("Urdu script on request (dropdown)", async () => {
  scenario = "urduVideo";
  const d = await getTranscript("dQw4w9WgXcQ", "ur-Arab");
  assert.equal(d.segments[0].text, "آپ کیسے ہیں؟"); assert.equal(d.title, "پاکستان کا سب سے بڑا شہر"); assert.equal(d.language, "ur-Arab");
});
await run("handler default is the video's own language", async () => {
  scenario = "urduVideo"; const r = await call({ v: "dQw4w9WgXcQ" });
  assert.equal(r.status, 200); assert.equal(r.body.segments[0].text, "Aap kaise hain?");
});
await run("English translation when chosen from the dropdown", async () => {
  scenario = "hindiOnly";
  const d = await getTranscript("dQw4w9WgXcQ", "en");
  assert.equal(d.segments[0].text, "Hello world"); assert.equal(d.language, "en");
  assert.deepEqual(d.translatedFrom, { code: "hi", name: "Hindi (auto-generated)" });
});
await run("if YouTube can't translate, the original is returned instead of an error", async () => {
  scenario = "noTranslate";
  const d = await getTranscript("dQw4w9WgXcQ", "en");
  assert.equal(d.segments[0].text, "नमस्ते दुनिया"); assert.equal(d.translatedFrom, null);
});
await run("Roman Urdu converter: common sentences", async () => {
  const cases = {
    "آپ کیسے ہیں؟": "Aap kaise hain?",
    "السلام علیکم دوستو، آج ہم بات کریں گے": "Assalam alaikum dosto, aaj hum baat karein ge",
    "پاکستان کا سب سے بڑا شہر کراچی ہے": "Pakistan ka sab se bara shehar Karachi hai",
    "مجھے نہیں پتا کہ وہ کب آئے گا": "Mujhe nahi pata keh woh kab aaye ga",
    "لڑکا اسکول جا رہا تھا": "Larka school ja raha tha",
    "Hello world": "Hello world",
    "۲۰۲۶ میں": "2026 main",
  };
  for (const [ur, ro] of Object.entries(cases)) assert.equal(toRomanUrdu(ur), ro, ur);
});
