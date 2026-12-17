import { ICONS } from "./iconPaths";
import { SAFE_PATH, useCustomIcons } from "./customIcons";

export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const custom = useCustomIcons()[name];
  const html = ICONS[name] ?? (custom && SAFE_PATH.test(custom) ? `<path d="${custom}"/>` : "");
  return (
    <svg className="ic" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: html }} />
  );
}
