import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { getReportData, toCsv } from "@/lib/reports";

export async function GET(request, { params }) {
    const { error } = await requireAuth();
    if (error) return error;

    const { type } = await params;
    const { searchParams } = new URL(request.url);
    const rows = getReportData(getDb(), type, searchParams.get("from") || "", searchParams.get("to") || "");
    if (rows === null) {
        return NextResponse.json({ error: "Unknown report type." }, { status: 400 });
    }
    const csv = toCsv(rows);
    return new NextResponse(csv, {
        status: 200,
        headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="${type}-report.csv"`
        }
    });
}
