import type { NextRequest } from "next/server";
import {
  attemptsCsv,
  EXPORT_TABLES,
  type ExportFormat,
  exportFilename,
  exportJson,
  type FetchPage,
  loadExportData,
} from "@/features/account/export";
import { createClient } from "@/lib/supabase/server";

/**
 * Downloads the signed-in user's own data: JSON of everything, or `?format=csv`
 * for the Attempts as a sheet. Reads with the user's RLS client only (no admin
 * key), so only their rows can come back. Any failure aborts the whole download.
 */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return Response.json({ error: "Not signed in" }, { status: 401 });

  const format: ExportFormat =
    request.nextUrl.searchParams.get("format") === "csv" ? "csv" : "json";

  const fetchPage: FetchPage = async (table, from, to) => {
    // The table is dynamic, so the typed client cannot infer the row type from the column list.
    const { data: rows, error } = await supabase
      .from(table as "topics")
      .select(EXPORT_TABLES[table] as string)
      .order("created_at")
      .order(table === "library_recalls" ? "library_item_id" : "id")
      .range(from, to);
    if (error) throw error;
    return (rows ?? []) as unknown as Record<string, unknown>[];
  };

  try {
    const exported = await loadExportData(fetchPage);
    const now = new Date();
    const body =
      format === "csv"
        ? attemptsCsv(exported)
        : exportJson(exported, { email: user.email ?? "", now });
    return new Response(body, {
      headers: {
        "Content-Type":
          format === "csv" ? "text/csv; charset=utf-8" : "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${exportFilename(format, now)}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("data export failed", error);
    return Response.json({ error: "Export is unavailable right now. Try again." }, { status: 500 });
  }
}
