// Monta el asistente. La página funciona sin él.
const status = document.querySelector("#assistant-status");
const siteBase = new URL("./", import.meta.url).href;

try {
  const { boot } = await import("./runtime/index.js");
  const { engine } = await boot("#agent-app", {
    originUrl: siteBase,
    sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
  });
  const needsKey = !engine.mockLLM && !engine.publisherFundedLLM && (!engine.byokKey || engine.byokKey === "demo");
  status.textContent = needsKey ? "Add your AI provider key in the model settings below." : "Assistant ready.";
} catch (error) {
  status.textContent = "The assistant could not load. You can still use the page.";
  console.error("Assistant startup failed", error);
}
