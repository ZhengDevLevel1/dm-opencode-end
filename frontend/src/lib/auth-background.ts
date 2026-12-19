/** 登录页渐变光晕，与 globals.css 中页面背景的渐变保持一致。 */
export const AUTH_GRADIENT_BACKGROUND = [
  "radial-gradient(78% 70% at 100% 0%, color-mix(in oklab, var(--primary) 34%, transparent), transparent 72%)",
  "radial-gradient(66% 60% at 0% 100%, color-mix(in oklab, var(--primary) 28%, transparent), transparent 72%)",
].join(", ");

/** 登录页纯色模式的品牌环境光，供登录页与实际效果预览共用。 */
export const AUTH_AMBIENT_BACKGROUND =
  "radial-gradient(120% 120% at 10% 0%, color-mix(in oklab, var(--flower-rose) 14%, transparent), transparent 55%), radial-gradient(100% 100% at 100% 100%, color-mix(in oklab, var(--flower-leaf) 13%, transparent), transparent 58%), linear-gradient(160deg, color-mix(in oklab, var(--primary) 5%, var(--background)), var(--background))";

/** 动态场景背景的静态目录（相对站点部署根路径）。 */
export const AUTH_ANIMATED_BACKGROUND_BASE = `${import.meta.env.BASE_URL}auth-backgrounds/nomadic-tribe/`;
export const AUTH_ANIMATED_BACKGROUND_SRC = `${AUTH_ANIMATED_BACKGROUND_BASE}index.html`;
export const AUTH_ANIMATED_BACKGROUND_POSTER = `${AUTH_ANIMATED_BACKGROUND_BASE}poster.jpg`;
