import { existsSync, readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const lock = JSON.parse(readFileSync("package-lock.json", "utf8")) as {
  packages: Record<string, { version: string }>;
};

function atLeast(version: string, minimum: string): boolean {
  return version.localeCompare(minimum, "en", { numeric: true }) >= 0;
}

describe("FOCOS-1: agentes del kit", () => {
  it("deja solo los verificadores, con el hook de solo lectura", () => {
    expect(readdirSync(".claude/agents").sort()).toEqual(["pr-reviewer.md", "seguridad.md"]);
    for (const file of readdirSync(".claude/agents")) {
      const frontMatter = readFileSync(`.claude/agents/${file}`, "utf8").split("---")[1];
      expect(frontMatter).toContain("PreToolUse");
      expect(frontMatter).toMatch(/command:.*solo-lectura\.sh/);
    }
    expect(existsSync(".claude/hooks/solo-lectura.sh")).toBe(true);
  });
});

describe("FOCOS-1: dependencias", () => {
  it.each([
    ["next", "15.5.31"],
    ["maplibre-gl", "5.24.1"],
    ["papaparse", "5.7.1"],
    ["zod", "4.6.6"],
  ])("%s tiene al menos la versión %s", (name, minimum) => {
    expect(atLeast(lock.packages[`node_modules/${name}`].version, minimum)).toBe(true);
  });
});
