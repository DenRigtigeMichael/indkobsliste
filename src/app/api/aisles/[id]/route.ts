import { NextResponse } from "next/server";
import { deleteAisle, listAisles, updateAisle } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const body = (await request.json()) as {
      name?: string;
      color?: string;
    };
    const aisle = updateAisle(id, {
      name: body.name,
      color: body.color,
    });
    return NextResponse.json({ aisle, aisles: listAisles() });
  } catch (error) {
    console.error(error);
    const message =
      error instanceof Error ? error.message : "Kunne ikke opdatere kategori.";
    const status = message.includes("ikke")
      ? 404
      : message.includes("allerede")
        ? 409
        : 400;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    let moveToAisleId =
      new URL(request.url).searchParams.get("moveTo") ?? undefined;
    if (!moveToAisleId) {
      const raw = await request.text();
      if (raw.trim()) {
        const body = JSON.parse(raw) as { moveToAisleId?: unknown };
        if (body.moveToAisleId !== undefined) {
          if (typeof body.moveToAisleId !== "string") {
            return NextResponse.json(
              { error: "Vælg en gyldig modtagerkategori." },
              { status: 400 },
            );
          }
          moveToAisleId = body.moveToAisleId;
        }
      }
    }
    const result = deleteAisle(id, moveToAisleId);
    return NextResponse.json(result);
  } catch (error) {
    console.error(error);
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { error: "Ugyldig forespørgsel." },
        { status: 400 },
      );
    }
    const message =
      error instanceof Error ? error.message : "Kunne ikke fjerne kategori.";
    const status = message.includes("findes ikke") ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
