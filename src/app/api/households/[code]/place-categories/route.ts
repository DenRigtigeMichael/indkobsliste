import { NextResponse } from "next/server";
import { createPlaceCategory } from "@/lib/db";
import { normalizePlaceColor } from "@/lib/places";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ code: string }> };

function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export async function POST(request: Request, { params }: Params) {
  try {
    const { code } = await params;
    const body = (await request.json()) as {
      name?: string;
      color?: string;
    };

    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) return badRequest("Skriv et navn på kategorien.");

    const color =
      body.color === undefined ? "gront" : normalizePlaceColor(body.color);
    if (!color) return badRequest("Vælg en gyldig farve.");

    const list = createPlaceCategory(code, { name, color });
    if (!list) {
      return NextResponse.json(
        { error: "Husstanden findes ikke. Tjek koden og prøv igen." },
        { status: 404 },
      );
    }
    return NextResponse.json(list, { status: 201 });
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    const message = error instanceof Error ? error.message : "";
    if (message === "Kategorinavn er ugyldigt" || message === "Ugyldig farve") {
      return badRequest(message);
    }
    return NextResponse.json(
      { error: "Kunne ikke oprette kategorien. Prøv igen." },
      { status: 500 },
    );
  }
}
