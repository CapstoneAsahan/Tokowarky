export class ForecastWorkflowError extends Error {
  constructor(
    message: string,
    readonly statusCode: number
  ) {
    super(message);
    this.name = "ForecastWorkflowError";
  }
}

export async function dispatchForecastWorkflow(productId?: string) {
  const token = process.env.FORECAST_GITHUB_TOKEN;
  const repository = process.env.FORECAST_GITHUB_REPOSITORY;
  const ref = process.env.FORECAST_GITHUB_REF;

  if (!token || !repository || !ref) {
    throw new ForecastWorkflowError(
      "Konfigurasi pemicu prediksi belum lengkap di server.",
      503
    );
  }
  if (!/^[\w.-]+\/[\w.-]+$/.test(repository)) {
    throw new ForecastWorkflowError(
      "FORECAST_GITHUB_REPOSITORY harus berformat pemilik/nama-repo.",
      500
    );
  }

  const workflowUrl = `https://github.com/${repository}/actions/workflows/daily-forecast.yml`;
  let response: Response;

  try {
    response = await fetch(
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
  } catch {
    throw new ForecastWorkflowError(
      "Tidak dapat menghubungi GitHub untuk menjalankan prediksi.",
      502
    );
  }

  if (!response.ok) {
    const message =
      response.status === 401 || response.status === 403
        ? "Token GitHub tidak memiliki izin untuk menjalankan Actions. Periksa izin Actions: write."
        : `GitHub menolak pemicu prediksi (HTTP ${response.status}). Periksa nama repository, branch, dan workflow.`;
    throw new ForecastWorkflowError(message, 502);
  }

  return { workflowUrl };
}
