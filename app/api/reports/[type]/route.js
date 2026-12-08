import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAuth } from "@/lib/auth";
import { getReportData } from "@/lib/reports";

export async function GET(request, { params }) {
    const { error } = await requireAuth();
    if (error) return error;

    const { type } = await params;
    const { searchParams } = new URL(request.url);
    const rows = getReportData(getDb(), type, searchParams.get("from") || "", searchParams.get("to") || "");
    if (rows === null) {
        return NextResponse.json({ error: "Unknown report type." }, { status: 400 });
    }
    return NextResponse.json({ type, count: rows.length, rows });
}
