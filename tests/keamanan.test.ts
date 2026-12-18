import { describe, expect, it } from "vitest";
import { ambilIpKlien } from "@/server/ip";
import config from "../next.config";

describe("Audit keamanan: IP klien tepercaya & header CSP", () => {
  it("X-Real-IP (ditimpa Caddy) diprioritaskan dibanding X-Forwarded-For palsu", () => {
    const h = new Headers({ "x-real-ip": "203.0.113.9", "x-forwarded-for": "1.2.3.4, 203.0.113.9" });
    expect(ambilIpKlien(h)).toBe("203.0.113.9");
  });

  it("tanpa X-Real-IP memakai elemen TERAKHIR X-Forwarded-For, bukan elemen pertama dari klien", () => {
    const h = new Headers({ "x-forwarded-for": "6.6.6.6, 7.7.7.7, 198.51.100.4" });
    expect(ambilIpKlien(h)).toBe("198.51.100.4");
  });

  it("tanpa header proxy mengembalikan null", () => {
    expect(ambilIpKlien(new Headers())).toBeNull();
  });

  it("next.config memasang CSP ketat (tanpa sumber eksternal, frame-ancestors none, object-src none)", async () => {
    const aturan = await config.headers!();
    const nilai = aturan[0].headers.find((x) => x.key === "Content-Security-Policy")?.value ?? "";
    expect(nilai).toContain("default-src 'self'");
    expect(nilai).toContain("frame-ancestors 'none'");
    expect(nilai).toContain("object-src 'none'");
    expect(nilai).toContain("img-src 'self' data: blob:");
    expect(nilai).not.toMatch(/https?:\/\//);
  });
});
