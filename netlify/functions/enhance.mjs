// Sends one preview picture to Gemini and returns the enhanced version.
// Set these in Netlify (Site configuration > Environment variables), never in the code:
//   GEMINI_API_KEY      key from Google AI Studio
//   ENHANCE_PASSCODE    any phrase you choose; without it nobody can use your credit
//   GEMINI_IMAGE_MODEL  optional, to use a different image model
const env = (k) => globalThis.Netlify?.env.get(k) ?? process.env[k];
const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const PROMPT = `Turn this 3D render into a photorealistic studio portrait photograph.
Keep exactly the same camera angle, framing, head shape, pose and background colour.
Keep every braid: the same number, position, direction, thickness, length, colour, partings, coils and tie bands. Do not add, remove or restyle any hair.
Only improve realism: individual hair fibres, soft natural shading and shadows, and real skin texture with natural facial features.`;

export default async (req) => {
  if (req.method !== "POST") return reply(405, { error: "Use POST." });
  const key = env("GEMINI_API_KEY"), pass = env("ENHANCE_PASSCODE");
  if (!key || !pass) return reply(500, { error: "Set GEMINI_API_KEY and ENHANCE_PASSCODE in Netlify, then redeploy." });
  let body;
  try { body = await req.json(); } catch { return reply(400, { error: "Bad request." }); }
  if (body.passcode !== pass) return reply(401, { error: "Wrong passcode." });
  if (typeof body.image !== "string" || body.image.length > 5_000_000) return reply(400, { error: "Picture missing or too large." });
  const note = String(body.note || "").slice(0, 300);
  const models = env("GEMINI_IMAGE_MODEL") ? [env("GEMINI_IMAGE_MODEL")] : ["gemini-nano-banana-3", "gemini-3.1-flash-image"];
  const payload = JSON.stringify({
    contents: [{ parts: [{ text: PROMPT + (note ? `\nAlso: ${note}` : "") }, { inlineData: { mimeType: "image/jpeg", data: body.image } }] }],
    generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
  });
  let res, data;
  try {
    for (const model of models) {
      res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": key }, body: payload, signal: AbortSignal.timeout(55_000),
      });
      data = await res.json().catch(() => ({}));
      if (res.status !== 404) break;
    }
  } catch { return reply(504, { error: "Gemini took too long. Try again." }); }
  if (!res.ok) return reply(502, { error: `Gemini: ${data.error?.message || res.status}`.slice(0, 300) });
  const parts = data.candidates?.[0]?.content?.parts || [];
  const picture = parts.map((p) => p.inlineData || p.inline_data).find(Boolean);
  if (!picture) return reply(502, { error: (parts.find((p) => p.text)?.text || "Gemini returned no picture.").slice(0, 300) });
  return reply(200, { image: picture.data, type: picture.mimeType || picture.mime_type || "image/png" });
};

export const config = { path: "/api/enhance" };
