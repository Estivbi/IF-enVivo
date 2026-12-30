import { z } from "zod";

// Modelo por defecto de /agentes: la web paga la llamada y la clave no sale del servidor.
const MAX_BODY_BYTES = 64 * 1024;
// La web paga por token: tope de salida por petición.
const MAX_OUTPUT_TOKENS = 1024;
const PER_IP_PER_MINUTE = 20;
const PER_IP_PER_DAY = 40;
const TOTAL_PER_DAY = 500;
const DEFAULT_BASE_URL = "https://ai-gateway.vercel.sh/v1";
const DEFAULT_MODEL = "openai/gpt-oss-120b";

const bodySchema = z.object({
  messages: z.array(z.looseObject({ role: z.enum(["system", "user", "assistant", "tool"]) })).min(1).max(40),
  // Solo las herramientas de la red de FOCOS.
  tools: z
    .array(
      z.looseObject({
        type: z.literal("function"),
        function: z.looseObject({ name: z.enum(["analista", "website_check_fires"]) }),
      }),
    )
    .max(2)
    .optional(),
  tool_choice: z.literal("auto").optional(),
  stream: z.boolean().optional(),
});

type Env = Record<string, string | undefined>;
type Limit = (key: string, max: number, windowMs: number) => Promise<{ allowed: boolean }>;

interface Options {
  env: Env;
  limit: Limit;
  ip?: string;
  fetchFn?: (url: string, init: RequestInit) => Promise<Response>;
}

// El runtime muestra al visitante los errores en text/plain tal cual.
function refuse(status: number, message: string): Response {
  return new Response(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

const OWN_KEY = "Puedes usar tu propia clave en los ajustes del modelo. / You can add your own key in the model settings.";

function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host") ?? new URL(req.url).host;
  return !!origin && URL.canParse(origin) && new URL(origin).host === host;
}

export async function handleChat(req: Request, { env, limit, ip = "unknown", fetchFn = fetch }: Options) {
  if (!sameOrigin(req)) return refuse(403, "Origen no permitido. / Origin not allowed.");
  if (!env.LLM_API_KEY) return refuse(503, `El asistente de la web no está disponible. ${OWN_KEY}`);

  const raw = await req.text();
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) {
    return refuse(413, "La conversación es demasiado larga: empieza una nueva. / Start a new chat.");
  }
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return refuse(400, "Petición no válida. / Invalid request.");
  }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) return refuse(400, "Petición no válida. / Invalid request.");

  // Primero la IP: quien se pasa no consume el cupo diario de los demás.
  // El prefijo `day:` conserva el contador 24 h en la limpieza de rate-limit.ts.
  const busy = `El asistente ha llegado a su límite gratuito. ${OWN_KEY}`;
  if (!(await limit(`llm:ip:${ip}`, PER_IP_PER_MINUTE, 60_000)).allowed) return refuse(429, busy);
  if (!(await limit(`day:llm:${ip}`, PER_IP_PER_DAY, 86_400_000)).allowed) return refuse(429, busy);
  if (!(await limit("day:llm:total", TOTAL_PER_DAY, 86_400_000)).allowed) return refuse(429, busy);

  const model = env.LLM_MODEL || DEFAULT_MODEL;
  // gpt-oss razona antes de responder y ese razonamiento gasta tokens de salida.
  const effort = model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low" } : {};

  const upstream = await fetchFn(`${env.LLM_BASE_URL || DEFAULT_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.LLM_API_KEY}` },
    body: JSON.stringify({ ...parsed.data, model, ...effort, max_tokens: MAX_OUTPUT_TOKENS }),
    signal: AbortSignal.timeout(60_000),
  }).catch(() => null);

  if (!upstream?.ok) {
    // Solo el código: la respuesta del proveedor no se muestra ni se registra.
    console.error("llm-proxy", upstream?.status ?? "sin respuesta");
    return refuse(upstream?.status === 429 ? 429 : 502, `El asistente no puede responder ahora. ${OWN_KEY}`);
  }
  return new Response(upstream.body, {
    headers: {
      "Content-Type": upstream.headers.get("Content-Type") ?? "text/event-stream",
      "Cache-Control": "no-store",
    },
  });
}
