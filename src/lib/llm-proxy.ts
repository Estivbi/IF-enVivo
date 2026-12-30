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

// Solo texto y llamadas a herramientas: z.object descarta los demás campos.
const messageSchema = z.object({
  role: z.enum(["system", "user", "assistant", "tool"]),
  content: z.string().nullish(),
  name: z.string().optional(),
  tool_call_id: z.string().optional(),
  tool_calls: z
    .array(
      z.object({
        id: z.string(),
        type: z.literal("function"),
        function: z.object({ name: z.string(), arguments: z.string() }),
      }),
    )
    .optional(),
});

const bodySchema = z.object({
  messages: z.array(messageSchema).min(1).max(40),
  // Solo las herramientas de la red de FOCOS.
  tools: z
    .array(
      z.object({
        type: z.literal("function"),
        function: z.object({
          name: z.enum(["analista", "website_check_fires"]),
          description: z.string().optional(),
          parameters: z.record(z.string(), z.unknown()).optional(),
        }),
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
const UNAVAILABLE = `El asistente de la web no está disponible. / The site assistant is not available. ${OWN_KEY}`;
const TOO_LONG = "La conversación es demasiado larga: empieza una nueva. / The conversation is too long: start a new chat.";
const BUSY = `El asistente ha llegado a su límite gratuito. / The assistant has reached its free limit. ${OWN_KEY}`;

const tooBig = (text: string) => new TextEncoder().encode(text).length > MAX_BODY_BYTES;

/** Una conexión IPv6 suele tener un /64 entero: se cuenta como un solo visitante. */
function network(ip: string): string {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (mapped) return mapped[1];
  if (!ip.includes(":")) return ip;
  const [head, tail] = ip.split("::");
  const groups = head ? head.split(":") : [];
  if (tail !== undefined) {
    const end = tail ? tail.split(":") : [];
    groups.push(...Array(Math.max(0, 8 - groups.length - end.length)).fill("0"), ...end);
  }
  return `${groups.slice(0, 4).join(":")}::/64`;
}

function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host") ?? new URL(req.url).host;
  return !!origin && URL.canParse(origin) && new URL(origin).host === host;
}

export async function handleChat(req: Request, { env, limit, ip = "unknown", fetchFn = fetch }: Options) {
  if (!sameOrigin(req)) return refuse(403, "Origen no permitido. / Origin not allowed.");
  if (!env.LLM_API_KEY) return refuse(503, UNAVAILABLE);

  const model = env.LLM_MODEL || DEFAULT_MODEL;
  // gpt-oss razona antes de responder y ese razonamiento gasta tokens de salida.
  const effort = model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low" } : {};
  let body: string;
  try {
    const raw = await req.text();
    if (tooBig(raw)) return refuse(413, TOO_LONG);
    body = JSON.stringify({ ...bodySchema.parse(JSON.parse(raw)), model, ...effort, max_tokens: MAX_OUTPUT_TOKENS });
  } catch {
    return refuse(400, "Petición no válida. / Invalid request.");
  }
  // Se paga lo que se envía, que puede ocupar más que lo recibido (1e20 se escribe entero).
  if (tooBig(body)) return refuse(413, TOO_LONG);

  // Primero la IP: quien se pasa no consume el cupo diario de los demás.
  // El prefijo `day:` conserva el contador 24 h en la limpieza de rate-limit.ts.
  const visitor = network(ip);
  try {
    const allowed =
      (await limit(`llm:ip:${visitor}`, PER_IP_PER_MINUTE, 60_000)).allowed &&
      (await limit(`day:llm:${visitor}`, PER_IP_PER_DAY, 86_400_000)).allowed &&
      (await limit("day:llm:total", TOTAL_PER_DAY, 86_400_000)).allowed;
    if (!allowed) return refuse(429, BUSY);
  } catch {
    // Sin contador no se gasta. El error puede llevar la IP: no se registra.
    console.error("llm-proxy", "sin contador de peticiones");
    return refuse(503, UNAVAILABLE);
  }

  const upstream = await fetchFn(`${env.LLM_BASE_URL || DEFAULT_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.LLM_API_KEY}` },
    body,
    signal: AbortSignal.any([req.signal, AbortSignal.timeout(50_000)]),
  }).catch(() => null);

  if (!upstream?.ok) {
    // Solo el código: la respuesta del proveedor no se muestra ni se registra.
    console.error("llm-proxy", upstream?.status ?? "sin respuesta");
    return refuse(upstream?.status === 429 ? 429 : 502, `El asistente no puede responder ahora. / The assistant cannot answer right now. ${OWN_KEY}`);
  }
  return new Response(upstream.body, {
    headers: {
      "Content-Type": upstream.headers.get("Content-Type") ?? "text/event-stream",
      "Cache-Control": "no-store",
    },
  });
}
