import { NextResponse, type NextRequest } from "next/server";

export const dynamic = "force-dynamic";

/** Short tracked link: /r/vodafone → /?ref=vodafone */
export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const clean = slug.toLowerCase();
  const target = new URL("/", req.url);
  if (/^[a-z0-9-]{2,60}$/.test(clean)) target.searchParams.set("ref", clean);
  return NextResponse.redirect(target, 307);
}
