import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchFirmsHotspots } from "../firms";

const HEADER = "latitude,longitude,brightness,confidence,acq_date,acq_time,frp";
const respond = (body: string, status = 200) =>
  vi.stubGlobal("fetch", vi.fn(async () => new Response(body, { status })));

afterEach(() => vi.unstubAllGlobals());

describe("FOCOS-7: descarga de FIRMS", () => {
  it("pide el mundo entero o solo España", async () => {
    respond(`${HEADER}\n-33.9,151.2,320,h,2026-12-28,0130,4`);
    await fetchFirmsHotspots("clave", "world");
    await fetchFirmsHotspots("clave", "es");
    const urls = vi.mocked(fetch).mock.calls.map(([url]) => String(url));
    expect(urls[0]).toContain("/-180,-90,180,90/");
    expect(urls[1]).toContain("/-18.3,27.5,4.4,43.9/");
  });

  it("falla si responde un error o un texto que no son datos, sin enseñar la clave", async () => {
    respond("Invalid MAP_KEY.");
    await expect(fetchFirmsHotspots("clave-secreta", "world")).rejects.toThrow(/^(?!.*clave-secreta)/);
    respond("", 503);
    await expect(fetchFirmsHotspots("clave-secreta", "world")).rejects.toThrow("503");
  });

  it("falla si el mundo entero llega vacío", async () => {
    respond(HEADER);
    await expect(fetchFirmsHotspots("clave", "world")).rejects.toThrow();
    await expect(fetchFirmsHotspots("clave", "es")).resolves.toEqual([]);
  });
});
