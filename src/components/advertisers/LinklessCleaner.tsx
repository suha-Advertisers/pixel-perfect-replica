import { Trash2 } from "lucide-react";
import { useCallback, useState } from "react";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { LINK_COLUMNS, chunk, findLinkless } from "@/lib/linkless";

const db = supabase as any;
const PAGE = 1000;
const COLUMNS = ["id", "full_name", "username", "region_slug", "city", "created_at", ...LINK_COLUMNS].join(",");

type Row = { id: string; full_name: string | null; username?: string | null; region_slug?: string | null; city?: string | null };

/** لوحة: عرض الحسابات التي لا رابط لها (اسم فقط) وتحديدها وحذفها دفعة واحدة (إلى سلة المحذوفات، قابلة للاستعادة). */
export function LinklessCleaner({ onDeleted }: { onDeleted?: () => void }) {
  const { can } = useAuth();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setMessage("");
    try {
      const all: any[] = [];
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await db
          .from("advertisers")
          .select(COLUMNS)
          .is("deleted_at", null)
          .order("created_at", { ascending: false })
          .range(from, from + PAGE - 1);
        if (error) throw error;
        all.push(...(data ?? []));
        if (!data || data.length < PAGE) break;
      }
      setRows(findLinkless(all) as Row[]);
      setSelected(new Set());
    } catch (e: any) {
      setMessage("تعذّر التحميل: " + (e?.message ?? "خطأ غير معروف"));
    } finally {
      setLoading(false);
    }
  }, []);

  if (!can("advertisers.edit")) return null;

  const allChecked = rows.length > 0 && selected.size === rows.length;
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  async function removeSelected() {
    const ids = [...selected];
    if (!ids.length || busy) return;
    if (!window.confirm(`نقل ${ids.length} حساب (بلا روابط) إلى سلة المحذوفات؟ يمكنك استعادتها من السلة.`)) return;
    setBusy(true);
    setMessage("");
    try {
      const now = new Date().toISOString();
      for (const part of chunk(ids, 100)) {
        const { error } = await db.from("advertisers").update({ deleted_at: now }).in("id", part);
        if (error) throw error;
      }
      setMessage(`تم نقل ${ids.length} حساب إلى سلة المحذوفات.`);
      await load();
      onDeleted?.();
    } catch (e: any) {
      setMessage("تعذّر الحذف: " + (e?.message ?? "خطأ غير معروف"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-4 shadow-soft sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold">حسابات بلا روابط</h2>
          <p className="text-sm text-muted-foreground">
            حسابات اسمها فقط بلا أي رابط (إنستغرام، سناب، تيك توك، يوتيوب، X أو رابط رئيسي). حدّد ما تريد وانقله إلى السلة دفعة واحدة.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            const next = !open;
            setOpen(next);
            if (next) void load();
          }}
        >
          {open ? "إخفاء" : "عرض الحسابات بلا روابط"}
        </Button>
      </div>

      {open && (
        <div className="mt-4 space-y-3">
          {loading ? (
            <p className="text-sm text-muted-foreground">جارٍ التحميل…</p>
          ) : rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">لا توجد حسابات بلا روابط.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={allChecked}
                    onChange={(e) => setSelected(e.target.checked ? new Set(rows.map((r) => r.id)) : new Set())}
                  />
                  تحديد الكل ({rows.length})
                </label>
                <span className="text-muted-foreground">المحدد: {selected.size}</span>
                <Button type="button" variant="outline" disabled={!selected.size || busy} onClick={() => void removeSelected()}>
                  <Trash2 className="size-4 text-destructive" />
                  حذف المحدد
                </Button>
              </div>
              <ul className="max-h-80 divide-y divide-border overflow-auto rounded-lg border border-border">
                {rows.map((r) => (
                  <li key={r.id}>
                    <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm">
                      <input type="checkbox" checked={selected.has(r.id)} onChange={() => toggle(r.id)} />
                      <span className="font-medium">{r.full_name || "(بلا اسم)"}</span>
                      {r.username ? <span className="text-muted-foreground">@{r.username}</span> : null}
                      {r.city ? <span className="text-muted-foreground">{r.city}</span> : null}
                    </label>
                  </li>
                ))}
              </ul>
            </>
          )}
          {message && (
            <p role="status" className="text-sm text-muted-foreground">
              {message}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
