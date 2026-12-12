export type NamaIkon =
  | "beranda"
  | "jurnal"
  | "berhalangan"
  | "rekap"
  | "supervisi"
  | "dokumen"
  | "folder"
  | "jadwal"
  | "jam"
  | "piket"
  | "centang"
  | "pengaturan"
  | "slider"
  | "pengguna"
  | "tas"
  | "globe"
  | "tautan"
  | "impor"
  | "gembok"
  | "kunci"
  | "cari"
  | "piala"
  | "pesan"
  | "bintang";

export function Ikon({
  nama,
  className = "size-5 shrink-0",
  tema = "terang",
}: {
  nama: NamaIkon;
  className?: string;
  /** "terang" = garis gelap untuk latar putih/terang; "gelap" = garis putih bersih untuk sidebar ungu. */
  tema?: "terang" | "gelap";
}) {
  const gelap = tema === "gelap";
  const S = gelap ? "#FFFFFF" : "#2D3148";
  const kertas = gelap ? "rgba(255,255,255,0.22)" : "#FFFFFF";
  const garisIsi = gelap ? "rgba(255,255,255,0.75)" : "#94A0B8";

  const props = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: S,
    strokeWidth: 1.45,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className,
    "aria-hidden": true,
  };

  switch (nama) {
    case "beranda":
      return (
        <svg {...props}>
          <path d="M5 11.2V19.5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8.3" fill={kertas} />
          <path d="M2.8 11.8 12 3.8l9.2 8-1.7.3L12 5.7 4.5 12.1l-1.7-.3Z" fill="#4BE0CF" />
          <rect x="9.6" y="13.8" width="4.8" height="6.7" rx="1" fill="#FF7B73" />
        </svg>
      );
    case "jurnal":
      return (
        <svg {...props}>
          <rect x="3.5" y="3.8" width="13.5" height="16.4" rx="2.2" fill={kertas} />
          <path d="M6.8 8.3h5.4M6.8 11.8h4.2M6.8 15.3h5" stroke={garisIsi} strokeWidth="1.35" />
          <path d="m12.8 14.4 6.5-6.5 2.1 2.1-6.5 6.5-2.8.7.7-2.8Z" fill="#FFD05B" />
        </svg>
      );
    case "berhalangan":
      return (
        <svg {...props}>
          <path
            d="M12 20.4s-7.4-4.6-8.7-9.1C2.3 7.8 4.8 4.6 8 4.6c1.8 0 3.2 1 4 2.3.8-1.3 2.2-2.3 4-2.3 3.2 0 5.7 3.2 4.7 6.7-1.3 4.5-8.7 9.1-8.7 9.1Z"
            fill="#FF7B73"
          />
          <path d="M10.7 9.3h2.6v2.1h2.1v2.6h-2.1v2.1h-2.6V14H8.6v-2.6h2.1V9.3Z" fill="#FFFFFF" stroke={gelap ? "#FF7B73" : S} strokeWidth="1" />
        </svg>
      );
    case "rekap":
      return (
        <svg {...props}>
          <rect x="3.5" y="14.5" width="3.1" height="6" rx="1" fill="#5CE09B" />
          <rect x="8.1" y="11.8" width="3.1" height="8.7" rx="1" fill="#5CE09B" />
          <rect x="12.8" y="13.4" width="3.1" height="7.1" rx="1" fill="#5CE09B" />
          <rect x="17.4" y="9.8" width="3.1" height="10.7" rx="1" fill="#5CE09B" />
          <path d="m5 10.2 4.6-3.4 4.7 2.1 4.6-4.1" fill="none" />
          <circle cx="5" cy="10.2" r="1.4" fill="#FFD05B" />
          <circle cx="9.6" cy="6.8" r="1.4" fill="#FFD05B" />
          <circle cx="14.3" cy="8.9" r="1.4" fill="#FFD05B" />
          <circle cx="18.9" cy="4.8" r="1.4" fill="#FFD05B" />
        </svg>
      );
    case "supervisi":
      return (
        <svg {...props}>
          <path d="M2.5 12S6.3 6.5 12 6.5 21.5 12 21.5 12 17.7 17.5 12 17.5 2.5 12 2.5 12Z" fill={kertas} />
          <circle cx="12" cy="12" r="3.6" fill="#6CD0FF" />
          <circle cx="12" cy="12" r="1.5" fill={gelap ? "#2D3148" : "#2D3148"} stroke="none" />
        </svg>
      );
    case "dokumen":
      return (
        <svg {...props}>
          <rect x="4" y="3" width="11" height="14.5" rx="1.8" fill={gelap ? "rgba(255,255,255,0.14)" : "#E9EFFA"} />
          <path d="M8.5 6.5h8l3.5 3.5V20a1 1 0 0 1-1 1H9.5a1 1 0 0 1-1-1V6.5Z" fill={kertas} />
          <path d="M16.5 6.5V10H20" fill="#FFD05B" />
          <circle cx="15.3" cy="14.4" r="2.2" fill="#FF7B73" strokeWidth="1.1" />
          <path d="M11 10.5h3.4M11 17.6h6.4" stroke={garisIsi} strokeWidth="1.25" />
        </svg>
      );
    case "folder":
      return (
        <svg {...props}>
          <path
            d="M3 7.5V6a1.5 1.5 0 0 1 1.5-1.5h4.8l1.9 2h8.3A1.5 1.5 0 0 1 21 8v10a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18V7.5Z"
            fill="#FFD05B"
          />
          <path d="M3.5 16h17" stroke={gelap ? "rgba(255,255,255,0.65)" : "#E4AA34"} strokeWidth="1.2" />
        </svg>
      );
    case "jadwal":
      return (
        <svg {...props}>
          <rect x="3.5" y="5" width="17" height="15.5" rx="2.4" fill={kertas} />
          <path d="M3.5 9.6h17V7.4A2.4 2.4 0 0 0 18.1 5H5.9A2.4 2.4 0 0 0 3.5 7.4v2.2Z" fill="#FF7B73" />
          <path d="M8 3.2v3.2M16 3.2v3.2" strokeWidth="1.8" />
          <rect x="6.5" y="12.2" width="2.6" height="2.3" rx="0.5" fill="#6CD0FF" strokeWidth="1" />
          <rect x="10.7" y="12.2" width="2.6" height="2.3" rx="0.5" fill="#FFD05B" strokeWidth="1" />
          <rect x="14.9" y="12.2" width="2.6" height="2.3" rx="0.5" fill="#5CE09B" strokeWidth="1" />
          <rect x="6.5" y="16" width="2.6" height="2.3" rx="0.5" fill={kertas} strokeWidth="1" />
          <rect x="10.7" y="16" width="2.6" height="2.3" rx="0.5" fill="#6CD0FF" strokeWidth="1" />
        </svg>
      );
    case "jam":
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" fill={kertas} />
          <circle cx="12" cy="12" r="6.7" fill="#FFD05B" strokeWidth="1.15" />
          <path d="M12 8.2V12l2.6 2" stroke="#2D3148" />
        </svg>
      );
    case "piket":
      return (
        <svg {...props}>
          <circle cx="12" cy="12.5" r="8" fill={kertas} />
          <circle cx="12" cy="12.5" r="5.9" fill="#6CD0FF" strokeWidth="1.15" />
          <path d="M10.5 3h3M12 3v1.5" />
          <path d="m14.8 9.7-1.6 4.4-4.4 1.6 1.6-4.4 4.4-1.6Z" fill="#FF7B73" stroke="#2D3148" strokeWidth="1.1" />
        </svg>
      );
    case "centang":
      return (
        <svg {...props}>
          <path d="m4.2 12.6 5.1 5.1L19.8 7.2l-2.3-2.3-8.2 8.2-2.8-2.8-2.3 2.3Z" fill="#5CE09B" />
        </svg>
      );
    case "pengaturan":
      return (
        <svg {...props}>
          <path
            d="M10.3 3.2h3.4l.6 2.3a6.5 6.5 0 0 1 1.8.8l2.1-1.1 2.4 2.4-1.1 2.1c.3.6.6 1.2.8 1.8l2.3.6v3.4l-2.3.6a6.5 6.5 0 0 1-.8 1.8l1.1 2.1-2.4 2.4-2.1-1.1c-.6.3-1.2.6-1.8.8l-.6 2.3h-3.4l-.6-2.3a6.5 6.5 0 0 1-1.8-.8l-2.1 1.1-2.4-2.4 1.1-2.1a6.5 6.5 0 0 1-.8-1.8l-2.3-.6v-3.4l2.3-.6c.2-.6.5-1.2.8-1.8L3.4 7.6 5.8 5.2l2.1 1.1c.6-.3 1.2-.6 1.8-.8l.6-2.3Z"
            fill={gelap ? "#8BA3BA" : "#64748B"}
          />
          <circle cx="12" cy="12" r="3.4" fill="#FFFFFF" />
        </svg>
      );
    case "slider":
      return (
        <svg {...props}>
          <rect x="3.5" y="4" width="17" height="16" rx="2.4" fill={kertas} />
          <path d="M7 8.5h10M7 12h10M7 15.5h10" stroke={garisIsi} strokeWidth="1.4" />
          <circle cx="10" cy="8.5" r="1.9" fill="#5CE09B" />
          <circle cx="15" cy="12" r="1.9" fill="#FF7B73" />
          <circle cx="9.5" cy="15.5" r="1.9" fill="#FFD05B" />
        </svg>
      );
    case "pengguna":
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="8.8" fill="#FFD05B" />
          <circle cx="12" cy="9.4" r="2.7" fill="#475569" stroke={gelap ? "#2D3148" : S} />
          <path d="M7.2 17.5a5.2 5.2 0 0 1 9.6 0" fill="#475569" stroke={gelap ? "#2D3148" : S} />
        </svg>
      );
    case "tas":
      return (
        <svg {...props}>
          <path d="M9 6.5V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v1.5" stroke="#FF7B73" strokeWidth="1.8" />
          <rect x="3.5" y="6.8" width="17" height="13" rx="2.2" fill="#FFD05B" />
          <path d="M3.5 12h17" />
          <rect x="10.2" y="10.5" width="3.6" height="3" rx="0.6" fill="#FFFFFF" stroke="#2D3148" />
        </svg>
      );
    case "globe":
      return (
        <svg {...props}>
          <circle cx="12" cy="10.5" r="6.8" fill="#6CD0FF" />
          <ellipse cx="12" cy="10.5" rx="3.2" ry="6.8" fill="none" strokeWidth="1.2" />
          <path d="M5.5 10.5h13M6.8 7.5h10.4M6.8 13.5h10.4" strokeWidth="1.1" />
          <path d="M12 17.3V21M8.5 21h7" />
        </svg>
      );
    case "tautan":
      return (
        <svg {...props}>
          <path d="M10.2 13.8a3.8 3.8 0 0 0 5.4 0l3-3a3.8 3.8 0 1 0-5.4-5.4l-1.5 1.5" fill="none" stroke="#6CD0FF" strokeWidth="2.2" />
          <path d="M13.8 10.2a3.8 3.8 0 0 0-5.4 0l-3 3a3.8 3.8 0 1 0 5.4 5.4l1.5-1.5" fill="none" stroke={S} strokeWidth="1.9" />
        </svg>
      );
    case "impor":
      return (
        <svg {...props}>
          <path d="M7.2 16.2H6a3.8 3.8 0 0 1-.4-7.6A5.2 5.2 0 0 1 15.8 7.3a3.6 3.6 0 0 1 2.2 6.5" fill={kertas} />
          <path d="M12 10.5v9.3m0 0-3.1-3.1M12 19.8l3.1-3.1" stroke="#5CE09B" strokeWidth="2.2" />
        </svg>
      );
    case "gembok":
      return (
        <svg {...props}>
          <path d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7" stroke="#FFD05B" strokeWidth="2.2" />
          <rect x="5" y="10.5" width="14" height="10" rx="2.2" fill={kertas} />
          <circle cx="12" cy="15" r="1.4" fill={S} stroke="none" />
          <path d="M12 16v2" />
        </svg>
      );
    case "kunci":
      return (
        <svg {...props}>
          <circle cx="8.5" cy="9" r="4.5" fill="#FFD05B" />
          <circle cx="7.8" cy="8.3" r="1.2" fill="#FFFFFF" strokeWidth="1.1" />
          <path d="m12 12.2 8 8h-2.5v-2.2h-2.2v-2.2H13" fill="#FFD05B" />
        </svg>
      );
    case "cari":
      return (
        <svg {...props}>
          <circle cx="10.5" cy="10.5" r="6.5" fill="#6CD0FF" />
          <path d="m15.5 15.5 5 5" strokeWidth="2.2" />
        </svg>
      );
    case "piala":
      return (
        <svg {...props}>
          <path d="M7 5h10v5.5a5 5 0 0 1-10 0V5Z" fill="#FFD05B" />
          <path d="M7 6.5H4.2a1.8 1.8 0 0 0 0 3.6H7M17 6.5h2.8a1.8 1.8 0 0 1 0 3.6H17" />
          <path d="M12 15.5v3.5M8.5 19h7" stroke="#FF7B73" strokeWidth="2" />
        </svg>
      );
    case "pesan":
      return (
        <svg {...props}>
          <rect x="3.5" y="4.5" width="14" height="6" rx="3" fill="#6CD0FF" />
          <rect x="6.5" y="13" width="14" height="6" rx="3" fill="#5CE09B" />
        </svg>
      );
    case "bintang":
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="8.8" fill="#6CD0FF" />
          <path d="m12 6.8 1.6 3.3 3.6.5-2.6 2.5.6 3.6L12 15l-3.2 1.7.6-3.6-2.6-2.5 3.6-.5L12 6.8Z" fill="#FFFFFF" strokeWidth="1.2" />
        </svg>
      );
  }
}
