export type Theme = "light" | "dark";
export const THEME_STORAGE_KEY = "logic-one:theme";

/** Inline script run before paint so the stored theme applies without a flash. */
export const THEME_BOOT_SCRIPT = `try{var t=JSON.parse(localStorage.getItem("${THEME_STORAGE_KEY}")||"{}").state;if(t&&t.theme==="dark")document.documentElement.classList.add("dark")}catch(e){}`;
