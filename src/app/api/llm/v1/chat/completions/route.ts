import { handleChat } from "@/lib/llm-proxy";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";

export const maxDuration = 60;

export async function POST(req: Request) {
  return handleChat(req, { env: process.env, limit: checkRateLimit, ip: clientIp(req) });
}
