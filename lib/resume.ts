/**
 * The same file, but saved rather than opened. The CV lives in Supabase
 * Storage on another address, where the HTML download attribute is ignored;
 * Storage sends it as a download when asked with ?download=<file name>.
 */
export function downloadUrl(url: string): string {
  if (!url.includes("/storage/v1/object/public/")) return url;
  const separator = url.includes("?") ? "&" : "?";
  return `${url}${separator}download=Abdul_Rafay_Khan_CV.pdf`;
}
