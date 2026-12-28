import { NextResponse } from "next/server";
import { isSealedName } from "@/lib/item-note";
import {
  deleteChore,
  includeChoreThisWeek,
  setChoreDoneThisWeek,
  updateChoreDetails,
} from "@/lib/db";
import { normalizeIntervalDays, parseCompletionWindow } from "@/lib/chores";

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
      intervalDays?: number;
      lastCompletedAt?: string | null;
      /** Ciphertext envelope, "" to clear, or null to clear. Never plaintext. */
      note?: string | null;
      done?: boolean;
      includeThisWeek?: boolean;
      from?: string;
      to?: string;
    };

    if (body.includeThisWeek === true) {
      const window = parseCompletionWindow(body.from, body.to);
      if (!window) return badRequest("Ugen kunne ikke læses.");
      const list = includeChoreThisWeek(code, id, window);
      if (!list) {
        return NextResponse.json(
          { error: "Pligten eller husstanden findes ikke." },
          { status: 404 },
        );
      }
      return NextResponse.json(list);
    }

    if (typeof body.done === "boolean") {
      const window = parseCompletionWindow(body.from, body.to);
      if (!window) return badRequest("Ugen kunne ikke læses.");
      const list = setChoreDoneThisWeek(code, id, body.done, window);
      if (!list) {
        return NextResponse.json(
          { error: "Pligten eller husstanden findes ikke." },
          { status: 404 },
        );
      }
      return NextResponse.json(list);
    }

    const name = typeof body.name === "string" ? body.name.trim() : undefined;
    if (typeof body.name === "string" && !name) {
      return badRequest("Skriv et navn på pligten.");
    }
    if (name && name.length > 2000) return badRequest("Navnet er for langt.");
    if (name && !isSealedName(name)) return badRequest("Navnet er ugyldigt.");

    if (body.intervalDays !== undefined && normalizeIntervalDays(body.intervalDays) == null) {
      return badRequest("Vælg hvor ofte pligten skal komme igen.");
    }

    const hasNote = typeof body.note === "string" || body.note === null;
    const hasEdit =
      name !== undefined ||
      body.color !== undefined ||
      body.intervalDays !== undefined ||
      "lastCompletedAt" in body ||
      hasNote;
    if (!hasEdit) return badRequest("Ingen gyldig ændring angivet.");

    const list = updateChoreDetails(code, id, {
      name,
      color: body.color,
      intervalDays:
        body.intervalDays !== undefined
          ? normalizeIntervalDays(body.intervalDays) ?? undefined
          : undefined,
      lastCompletedAt: "lastCompletedAt" in body ? body.lastCompletedAt : undefined,
      note:
        body.note === null
          ? ""
          : typeof body.note === "string"
            ? body.note
            : undefined,
    });
    if (!list) {
      return NextResponse.json(
        { error: "Pligten eller husstanden findes ikke." },
        { status: 404 },
      );
    }
    return NextResponse.json(list);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    const message = error instanceof Error ? error.message : "";
    if (
      message === "Ugyldig dato" ||
      message === "Ugyldig farve" ||
      message === "Ugyldigt interval" ||
      message === "Pligtnavn mangler" ||
      message === "Pligtnavn er for langt" ||
      message === "Noten er ugyldig"
    ) {
      return badRequest("Ændringen kunne ikke gemmes.");
    }
    return NextResponse.json(
      { error: "Kunne ikke opdatere pligten. Prøv igen." },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { code, id } = await params;
    const list = deleteChore(code, id);
    if (!list) {
      return NextResponse.json(
        { error: "Pligten eller husstanden findes ikke." },
        { status: 404 },
      );
    }
    return NextResponse.json(list);
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Kunne ikke fjerne pligten. Prøv igen." },
      { status: 500 },
    );
  }
}
