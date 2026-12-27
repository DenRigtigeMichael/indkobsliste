import { NextResponse } from "next/server";
import { reorderPlaceCategories } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ code: string }> };

export async function POST(request: Request, { params }: Params) {
  try {
    const { code } = await params;
    const body = (await request.json()) as { orderedIds?: unknown };
    if (
      !Array.isArray(body.orderedIds) ||
      !body.orderedIds.every((id): id is string => typeof id === "string")
    ) {
      return NextResponse.json(
        { error: "Ugyldig rækkefølge for kategorier." },
        { status: 400 },
      );
    }

    const list = reorderPlaceCategories(code, body.orderedIds);
    if (!list) {
      return NextResponse.json(
        { error: "Husstanden findes ikke. Tjek koden og prøv igen." },
        { status: 404 },
      );
    }
    return NextResponse.json(list);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    const message = error instanceof Error ? error.message : "";
    if (message === "Ugyldig rækkefølge for kategorier.") {
      return NextResponse.json({ error: message }, { status: 400 });
    }
    return NextResponse.json(
      { error: "Kunne ikke ændre rækkefølgen. Prøv igen." },
      { status: 500 },
    );
  }
}
