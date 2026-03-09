const CONVEX_URL =
  process.env.CONVEX_URL ?? "https://tremendous-porcupine-967.convex.cloud";

export async function convexQuery<T>(
  functionPath: string,
  args: Record<string, unknown> = {},
): Promise<T> {
  const res = await fetch(`${CONVEX_URL}/api/query`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path: functionPath, args }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(
      `Convex query ${functionPath} failed (${res.status}): ${text}`,
    );
  }

  const data = (await res.json()) as {
    status: string;
    value?: unknown;
    errorMessage?: string;
  };
  if (data.status === "error") {
    throw new Error(
      `Convex query ${functionPath} error: ${data.errorMessage}`,
    );
  }

  return data.value as T;
}
