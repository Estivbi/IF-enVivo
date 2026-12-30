// Monta el asistente. La página funciona sin él.
import { App } from "./script.js";

const status = document.querySelector("#assistant-status");
const siteBase = new URL("./", import.meta.url).href;

try {
  const { boot } = await import("./runtime/index.js");
  const { engine } = await boot("#agent-app", {
    originUrl: siteBase,
    sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
  });
  const needsKey = !engine.mockLLM && !engine.publisherFundedLLM && (!engine.byokKey || engine.byokKey === "demo");
  status.textContent = needsKey ? App.page.text.needsKey : App.page.text.ready;
  const first = document.querySelector("#ns-msgs .ns-msg.bot");
  if (first && !needsKey) {
    first.textContent = App.page.text.greeting;
  }
} catch (error) {
  status.textContent = App.page.text.broken;
  console.error("Assistant startup failed", error);
}
