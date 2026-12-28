import type { ChoreList } from "./chores";
import type { ImportPayload, ImportResult } from "./import-payload";
import type { PlaceList } from "./places";
import type { AisleDef, Household, Item } from "./types";

async function parseJson<T>(response: Response): Promise<T> {
  const data = (await response.json()) as T & { error?: string };
  if (!response.ok) {
    throw new Error(
      (data as { error?: string }).error ??
        "Noget gik galt. Prøv igen om et øjeblik.",
    );
  }
  return data;
}

export async function createHousehold(): Promise<Household> {
  const res = await fetch("/api/households", { method: "POST" });
  return parseJson<Household>(res);
}

export async function fetchHousehold(code: string): Promise<Household> {
  const res = await fetch(`/api/households/${encodeURIComponent(code)}`, {
    cache: "no-store",
  });
  return parseJson<Household>(res);
}

export async function fetchAisles(): Promise<AisleDef[]> {
  const res = await fetch("/api/aisles", { cache: "no-store" });
  const data = await parseJson<{ aisles: AisleDef[] }>(res);
  return data.aisles;
}

export async function createAisleApi(
  name: string,
  color?: string,
): Promise<AisleDef[]> {
  const res = await fetch("/api/aisles", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, color }),
  });
  const data = await parseJson<{ aisles: AisleDef[] }>(res);
  return data.aisles;
}

export async function updateAisleApi(
  id: string,
  details: { name?: string; color?: string },
): Promise<AisleDef[]> {
  const res = await fetch(`/api/aisles/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(details),
  });
  const data = await parseJson<{ aisles: AisleDef[] }>(res);
  return data.aisles;
}

export async function reorderAislesApi(
  orderedIds: string[],
): Promise<AisleDef[]> {
  const res = await fetch("/api/aisles/reorder", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ orderedIds }),
  });
  const data = await parseJson<{ aisles: AisleDef[] }>(res);
  return data.aisles;
}

export async function deleteAisleApi(
  id: string,
  moveToAisleId?: string,
): Promise<AisleDef[]> {
  const query = moveToAisleId
    ? `?moveTo=${encodeURIComponent(moveToAisleId)}`
    : "";
  const res = await fetch(
    `/api/aisles/${encodeURIComponent(id)}${query}`,
    { method: "DELETE" },
  );
  const data = await parseJson<{ aisles: AisleDef[] }>(res);
  return data.aisles;
}

export async function addItem(
  code: string,
  name: string,
  aisle: string,
): Promise<Item> {
  const res = await fetch(
    `/api/households/${encodeURIComponent(code)}/items`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, aisle }),
    },
  );
  return parseJson<Item>(res);
}

export async function setItemChecked(
  code: string,
  itemId: string,
  checked: boolean,
): Promise<Item> {
  const res = await fetch(
    `/api/households/${encodeURIComponent(code)}/items/${encodeURIComponent(itemId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ checked }),
    },
  );
  return parseJson<Item>(res);
}

export async function deleteItem(code: string, itemId: string): Promise<void> {
  const res = await fetch(
    `/api/households/${encodeURIComponent(code)}/items/${encodeURIComponent(itemId)}`,
    { method: "DELETE" },
  );
  await parseJson<{ ok: boolean }>(res);
}

export async function reorderAisle(
  code: string,
  aisle: string,
  orderedIds: string[],
): Promise<Household> {
  const res = await fetch(
    `/api/households/${encodeURIComponent(code)}/reorder`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ aisle, orderedIds }),
    },
  );
  return parseJson<Household>(res);
}

export async function fetchChores(code: string): Promise<ChoreList> {
  const res = await fetch(`/api/households/${encodeURIComponent(code)}/chores`, {
    cache: "no-store",
  });
  return parseJson<ChoreList>(res);
}

export async function addChoreApi(
  code: string,
  input: {
    name: string;
    color: string;
    intervalDays: number;
    lastCompletedAt?: string | null;
  },
): Promise<ChoreList> {
  const res = await fetch(`/api/households/${encodeURIComponent(code)}/chores`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  return parseJson<ChoreList>(res);
}

export async function updateChoreApi(
  code: string,
  choreId: string,
  details: {
    name?: string;
    color?: string;
    intervalDays?: number;
    lastCompletedAt?: string | null;
    note?: string;
  },
): Promise<ChoreList> {
  const res = await fetch(
    `/api/households/${encodeURIComponent(code)}/chores/${encodeURIComponent(choreId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(details),
    },
  );
  return parseJson<ChoreList>(res);
}

export async function setChoreDoneApi(
  code: string,
  choreId: string,
  done: boolean,
  window: { from: string; to: string },
): Promise<ChoreList> {
  const res = await fetch(
    `/api/households/${encodeURIComponent(code)}/chores/${encodeURIComponent(choreId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ done, from: window.from, to: window.to }),
    },
  );
  return parseJson<ChoreList>(res);
}

export async function includeChoreThisWeekApi(
  code: string,
  choreId: string,
  window: { from: string; to: string },
): Promise<ChoreList> {
  const res = await fetch(
    `/api/households/${encodeURIComponent(code)}/chores/${encodeURIComponent(choreId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ includeThisWeek: true, from: window.from, to: window.to }),
    },
  );
  return parseJson<ChoreList>(res);
}

export async function deleteChoreApi(
  code: string,
  choreId: string,
): Promise<ChoreList> {
  const res = await fetch(
    `/api/households/${encodeURIComponent(code)}/chores/${encodeURIComponent(choreId)}`,
    { method: "DELETE" },
  );
  return parseJson<ChoreList>(res);
}

export async function updateItem(
  code: string,
  itemId: string,
  details: { name?: string; aisle?: string; note?: string },
): Promise<Item> {
  const res = await fetch(
    `/api/households/${encodeURIComponent(code)}/items/${encodeURIComponent(itemId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(details),
    },
  );
  return parseJson<Item>(res);
}

export async function fetchPlaces(code: string): Promise<PlaceList> {
  const res = await fetch(`/api/households/${encodeURIComponent(code)}/places`, {
    cache: "no-store",
  });
  return parseJson<PlaceList>(res);
}

export async function createPlaceCategoryApi(
  code: string,
  input: { name: string; color?: string },
): Promise<PlaceList> {
  const res = await fetch(
    `/api/households/${encodeURIComponent(code)}/place-categories`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
  );
  return parseJson<PlaceList>(res);
}

export async function updatePlaceCategoryApi(
  code: string,
  categoryId: string,
  details: { name?: string; color?: string },
): Promise<PlaceList> {
  const res = await fetch(
    `/api/households/${encodeURIComponent(code)}/place-categories/${encodeURIComponent(categoryId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(details),
    },
  );
  return parseJson<PlaceList>(res);
}

export async function deletePlaceCategoryApi(
  code: string,
  categoryId: string,
): Promise<PlaceList> {
  const res = await fetch(
    `/api/households/${encodeURIComponent(code)}/place-categories/${encodeURIComponent(categoryId)}`,
    { method: "DELETE" },
  );
  return parseJson<PlaceList>(res);
}

export async function reorderPlaceCategoriesApi(
  code: string,
  orderedIds: string[],
): Promise<PlaceList> {
  const res = await fetch(
    `/api/households/${encodeURIComponent(code)}/place-categories/reorder`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderedIds }),
    },
  );
  return parseJson<PlaceList>(res);
}

export async function addPlaceApi(
  code: string,
  input: {
    categoryId: string;
    name: string;
    note?: string;
    location?: string;
    weeks?: string;
  },
): Promise<PlaceList> {
  const res = await fetch(`/api/households/${encodeURIComponent(code)}/places`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  return parseJson<PlaceList>(res);
}

export async function updatePlaceApi(
  code: string,
  placeId: string,
  details: {
    categoryId?: string;
    name?: string;
    note?: string;
    location?: string;
    weeks?: string;
  },
): Promise<PlaceList> {
  const res = await fetch(
    `/api/households/${encodeURIComponent(code)}/places/${encodeURIComponent(placeId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(details),
    },
  );
  return parseJson<PlaceList>(res);
}

export async function deletePlaceApi(
  code: string,
  placeId: string,
): Promise<PlaceList> {
  const res = await fetch(
    `/api/households/${encodeURIComponent(code)}/places/${encodeURIComponent(placeId)}`,
    { method: "DELETE" },
  );
  return parseJson<PlaceList>(res);
}

export async function importRowsApi(
  code: string,
  payload: ImportPayload,
): Promise<ImportResult> {
  const res = await fetch(`/api/households/${encodeURIComponent(code)}/import`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return parseJson<ImportResult>(res);
}
