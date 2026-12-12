import { get, put } from "@vercel/blob";

const PROFILE_PREFIX = "profiles/";
const MAX_BODY_BYTES = 512 * 1024;

export function normalizeUserKey(raw) {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim().slice(0, 24);
  if (!trimmed) return "";
  const slug = trimmed
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9_-]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");
  if (!slug || slug === "player") return "";
  return slug;
}

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") return JSON.parse(req.body);
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > MAX_BODY_BYTES) throw new Error("Payload muito grande.");
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString("utf8");
  return text ? JSON.parse(text) : {};
}

async function streamToText(stream) {
  const reader = stream.getReader();
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BODY_BYTES) throw new Error("Save excedeu o limite.");
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks).toString("utf8");
}

export default async function handler(req, res) {
  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.VERCEL_OIDC_TOKEN) {
    return sendJson(res, 503, { error: "Cloud storage unavailable" });
  }

  try {
    const url = new URL(req.url || "/api/profile", "https://localhost");

    if (req.method === "GET") {
      const user = url.searchParams.get("user") || "";
      const slug = normalizeUserKey(user);
      if (!slug) {
        return sendJson(res, 400, { exists: false, error: "Usuário inválido ou padrão." });
      }
      const pathname = `${PROFILE_PREFIX}${slug}.json`;
      const result = await get(pathname, { access: "public", useCache: false });
      if (!result || result.statusCode !== 200 || !result.stream) {
        return sendJson(res, 404, { exists: false });
      }
      const rawText = await streamToText(result.stream);
      const parsed = JSON.parse(rawText);
      return sendJson(res, 200, {
        exists: true,
        slug,
        profile: parsed,
      });
    }

    if (req.method === "POST" || req.method === "PUT") {
      const body = await readJsonBody(req);
      const user = body?.user || body?.profile?.name || "";
      const slug = normalizeUserKey(user);
      if (!slug) {
        return sendJson(res, 400, { ok: false, error: "Defina um nome de usuário personalizado." });
      }
      const profile = body?.profile;
      if (!profile || typeof profile !== "object" || profile.saveVersion !== 1) {
        return sendJson(res, 400, { ok: false, error: "Estrutura de save inválida." });
      }
      const updatedAt = Date.now();
      const stored = { ...profile, updatedAt };
      const jsonStr = JSON.stringify(stored);
      if (Buffer.byteLength(jsonStr, "utf8") > MAX_BODY_BYTES) {
        return sendJson(res, 413, { ok: false, error: "Save excedeu o tamanho máximo." });
      }
      const pathname = `${PROFILE_PREFIX}${slug}.json`;
      await put(pathname, jsonStr, {
        access: "public",
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: "application/json",
        cacheControlMaxAge: 60,
      });
      return sendJson(res, 200, { ok: true, slug, updatedAt });
    }

    return sendJson(res, 405, { error: "Método não permitido." });
  } catch (err) {
    return sendJson(res, 500, { error: err?.message || "Erro interno no servidor." });
  }
}
