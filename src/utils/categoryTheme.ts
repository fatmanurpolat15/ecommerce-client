export interface CategoryTheme {
  gradient: string;
  accent: string;
  glow: string;
}

const CATEGORY_THEMES: Record<string, CategoryTheme> = {
  bilgisayar: {
    gradient: "from-blue-500 via-blue-600 to-sky-700",
    accent: "text-blue-400",
    glow: "group-hover:shadow-blue-500/25",
  },
  telefon: {
    gradient: "from-sky-500 via-cyan-600 to-blue-700",
    accent: "text-cyan-400",
    glow: "group-hover:shadow-cyan-500/25",
  },
  kulaklık: {
    gradient: "from-indigo-500 via-blue-600 to-sky-700",
    accent: "text-indigo-400",
    glow: "group-hover:shadow-indigo-500/25",
  },
  klavye: {
    gradient: "from-blue-400 via-sky-500 to-cyan-600",
    accent: "text-sky-400",
    glow: "group-hover:shadow-sky-500/25",
  },
  mouse: {
    gradient: "from-sky-600 via-blue-700 to-slate-900",
    accent: "text-sky-300",
    glow: "group-hover:shadow-sky-600/25",
  },
};

const FALLBACK_THEME: CategoryTheme = {
  gradient: "from-slate-500 via-slate-600 to-slate-800",
  accent: "text-slate-300",
  glow: "group-hover:shadow-slate-500/25",
};

export function themeFor(categoryName: string): CategoryTheme {
  return (
    CATEGORY_THEMES[categoryName.trim().toLocaleLowerCase("tr")] ?? FALLBACK_THEME
  );
}
