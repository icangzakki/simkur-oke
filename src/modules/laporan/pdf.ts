import { existsSync } from "node:fs";
import type { OrientasiKertas, UkuranKertas } from "@prisma/client";
import { chromium, type Browser } from "playwright-core";
import type { MarginMm } from "./pengaturan";

const MAKS_SERENTAK = Math.max(1, Number(process.env.LAPORAN_MAX_CONCURRENT ?? "2"));
const TIMEOUT_MS = Math.max(10_000, Number(process.env.LAPORAN_TIMEOUT_MS ?? "45000"));
const IDLE_TUTUP_MS = 60_000;

let browserAktif: Browser | null = null;
let browserPromise: Promise<Browser> | null = null;
let timerIdle: ReturnType<typeof setTimeout> | null = null;
let berjalan = 0;
const antrean: (() => void)[] = [];

function cariChromium(): string {
  const kandidat = [
    process.env.CHROMIUM_PATH,
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/google-chrome",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
  ].filter(Boolean) as string[];

  for (const p of kandidat) {
    if (existsSync(p)) return p;
  }
  throw new Error(
    "Browser Chromium tidak ditemukan untuk merender PDF. Atur CHROMIUM_PATH di .env atau pasang paket chromium.",
  );
}

async function ambilSlot(): Promise<void> {
  if (berjalan < MAKS_SERENTAK) {
    berjalan++;
    return;
  }
  await new Promise<void>((resolve) => antrean.push(resolve));
  berjalan++;
}

function lepasSlot() {
  berjalan = Math.max(0, berjalan - 1);
  const lanjut = antrean.shift();
  if (lanjut) lanjut();
  else jadwalkanTutupIdle();
}

function jadwalkanTutupIdle() {
  if (timerIdle) clearTimeout(timerIdle);
  timerIdle = setTimeout(async () => {
    if (berjalan === 0 && browserAktif) {
      const b = browserAktif;
      browserAktif = null;
      browserPromise = null;
      await b.close().catch(() => {});
    }
  }, IDLE_TUTUP_MS);
  timerIdle.unref?.();
}

async function dapatkanBrowser(): Promise<Browser> {
  if (timerIdle) {
    clearTimeout(timerIdle);
    timerIdle = null;
  }
  if (browserAktif && browserAktif.isConnected()) return browserAktif;
  if (!browserPromise) {
    const executablePath = cariChromium();
    browserPromise = chromium
      .launch({
        executablePath,
        headless: true,
        args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
      })
      .then((b) => {
        browserAktif = b;
        b.on("disconnected", () => {
          browserAktif = null;
          browserPromise = null;
        });
        return b;
      })
      .catch((err) => {
        browserPromise = null;
        throw err;
      });
  }
  return browserPromise;
}

export async function tutupBrowserPdf() {
  if (timerIdle) clearTimeout(timerIdle);
  if (browserAktif) {
    const b = browserAktif;
    browserAktif = null;
    browserPromise = null;
    await b.close().catch(() => {});
  }
}

export async function renderHtmlKePdf(params: {
  html: string;
  judulFooter: string;
  waktuCetak: string;
  ukuranKertas: UkuranKertas;
  orientasi: OrientasiKertas;
  marginMm: MarginMm;
}): Promise<Buffer> {
  await ambilSlot();
  try {
    const browser = await dapatkanBrowser();
    const context = await browser.newContext({ javaScriptEnabled: false });
    try {
      const page = await context.newPage();
      page.setDefaultTimeout(TIMEOUT_MS);
      await page.setContent(params.html, { waitUntil: "load", timeout: TIMEOUT_MS });

      // Dimensi kertas: A4 = 210x297mm, F4 (Folio Indonesia) = 215x330mm
      const landscape = params.orientasi === "LANDSCAPE";
      const dimensi =
        params.ukuranKertas === "F4"
          ? { width: landscape ? "330mm" : "215mm", height: landscape ? "215mm" : "330mm" }
          : { format: "A4" as const, landscape };

      const escFooter = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      const footerTemplate = `
        <div style="width:100%;font-size:8px;color:#555;padding:0 ${params.marginMm.kanan}mm 0 ${params.marginMm.kiri}mm;display:flex;justify-content:space-between;font-family:'Liberation Sans',Arial,sans-serif;">
          <span>${escFooter(params.judulFooter)}</span>
          <span>Dicetak: ${escFooter(params.waktuCetak)} &nbsp;|&nbsp; Hal. <span class="pageNumber"></span> / <span class="totalPages"></span></span>
        </div>
      `;

      let timerTimeout: ReturnType<typeof setTimeout> | null = null;
      const pdfBytes = await Promise.race([
        page.pdf({
          ...dimensi,
          printBackground: true,
          displayHeaderFooter: true,
          headerTemplate: "<div></div>",
          footerTemplate,
          margin: {
            top: `${params.marginMm.atas}mm`,
            bottom: `${Math.max(14, params.marginMm.bawah)}mm`,
            left: `${params.marginMm.kiri}mm`,
            right: `${params.marginMm.kanan}mm`,
          },
        }),
        new Promise<never>((_, reject) => {
          timerTimeout = setTimeout(() => reject(new Error("Waktu pembuatan PDF habis. Coba perkecil filter periode.")), TIMEOUT_MS);
        }),
      ]).finally(() => {
        if (timerTimeout) clearTimeout(timerTimeout);
      });
      return Buffer.from(pdfBytes);
    } finally {
      await context.close().catch(() => {});
    }
  } finally {
    lepasSlot();
  }
}
