import { NextResponse } from "next/server";
import { requireApiAuth } from "@/lib/rbac";

interface GitHubRunItem {
  id: number;
  status: string;
  conclusion: string | null;
  created_at: string;
  updated_at: string;
}

export async function GET() {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const token = process.env.FORECAST_GITHUB_TOKEN;
  const repository = process.env.FORECAST_GITHUB_REPOSITORY;

  if (!token || !repository || !/^[\w.-]+\/[\w.-]+$/.test(repository)) {
    return NextResponse.json({
      data: { configured: false, run: null },
    });
  }

  try {
    const response = await fetch(
      `https://api.github.com/repos/${repository}/actions/workflows/daily-forecast.yml/runs?per_page=1`,
      {
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${token}`,
          "X-GitHub-Api-Version": "2022-11-28",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      }
    );

    if (!response.ok) {
      return NextResponse.json({
        data: { configured: true, run: null },
      });
    }

    const json = (await response.json()) as { workflow_runs?: GitHubRunItem[] };
    const latest = json.workflow_runs?.[0] ?? null;

    return NextResponse.json({
      data: {
        configured: true,
        run: latest
          ? {
              id: latest.id,
              status: latest.status,
              conclusion: latest.conclusion,
              createdAt: latest.created_at,
              updatedAt: latest.updated_at,
            }
          : null,
      },
    });
  } catch {
    return NextResponse.json({
      data: { configured: true, run: null },
    });
  }
}
