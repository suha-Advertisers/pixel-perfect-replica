/** حسابات المعلنين التي بلا أي رابط (اسم فقط): تُعرض للتحديد والحذف الجماعي. */
export const LINK_COLUMNS = [
  "profile_url",
  "instagram_url",
  "snapchat_url",
  "tiktok_url",
  "youtube_url",
  "x_url",
] as const;

export type LinklessRow = { id: string; full_name?: string | null; [key: string]: unknown };

/** هل للصف رابط واحد على الأقل؟ (النص الفارغ أو المسافات لا يُحسب رابطًا) */
export function hasAnyLink(row: Record<string, unknown>): boolean {
  return LINK_COLUMNS.some((k) => String(row[k] ?? "").trim() !== "");
}

/** الصفوف التي بلا أي رابط. */
export function findLinkless<T extends Record<string, unknown>>(rows: T[]): T[] {
  return rows.filter((r) => !hasAnyLink(r));
}

/** تقسيم لدفعات (طلبات Supabase بـ in() لا تحتمل مئات المعرفات). */
export function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}
