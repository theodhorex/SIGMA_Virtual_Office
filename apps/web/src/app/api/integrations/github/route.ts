import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const repo = request.nextUrl.searchParams.get("repo") ?? "theodhorex/SIGMA_Virtual_Office";
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/pulls?state=open&per_page=8`, {
      headers: { Accept: "application/vnd.github+json" },
      next: { revalidate: 60 },
    });
    if (res.ok) {
      const data = (await res.json()) as Array<{
        id: number;
        number: number;
        title: string;
        html_url: string;
        user?: { login?: string };
        created_at: string;
      }>;
      return NextResponse.json({
        repo,
        source: "github",
        pulls: data.map((pr) => ({
          id: pr.id,
          number: pr.number,
          title: pr.title,
          url: pr.html_url,
          author: pr.user?.login ?? "unknown",
          createdAt: pr.created_at,
        })),
      });
    }
  } catch {
    // Fallback offline / repo privat
  }

  return NextResponse.json({
    repo,
    source: "local",
    pulls: [],
  });
}
