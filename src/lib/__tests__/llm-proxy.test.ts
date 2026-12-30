import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { handleChat } from "../llm-proxy";

const env = { LLM_API_KEY: "secreta" };
const body = {
  model: "otro-modelo",
  messages: [{ role: "user", content: "hola" }],
  tools: [{ type: "function", function: { name: "analista" } }],
  stream: true,
  max_tokens: 999999,
  n: 8,
};

function request(payload: unknown = body, headers: Record<string, string> = {}) {
  return new Request("https://focos.test/api/llm/v1/chat/completions", {
    method: "POST",
    headers: { origin: "https://focos.test", authorization: "Bearer visitante", ...headers },
    body: typeof payload === "string" ? payload : JSON.stringify(payload),
  });
}

const allow = async () => ({ allowed: true, count: 1 });
const provider = () => vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => new Response("data: [DONE]\n\n"));

describe("FOCOS-5: proxy del modelo", () => {
  it("fija modelo, clave y límite de salida", async () => {
    const fetchFn = provider();
    const response = await handleChat(request(), { env, limit: allow, fetchFn });
    expect(response.status).toBe(200);
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe("https://ai-gateway.vercel.sh/v1/chat/completions");
    expect(new Headers(init.headers).get("authorization")).toBe("Bearer secreta");
    const sent = JSON.parse(String(init.body));
    expect(sent.model).toBe("openai/gpt-oss-120b");
    expect(sent.max_tokens).toBe(1024);
    expect(sent.n).toBeUndefined();
    expect(sent.reasoning_effort).toBe("low");
  });

  it.each([
    ["no es JSON", "hola", 400],
    ["sin mensajes", { messages: [] }, 400],
    ["herramienta ajena", { ...body, tools: [{ type: "function", function: { name: "borrar" } }] }, 400],
    ["demasiado grande", { ...body, messages: [{ role: "user", content: "a".repeat(70_000) }] }, 413],
  ])("rechaza si %s", async (_name, payload, status) => {
    const fetchFn = provider();
    const response = await handleChat(request(payload), { env, limit: allow, fetchFn });
    expect(response.status).toBe(status);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("rechaza otro origen", async () => {
    const fetchFn = provider();
    const response = await handleChat(request(body, { origin: "https://ajeno.test" }), { env, limit: allow, fetchFn });
    expect(response.status).toBe(403);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("limita por IP y por día", async () => {
    const calls: unknown[][] = [];
    const limit = async (...args: unknown[]) => {
      calls.push(args);
      return { allowed: !String(args[0]).startsWith("day:llm:total"), count: 501 };
    };
    const response = await handleChat(request(), { env, limit, fetchFn: provider() });
    expect(response.status).toBe(429);
    expect(response.headers.get("content-type")).toContain("text/plain");
    expect(calls[0].slice(1)).toEqual([20, 60_000]);
    expect(calls[1].slice(1)).toEqual([40, 86_400_000]);
    expect(calls[2]).toEqual(["day:llm:total", 500, 86_400_000]);
  });

  it("los contadores diarios llevan el prefijo que los salva de la limpieza por hora", async () => {
    const daily: string[] = [];
    const limit = async (key: string, _max: number, windowMs: number) => {
      if (windowMs === 86_400_000) daily.push(key);
      return { allowed: true };
    };
    await handleChat(request(), { env, limit, ip: "192.0.2.1", fetchFn: provider() });
    expect(daily).toEqual(["day:llm:192.0.2.1", "day:llm:total"]);
  });

  it("una IP limitada no gasta el cupo de los demás", async () => {
    const keys: string[] = [];
    const limit = async (key: string) => {
      keys.push(key);
      return { allowed: false, count: 21 };
    };
    const response = await handleChat(request(), { env, limit, ip: "1.2.3.4", fetchFn: provider() });
    expect(response.status).toBe(429);
    expect(keys).toEqual(["llm:ip:1.2.3.4"]);
  });

  it("sin clave del servidor responde 503", async () => {
    const response = await handleChat(request(), { env: {}, limit: allow, fetchFn: provider() });
    expect(response.status).toBe(503);
  });

  it("no enseña el error del proveedor", async () => {
    const fetchFn = vi.fn(async () => new Response("clave secreta inválida", { status: 401 }));
    const response = await handleChat(request(), { env, limit: allow, fetchFn });
    expect(response.status).toBe(502);
    expect(await response.text()).not.toContain("secreta");
  });

  it("el aviso de privacidad nombra al proveedor actual", () => {
    const script = readFileSync("public/agentes/script.js", "utf8");
    expect(script.match(/Vercel AI Gateway/g)).toHaveLength(2);
    expect(script).not.toContain("Groq");
  });

  it("el manifiesto declara que la web paga el modelo", () => {
    const { llm_router } = JSON.parse(readFileSync("public/agentes/agent-manifest.json", "utf8"));
    expect(llm_router.publisher_funded).toBe(true);
    expect(llm_router.base_url).toBe("/api/llm/v1");
  });
});
