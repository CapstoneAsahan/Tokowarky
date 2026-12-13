import assert from "node:assert/strict";
import test from "node:test";
import {
  createForecastRunHandler,
  type ForecastRunAuthorization,
} from "./forecast-run-handler";
import {
  dispatchForecastWorkflow,
  ForecastWorkflowError,
} from "./forecast-workflow";

const productId = "5411c9e6-c938-4ac8-99e3-8b045af7b347";
const workflowUrl =
  "https://github.com/example/project/actions/workflows/daily-forecast.yml";

function ownerAuthorization(): ForecastRunAuthorization {
  return { user: { id: "owner-id" }, errorResponse: null };
}

function handler(overrides: {
  authorization?: ForecastRunAuthorization;
  findActiveProduct?: (id: string) => Promise<boolean>;
  dispatch?: (id?: string) => Promise<{ workflowUrl: string }>;
} = {}) {
  let productLookups = 0;
  let dispatchCalls = 0;
  const receivedProductIds: Array<string | undefined> = [];
  const route = createForecastRunHandler({
    authorizeOwner: async () => overrides.authorization ?? ownerAuthorization(),
    findActiveProduct: async (id) => {
      productLookups += 1;
      return overrides.findActiveProduct
        ? overrides.findActiveProduct(id)
        : true;
    },
    dispatch: async (id) => {
      dispatchCalls += 1;
      receivedProductIds.push(id);
      return overrides.dispatch
        ? overrides.dispatch(id)
        : { workflowUrl };
    },
  });
  return {
    route,
    counts: () => ({ productLookups, dispatchCalls, receivedProductIds }),
  };
}

function request(body: string, method = "POST") {
  return new Request("http://localhost/api/forecasts/run", {
    method,
    headers: { "content-type": "application/json" },
    body,
  });
}

async function json(response: Response) {
  return response.json() as Promise<Record<string, unknown>>;
}

test("accepts a valid product UUID and preserves the 202 success contract", async () => {
  const subject = handler();
  const response = await subject.route(request(JSON.stringify({ productId })));
  assert.equal(response.status, 202);
  assert.deepEqual(await json(response), {
    data: { status: "requested", productId, workflowUrl },
  });
  assert.deepEqual(subject.counts().receivedProductIds, [productId]);
});

test("accepts empty object for run-all and dispatches without product_id", async () => {
  const subject = handler();
  const response = await subject.route(request("{}"));
  assert.equal(response.status, 202);
  assert.deepEqual(subject.counts().receivedProductIds, [undefined]);
  assert.equal(subject.counts().productLookups, 0);
  assert.deepEqual(await json(response), {
    data: { status: "requested", productId: null, workflowUrl },
  });
});

test("rejects malformed, empty, null, invalid UUID, and unknown-field bodies without dispatch", async () => {
  for (const body of ["{", "", "null", JSON.stringify({ productId: "bad" }), '{"typo":true}']) {
    const subject = handler();
    const response = await subject.route(request(body));
    assert.equal(response.status, 400, `body ${JSON.stringify(body)}`);
    const bodyJson = await json(response);
    assert.equal(typeof bodyJson.error, "string");
    assert.equal(bodyJson.code, "INVALID_REQUEST");
    assert.equal(subject.counts().dispatchCalls, 0);
  }
});

test("missing and archived products do not dispatch", async () => {
  for (const [productState, isActive] of [
    ["missing", false],
    ["archived", false],
  ] as const) {
    const subject = handler({
      findActiveProduct: async () => isActive,
    });
    const response = await subject.route(request(JSON.stringify({ productId })));
    assert.equal(response.status, 404, productState);
    assert.equal((await json(response)).code, "PRODUCT_NOT_FOUND");
    assert.equal(subject.counts().dispatchCalls, 0);
  }
});

test("unauthenticated and forbidden authorization are preserved and coded locally", async () => {
  for (const status of [401, 403]) {
    const message = status === 401 ? "Need login" : "Denied";
    const subject = handler({
      authorization: {
        user: null,
        errorResponse: Response.json({ error: message }, { status }),
      },
    });
    const response = await subject.route(request("{}"));
    const body = await json(response);
    assert.equal(response.status, status);
    assert.equal(body.error, message);
    assert.equal(
      body.code,
      status === 401 ? "USER_UNAUTHENTICATED" : "USER_FORBIDDEN"
    );
    assert.equal(subject.counts().dispatchCalls, 0);
  }
});

test("workflow errors preserve safe string error and status", async () => {
  const cases = [
    ["WORKFLOW_UNAVAILABLE", 503],
    ["WORKFLOW_UPSTREAM_ERROR", 502],
    ["WORKFLOW_TIMEOUT", 502],
    ["INTERNAL_SERVER_ERROR", 500],
  ] as const;
  for (const [code, status] of cases) {
    const subject = handler({
      dispatch: async () => {
        throw new ForecastWorkflowError("Safe message", status, code);
      },
    });
    const response = await subject.route(request("{}"));
    const body = await json(response);
    assert.equal(response.status, status);
    assert.equal(body.error, "Safe message");
    assert.equal(body.code, code);
  }
});

test("unexpected backend errors return a safe 500 without details", async () => {
  const subject = handler({
    findActiveProduct: async () => {
      throw new Error("database password or internal detail");
    },
  });
  const response = await subject.route(request(JSON.stringify({ productId })));
  const body = await json(response);
  assert.equal(response.status, 500);
  assert.equal(body.code, "INTERNAL_SERVER_ERROR");
  assert.equal(typeof body.error, "string");
  assert.doesNotMatch(JSON.stringify(body), /password|internal detail/i);
  assert.equal(subject.counts().dispatchCalls, 0);
});

const validConfig = {
  token: "synthetic-token",
  repository: "example/project",
  ref: "main",
};

test("missing workflow configuration is unavailable and does not fetch", async () => {
  let calls = 0;
  await assert.rejects(
    dispatchForecastWorkflow(undefined, {
      config: { token: "", repository: "example/project", ref: "main" },
      fetchImpl: async () => {
        calls += 1;
        return new Response(null, { status: 204 });
      },
    }),
    {
      code: "WORKFLOW_UNAVAILABLE",
      statusCode: 503,
      failureKind: "CONFIGURATION_MISSING",
    }
  );
  assert.equal(calls, 0);
});

test("invalid workflow configuration is a safe internal configuration error", async () => {
  let calls = 0;
  await assert.rejects(
    dispatchForecastWorkflow(undefined, {
      config: { ...validConfig, repository: "https://bad.example/token-secret" },
      fetchImpl: async () => {
        calls += 1;
        return new Response(null, { status: 204 });
      },
    }),
    {
      code: "INTERNAL_SERVER_ERROR",
      statusCode: 500,
      failureKind: "CONFIGURATION_INVALID",
    }
  );
  assert.equal(calls, 0);
});

test("dispatch sends product UUID as product_id and keeps the existing endpoint", async () => {
  let observedUrl = "";
  let observedInit: RequestInit | undefined;
  const result = await dispatchForecastWorkflow(productId, {
    config: validConfig,
    fetchImpl: async (input, init) => {
      observedUrl = String(input);
      observedInit = init;
      return new Response(null, { status: 204 });
    },
  });
  assert.equal(
    observedUrl,
    "https://api.github.com/repos/example/project/actions/workflows/daily-forecast.yml/dispatches"
  );
  assert.equal(observedInit?.method, "POST");
  assert.deepEqual(JSON.parse(String(observedInit?.body)), {
    ref: "main",
    inputs: { product_id: productId },
  });
  assert.equal(
    new Headers(observedInit?.headers).get("authorization"),
    "Bearer synthetic-token"
  );
  assert.equal(result.workflowUrl, workflowUrl);
});

test("run-all dispatch omits workflow inputs", async () => {
  let observedBody = "";
  await dispatchForecastWorkflow(undefined, {
    config: validConfig,
    fetchImpl: async (_input, init) => {
      observedBody = String(init?.body);
      return new Response(null, { status: 204 });
    },
  });
  assert.deepEqual(JSON.parse(observedBody), { ref: "main" });
});

test("upstream 401, 403, 4xx, and 5xx map safely without retry or credential leakage", async () => {
  for (const status of [401, 403, 422, 500]) {
    let calls = 0;
    try {
      await dispatchForecastWorkflow(undefined, {
        config: validConfig,
        fetchImpl: async () => {
          calls += 1;
          return new Response("synthetic upstream secret", { status });
        },
      });
      assert.fail("Expected upstream error");
    } catch (error) {
      assert.ok(error instanceof ForecastWorkflowError);
      assert.equal(error.code, "WORKFLOW_UPSTREAM_ERROR");
      assert.equal(error.statusCode, 502);
      assert.equal(
        error.failureKind,
        status === 401 || status === 403
          ? "UPSTREAM_AUTHENTICATION"
          : "UPSTREAM_REJECTION"
      );
      assert.doesNotMatch(error.message, /secret|token|401|403/);
      assert.equal(calls, 1);
    }
  }
});

test("network failure maps to upstream error and is not retried", async () => {
  let calls = 0;
  await assert.rejects(
    dispatchForecastWorkflow(undefined, {
      config: validConfig,
      fetchImpl: async () => {
        calls += 1;
        throw new TypeError("network detail");
      },
    }),
    {
      code: "WORKFLOW_UPSTREAM_ERROR",
      statusCode: 502,
      failureKind: "NETWORK_FAILURE",
    }
  );
  assert.equal(calls, 1);
});

test("dispatch timeout maps to 502 and is not retried", async () => {
  let calls = 0;
  await assert.rejects(
    dispatchForecastWorkflow(undefined, {
      config: validConfig,
      fetchImpl: async () => {
        calls += 1;
        const error = new Error("synthetic timeout");
        error.name = "TimeoutError";
        throw error;
      },
    }),
    { code: "WORKFLOW_TIMEOUT", statusCode: 502, failureKind: "TIMEOUT" }
  );
  assert.equal(calls, 1);
});

test("no public error response leaks token or raw upstream body", async () => {
  const subject = handler({
    dispatch: async () => {
      throw new ForecastWorkflowError(
        "GitHub menolak permintaan untuk menjalankan prediksi.",
        502,
        "WORKFLOW_UPSTREAM_ERROR"
      );
    },
  });
  const response = await subject.route(request("{}"));
  const body = await response.text();
  assert.doesNotMatch(body, /synthetic-token|upstream body|password/i);
  const parsed = JSON.parse(body) as { error: unknown; code: string };
  assert.equal(typeof parsed.error, "string");
  assert.equal(parsed.code, "WORKFLOW_UPSTREAM_ERROR");
});
