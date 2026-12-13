import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/rbac";
import { createForecastRunHandler } from "@/lib/forecast-run-handler";
import { dispatchForecastWorkflow } from "@/lib/forecast-workflow";

const handleForecastRun = createForecastRunHandler({
  async authorizeOwner() {
    const authorization = await requireApiAuth(["owner"]);
    return {
      user: authorization.user,
      errorResponse: authorization.errorResponse,
    };
  },
  async findActiveProduct(productId) {
    const product = await prisma.products.findFirst({
      where: { id: productId, is_archived: false },
      select: { id: true },
    });
    return product !== null;
  },
  dispatch: dispatchForecastWorkflow,
});

export async function POST(request: NextRequest) {
  return handleForecastRun(request);
}
