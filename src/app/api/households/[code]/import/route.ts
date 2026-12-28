import { NextResponse } from "next/server";
import { importRows } from "@/lib/db";
import type { ImportPayload } from "@/lib/import-payload";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ code: string }> };

export async function POST(request: Request, { params }: Params) {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") {
    return NextResponse.json({ error: "Ikke tilladt." }, { status: 403 });
  }

  let body: ImportPayload;
  try {
    body = (await request.json()) as ImportPayload;
  } catch {
    return NextResponse.json({ error: "Ugyldig import" }, { status: 400 });
  }

  try {
    const { code } = await params;
    const added = importRows(code, body);
    if (added == null) {
      return NextResponse.json(
        { error: "Husstanden findes ikke. Tjek koden og prøv igen." },
        { status: 404 },
      );
    }
    return NextResponse.json({ added }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "Listen er ikke tom") {
      return NextResponse.json({ error: message }, { status: 409 });
    }
    if (message === "Ugyldig import" || message === "Noten er ugyldig") {
      return NextResponse.json({ error: message }, { status: 400 });
    }
    console.error(message);
    return NextResponse.json(
      { error: "Kunne ikke importere. Prøv igen." },
      { status: 500 },
    );
  }
}
