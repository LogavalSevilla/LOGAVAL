import { NextResponse } from "next/server";
import { sql, ensureSchema } from "@/lib/db";

// Serve the file from this short URL (instead of redirecting to the long
// storage URL) so the address bar keeps showing logaval.es/d/<id>.
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await ensureSchema();
  const rows = await sql`SELECT url, nombre FROM documentos WHERE id = ${id}`;
  const url = rows[0]?.url as string | undefined;
  const nombre = (rows[0]?.nombre as string | undefined) || "documento.pdf";

  if (!url) {
    return new NextResponse("Documento no encontrado.", { status: 404 });
  }

  const range = request.headers.get("range");
  const upstream = await fetch(url, range ? { headers: { range } } : undefined);
  if (!upstream.ok && upstream.status !== 206) {
    return NextResponse.redirect(url, 307);
  }

  const headers = new Headers();
  for (const h of ["content-type", "content-length", "content-range", "accept-ranges", "etag", "last-modified"]) {
    const v = upstream.headers.get(h);
    if (v) headers.set(h, v);
  }
  headers.set("content-disposition", `inline; filename*=UTF-8''${encodeURIComponent(nombre)}`);
  headers.set("cache-control", "public, max-age=3600");

  return new Response(upstream.body, { status: upstream.status, headers });
}
