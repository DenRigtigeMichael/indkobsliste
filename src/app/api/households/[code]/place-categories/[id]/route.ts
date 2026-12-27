import { NextResponse } from "next/server";
import { deletePlaceCategory, updatePlaceCategory } from "@/lib/db";
import { normalizePlaceColor } from "@/lib/places";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ code: string; id: string }> };

function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { code, id } = await params;
    const body = (await request.json()) as {
      name?: string;
      color?: string;
    };

    const name = typeof body.name === "string" ? body.name.trim() : undefined;
    if (typeof body.name === "string" && !name) {
      return badRequest("Skriv et navn på kategorien.");
    }

    const color =
      body.color !== undefined ? normalizePlaceColor(body.color) : undefined;
    if (body.color !== undefined && !color) {
      return badRequest("Vælg en gyldig farve.");
    }

    if (name === undefined && color === undefined) {
      return badRequest("Ingen gyldig ændring angivet.");
    }

    const list = updatePlaceCategory(code, id, {
      name,
      color: color ?? undefined,
    });
    if (!list) {
      return NextResponse.json(
        { error: "Kategorien eller husstanden findes ikke." },
        { status: 404 },
      );
    }
    return NextResponse.json(list);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    const message = error instanceof Error ? error.message : "";
    if (message === "Kategorinavn er ugyldigt" || message === "Ugyldig farve") {
      return badRequest("Ændringen kunne ikke gemmes.");
    }
    return NextResponse.json(
      { error: "Kunne ikke opdatere kategorien. Prøv igen." },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { code, id } = await params;
    const list = deletePlaceCategory(code, id);
    if (!list) {
      return NextResponse.json(
        { error: "Kategorien eller husstanden findes ikke." },
        { status: 404 },
      );
    }
    return NextResponse.json(list);
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Kunne ikke fjerne kategorien. Prøv igen." },
      { status: 500 },
    );
  }
}
