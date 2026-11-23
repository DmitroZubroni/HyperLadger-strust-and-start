// Небольшой набор линейных иконок инлайн-SVG — без веб-шрифтов и CDN,
// чтобы интерфейс работал без интернета на площадке конкурса.
const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
};

export const IconMark = (p) => (
  <svg {...base} {...p}>
    <path d="M4 15 L11 4 L20 4 L13 15 Z" />
    <path d="M9 20 L13 15" />
  </svg>
);
export const IconGrid = (p) => (
  <svg {...base} {...p}><rect x="3" y="3" width="8" height="8" rx="1" /><rect x="13" y="3" width="8" height="8" rx="1" /><rect x="3" y="13" width="8" height="8" rx="1" /><rect x="13" y="13" width="8" height="8" rx="1" /></svg>
);
export const IconBox = (p) => (
  <svg {...base} {...p}><path d="M3 7l9-4 9 4-9 4-9-4z" /><path d="M3 7v10l9 4 9-4V7" /><path d="M12 11v10" /></svg>
);
export const IconTruck = (p) => (
  <svg {...base} {...p}><rect x="1" y="7" width="13" height="10" rx="1" /><path d="M14 10h4l4 3v4h-8" /><circle cx="6" cy="19" r="1.6" /><circle cx="17" cy="19" r="1.6" /></svg>
);
export const IconUsers = (p) => (
  <svg {...base} {...p}><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" /><circle cx="18" cy="9" r="2.4" /><path d="M15.5 14.3c2.6.4 4.5 2.6 4.5 5.7" /></svg>
);
export const IconFactory = (p) => (
  <svg {...base} {...p}><path d="M3 21V10l5 3V10l5 3V10l5 3v8z" /><path d="M3 21h18" /></svg>
);
export const IconWarn = (p) => (
  <svg {...base} {...p}><path d="M12 3l10 18H2z" /><path d="M12 10v4" /><circle cx="12" cy="17" r="0.6" fill="currentColor" /></svg>
);
export const IconCheck = (p) => (
  <svg {...base} {...p}><path d="M4 12l6 6 10-12" /></svg>
);
export const IconX = (p) => (
  <svg {...base} {...p}><path d="M5 5l14 14M19 5L5 19" /></svg>
);
export const IconPlus = (p) => (
  <svg {...base} {...p}><path d="M12 5v14M5 12h14" /></svg>
);
export const IconLogout = (p) => (
  <svg {...base} {...p}><path d="M9 21H4V3h5" /><path d="M15 16l5-4-5-4" /><path d="M20 12H9" /></svg>
);
export const IconChevron = (p) => (
  <svg {...base} {...p}><path d="M9 6l6 6-6 6" /></svg>
);
export const IconClock = (p) => (
  <svg {...base} {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
);
export const IconMap = (p) => (
  <svg {...base} {...p}><path d="M9 4l-6 2v14l6-2 6 2 6-2V4l-6 2-6-2z" /><path d="M9 4v14M15 6v14" /></svg>
);
export const IconEmpty = (p) => (
  <svg {...base} {...p}><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18" /><path d="M8 14h.01M12 14h4" /></svg>
);
