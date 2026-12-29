export const THEME_STORAGE_KEY = "ustayosh_theme_v1";

export type ThemePreference = "system" | "warm" | "dark";
export type ResolvedTheme = "warm" | "dark";

export const THEME_PREFERENCES: ReadonlyArray<ThemePreference> = ["system", "warm", "dark"];

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === "system" || value === "warm" || value === "dark";
}

export function resolveTheme(
  preference: ThemePreference,
  prefersDark: boolean,
): ResolvedTheme {
  if (preference === "system") return prefersDark ? "dark" : "warm";
  return preference;
}

/**
 * Runs in <head> before first paint so the stored theme is applied with no flash.
 * Always resolves to a concrete data-theme value; CSS also keeps a system dark
 * fallback for `:root:not([data-theme])` when scripting is unavailable.
 */
export const THEME_BOOTSTRAP_SCRIPT = `(function(){try{var k=${JSON.stringify(
  THEME_STORAGE_KEY,
)};var p=localStorage.getItem(k);if(p!=="warm"&&p!=="dark"&&p!=="system")p="system";var t=p;if(p==="system"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"warm";}document.documentElement.setAttribute("data-theme",t);document.documentElement.setAttribute("data-theme-pref",p);}catch(e){}})();`;
