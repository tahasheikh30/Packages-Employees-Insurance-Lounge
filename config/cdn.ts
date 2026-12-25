/**
 * Where a production build loads its scripts, styles, fonts and pictures from. Unset means the site itself.
 * Only these public files go through the CDN: pages and /api/ stay on the site.
 */
export function assetBase(cdnUrl: string | undefined): string {
  const value = cdnUrl?.trim();
  if (!value) return "/";
  const url = new URL(value); // a value that is not an address stops the build
  if (url.protocol !== "https:" || url.search || url.hash) throw new Error(`CDN_URL must be a plain https address, not "${value}"`);
  return url.href.endsWith("/") ? url.href : `${url.href}/`;
}
