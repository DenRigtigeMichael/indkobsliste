import { NextResponse } from "next/server";
import { deletePlace, updatePlace } from "@/lib/db";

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
      categoryId?: string;
      name?: string;
      note?: string | null;
      location?: string | null;
      weeks?: string | null;
    };

    const categoryId =
      typeof body.categoryId === "string" ? body.categoryId.trim() : undefined;
    const name = typeof body.name === "string" ? body.name.trim() : undefined;
    if (typeof body.name === "string" && !name) {
      return badRequest("Skriv et navn på stedet.");
    }

    const note =
      body.note === null
        ? ""
        : typeof body.note === "string"
          ? body.note
          : undefined;
    const location =
      body.location === null
        ? ""
        : typeof body.location === "string"
          ? body.location
          : undefined;

    if (body.weeks != null && typeof body.weeks !== "string") {
      return badRequest("Ugerne er ugyldige.");
    }
    const weeks = body.weeks === null ? "" : body.weeks;

    if (
      categoryId === undefined &&
      name === undefined &&
      note === undefined &&
      location === undefined &&
      weeks === undefined
    ) {
      return badRequest("Ingen gyldig ændring angivet.");
    }

    const list = updatePlace(code, id, {
      categoryId,
      name,
      note,
      location,
      weeks,
    });
    if (!list) {
      return NextResponse.json(
        { error: "Stedet eller husstanden findes ikke." },
        { status: 404 },
      );
    }
    return NextResponse.json(list);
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
      return badRequest("Ændringen kunne ikke gemmes.");
    }
    return NextResponse.json(
      { error: "Kunne ikke opdatere stedet. Prøv igen." },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { code, id } = await params;
    const list = deletePlace(code, id);
    if (!list) {
      return NextResponse.json(
        { error: "Stedet eller husstanden findes ikke." },
        { status: 404 },
      );
    }
    return NextResponse.json(list);
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Kunne ikke fjerne stedet. Prøv igen." },
      { status: 500 },
    );
  }
}
