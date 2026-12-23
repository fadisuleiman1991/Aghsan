/** Public version, independent of the hosting revision and the native shell. */
export const appVersion = "3.6.37";
export const appBuildId = process.env.NEXT_PUBLIC_AGHSAN_BUILD_ID || "development";

export function releaseLabel(value: unknown): string | undefined {
  return typeof value === "string" && /^\d+\.\d+\.\d+$/.test(value) ? value : undefined;
}
