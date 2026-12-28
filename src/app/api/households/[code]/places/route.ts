import { NextResponse } from "next/server";
import { addPlace, getPlaces, noteHouseholdSeen } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ code: string }> };

function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export async function GET(_request: Request, { params }: Params) {
  try {
    const { code } = await params;
    const list = getPlaces(code);
    if (!list) {
      return NextResponse.json(
        { error: "Husstanden findes ikke. Tjek koden og prøv igen." },
        { status: 404 },
      );
    }
    try {
      noteHouseholdSeen(code);
    } catch (seenError) {
      console.error(seenError);
    }
    return NextResponse.json(list);
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Kunne ikke hente Hvor-listen. Prøv igen om et øjeblik." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request, { params }: Params) {
  try {
    const { code } = await params;
    const body = (await request.json()) as {
      categoryId?: string;
      name?: string;
      note?: string | null;
      location?: string | null;
      weeks?: string | null;
    };

    const categoryId =
      typeof body.categoryId === "string" ? body.categoryId.trim() : "";
    if (!categoryId) return badRequest("Vælg en kategori.");

    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) return badRequest("Skriv et navn på stedet.");

    const note =
      body.note === null || body.note === undefined
        ? ""
        : typeof body.note === "string"
          ? body.note
          : null;
    if (note === null) return badRequest("Noten er ugyldig.");

    const location =
      body.location === null || body.location === undefined
        ? ""
        : typeof body.location === "string"
          ? body.location
          : null;
    if (location === null) return badRequest("Placeringen er ugyldig.");

    const weeks =
      body.weeks === null || body.weeks === undefined
        ? ""
        : typeof body.weeks === "string"
          ? body.weeks
          : null;
    if (weeks === null) return badRequest("Ugerne er ugyldige.");

    const list = addPlace(code, { categoryId, name, note, location, weeks });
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
    if (
      message === "Kategorien findes ikke" ||
      message === "Stednavn er ugyldigt" ||
      message === "Noten er ugyldig" ||
      message === "Placeringen er ugyldig" ||
      message === "Ugerne er ugyldige"
    ) {
      return badRequest(message);
    }
    return NextResponse.json(
      { error: "Kunne ikke gemme stedet. Prøv igen." },
      { status: 500 },
    );
  }
}
