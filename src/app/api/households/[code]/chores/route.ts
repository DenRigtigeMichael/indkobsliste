import { NextResponse } from "next/server";
import { isSealedName } from "@/lib/item-note";
import { addChore, getChores, noteHouseholdSeen } from "@/lib/db";
import { normalizeChoreColor, normalizeIntervalDays } from "@/lib/chores";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ code: string }> };

function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export async function GET(_request: Request, { params }: Params) {
  try {
    const { code } = await params;
    const list = getChores(code);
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
      { error: "Kunne ikke hente rengøringen. Prøv igen om et øjeblik." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request, { params }: Params) {
  try {
    const { code } = await params;
    const body = (await request.json()) as {
      name?: string;
      color?: string;
      intervalDays?: number;
      lastCompletedAt?: string | null;
    };

    const name = body.name?.trim() ?? "";
    if (!name) return badRequest("Skriv et navn på pligten.");
    if (name.length > 2000) return badRequest("Navnet er for langt.");
    if (!isSealedName(name)) return badRequest("Navnet er ugyldigt.");

    const intervalDays = normalizeIntervalDays(body.intervalDays);
    if (intervalDays == null) {
      return badRequest("Vælg hvor ofte pligten skal komme igen.");
    }
    const color = normalizeChoreColor(body.color);
    if (!color) return badRequest("Vælg en farve.");

    const list = addChore(code, {
      name,
      color,
      intervalDays,
      lastCompletedAt: body.lastCompletedAt,
    });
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
    if (message === "Ugyldig dato") return badRequest("Datoen kan ikke bruges.");
    return NextResponse.json(
      { error: "Kunne ikke tilføje pligten. Prøv igen." },
      { status: 500 },
    );
  }
}
