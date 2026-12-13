export type ForecastWorkflowErrorCode =
  | "WORKFLOW_UNAVAILABLE"
  | "WORKFLOW_UPSTREAM_ERROR"
  | "WORKFLOW_TIMEOUT"
  | "INTERNAL_SERVER_ERROR";

export type ForecastWorkflowFailureKind =
  | "CONFIGURATION_MISSING"
  | "CONFIGURATION_INVALID"
  | "UPSTREAM_AUTHENTICATION"
  | "UPSTREAM_REJECTION"
  | "NETWORK_FAILURE"
  | "TIMEOUT"
  | "INTERNAL_FAILURE";

export class ForecastWorkflowError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
    readonly code: ForecastWorkflowErrorCode,
    readonly failureKind?: ForecastWorkflowFailureKind
  ) {
    super(message);
    this.name = "ForecastWorkflowError";
  }
}

export interface ForecastWorkflowConfig {
  token?: string;
  repository?: string;
  ref?: string;
}

export interface ForecastWorkflowDependencies {
  config?: ForecastWorkflowConfig;
  fetchImpl?: typeof fetch;
}

export async function dispatchForecastWorkflow(
  productId?: string,
  dependencies: ForecastWorkflowDependencies = {}
) {
  const config = dependencies.config ?? {
    token: process.env.FORECAST_GITHUB_TOKEN,
    repository: process.env.FORECAST_GITHUB_REPOSITORY,
    ref: process.env.FORECAST_GITHUB_REF,
  };
  const { token, repository, ref } = config;
  const fetchImpl = dependencies.fetchImpl ?? fetch;

  if (!token || !repository || !ref) {
    throw new ForecastWorkflowError(
      "Konfigurasi pemicu prediksi belum lengkap di server.",
      503,
      "WORKFLOW_UNAVAILABLE",
      "CONFIGURATION_MISSING"
    );
  }
  if (!/^[\w.-]+\/[\w.-]+$/.test(repository)) {
    throw new ForecastWorkflowError(
      "Konfigurasi workflow prediksi tidak valid.",
      500,
      "INTERNAL_SERVER_ERROR",
      "CONFIGURATION_INVALID"
    );
  }

  const workflowUrl = `https://github.com/${repository}/actions/workflows/daily-forecast.yml`;
  let response: Response;

  try {
    response = await fetchImpl(
      `https://api.github.com/repos/${repository}/actions/workflows/daily-forecast.yml/dispatches`,
      {
        method: "POST",
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${token}`,
          "X-GitHub-Api-Version": "2022-11-28",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ref,
          ...(productId ? { inputs: { product_id: productId } } : {}),
        }),
        signal: AbortSignal.timeout(10000),
      }
    );
  } catch (error) {
    if (
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError")
    ) {
      throw new ForecastWorkflowError(
        "Permintaan ke GitHub melewati batas waktu.",
        502,
        "WORKFLOW_TIMEOUT",
        "TIMEOUT"
      );
    }
    throw new ForecastWorkflowError(
      "Tidak dapat menghubungi GitHub untuk menjalankan prediksi.",
      502,
      "WORKFLOW_UPSTREAM_ERROR",
      "NETWORK_FAILURE"
    );
  }

  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined);
    throw new ForecastWorkflowError(
      "GitHub menolak permintaan untuk menjalankan prediksi.",
      502,
      "WORKFLOW_UPSTREAM_ERROR",
      response.status === 401 || response.status === 403
        ? "UPSTREAM_AUTHENTICATION"
        : "UPSTREAM_REJECTION"
    );
  }

  return { workflowUrl };
}
