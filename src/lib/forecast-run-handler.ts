import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ForecastWorkflowError,
} from "@/lib/forecast-workflow";

const requestSchema = z
  .object({
    productId: z.string().uuid().optional(),
  })
  .strict();

export interface ForecastRunAuthorization {
  user: { id: string } | null;
  errorResponse: Response | null;
}

export interface ForecastRunDependencies {
  authorizeOwner: () => Promise<ForecastRunAuthorization>;
  findActiveProduct: (productId: string) => Promise<boolean>;
  dispatch: (productId?: string) => Promise<{ workflowUrl: string }>;
}

function errorResponse(
  message: string,
  code: string,
  status: number
): NextResponse {
  return NextResponse.json({ error: message, code }, { status });
}

async function authorizationError(response: Response): Promise<NextResponse> {
  const code =
    response.status === 401 ? "USER_UNAUTHENTICATED" : "USER_FORBIDDEN";
  let message =
    code === "USER_UNAUTHENTICATED"
      ? "Sesi tidak valid atau telah berakhir. Silakan login kembali."
      : "Akses ditolak.";

  try {
    const body: unknown = await response.clone().json();
    if (
      typeof body === "object" &&
      body !== null &&
      "error" in body &&
      typeof body.error === "string"
    ) {
      message = body.error;
    }
  } catch {
    // Keep the safe fallback when the existing auth response is not JSON.
  }

  return errorResponse(message, code, response.status);
}

export function createForecastRunHandler(
  dependencies: ForecastRunDependencies
) {
  return async function POST(request: Request): Promise<Response> {
    let authorization: ForecastRunAuthorization;
    try {
      authorization = await dependencies.authorizeOwner();
    } catch {
      console.error("[POST /api/forecasts/run] authorization failed");
      return errorResponse(
        "Gagal memulai proses prediksi stok.",
        "INTERNAL_SERVER_ERROR",
        500
      );
    }
    if (authorization.errorResponse) {
      return authorizationError(authorization.errorResponse);
    }
    if (!authorization.user) {
      return errorResponse(
        "Sesi tidak valid atau telah berakhir. Silakan login kembali.",
        "USER_UNAUTHENTICATED",
        401
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return errorResponse(
        "Permintaan prediksi tidak valid.",
        "INVALID_REQUEST",
        400
      );
    }

    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(
        "ID produk tidak valid.",
        "INVALID_REQUEST",
        400
      );
    }

    try {
      if (parsed.data.productId) {
        const active = await dependencies.findActiveProduct(
          parsed.data.productId
        );
        if (!active) {
          return errorResponse(
            "Produk tidak ditemukan atau sudah diarsipkan.",
            "PRODUCT_NOT_FOUND",
            404
          );
        }
      }

      const result = await dependencies.dispatch(parsed.data.productId);
      return NextResponse.json(
        {
          data: {
            status: "requested",
            productId: parsed.data.productId ?? null,
            workflowUrl: result.workflowUrl,
          },
        },
        { status: 202 }
      );
    } catch (error) {
      if (error instanceof ForecastWorkflowError) {
        return errorResponse(error.message, error.code, error.statusCode);
      }
      console.error("[POST /api/forecasts/run] failed");
      return errorResponse(
        "Gagal memulai proses prediksi stok.",
        "INTERNAL_SERVER_ERROR",
        500
      );
    }
  };
}
