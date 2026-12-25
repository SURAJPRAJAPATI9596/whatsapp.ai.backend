const { randomUUID } = require("node:crypto");
const { createAdapter } = require("@socket.io/redis-adapter");
const { createClient } = require("redis");

let runtime = null;

const initializeRedis = async (io) => {
  const url = process.env.REDIS_URL;
  if (!url) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("REDIS_URL is required in production.");
    }
    return null;
  }

  const publishClient = createClient({ url });
  const adapterSubscribeClient = publishClient.duplicate();
  const rpcSubscribeClient = publishClient.duplicate();
  for (const client of [
    publishClient,
    adapterSubscribeClient,
    rpcSubscribeClient,
  ]) {
    client.on("error", (error) => {
      console.error("Redis connection error:", error);
    });
  }

  await Promise.all([
    publishClient.connect(),
    adapterSubscribeClient.connect(),
    rpcSubscribeClient.connect(),
  ]);

  const instanceId = randomUUID();
  const replyChannel = `conversa:rpc:reply:${instanceId}`;
  const pendingRequests = new Map();
  let commandHandler = null;
  let assignmentHandler = null;

  const deliverResponse = (message) => {
    let response;
    try {
      response = JSON.parse(message);
    } catch {
      console.error("Ignoring malformed Redis RPC response.");
      return;
    }

    const pending = pendingRequests.get(response.requestId);
    if (!pending) {
      return;
    }

    if (pending.resolveOnAssignment && response.assigned !== true) {
      return;
    }

    clearTimeout(pending.timer);
    pendingRequests.delete(response.requestId);
    if (response.success) {
      pending.resolve(response.result);
    } else {
      pending.reject(
        new Error(response.error || "Remote WhatsApp operation failed."),
      );
    }
  };

  await rpcSubscribeClient.subscribe(replyChannel, deliverResponse);
  await rpcSubscribeClient.subscribe(
    `conversa:rpc:command:${instanceId}`,
    async (message) => {
      let request;
      try {
        request = JSON.parse(message);
      } catch {
        console.error("Ignoring malformed Redis RPC command.");
        return;
      }
      if (!commandHandler) {
        return;
      }

      try {
        const result = await commandHandler(request);
        await publishClient.publish(
          request.replyChannel,
          JSON.stringify({
            requestId: request.requestId,
            success: true,
            result,
          }),
        );
      } catch (error) {
        await publishClient.publish(
          request.replyChannel,
          JSON.stringify({
            requestId: request.requestId,
            success: false,
            error: error.message,
          }),
        );
      }
    },
  );
  await rpcSubscribeClient.subscribe(
    "conversa:worker:assign",
    async (message) => {
      let request;
      try {
        request = JSON.parse(message);
      } catch {
        console.error("Ignoring malformed WhatsApp worker assignment.");
        return;
      }
      if (!assignmentHandler) {
        return;
      }

      try {
        const result = await assignmentHandler(request);
        if (result?.assigned) {
          await publishClient.publish(
            request.replyChannel,
            JSON.stringify({
              requestId: request.requestId,
              success: true,
              assigned: true,
              result,
            }),
          );
        }
      } catch (error) {
        console.error("WhatsApp worker assignment failed:", error);
      }
    },
  );

  io.adapter(createAdapter(publishClient, adapterSubscribeClient));

  const waitForResponse = (requestId, timeoutMs, resolveOnAssignment = false) =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pendingRequests.delete(requestId);
        if (resolveOnAssignment) {
          resolve(null);
        } else {
          reject(new Error("WhatsApp worker request timed out."));
        }
      }, timeoutMs);
      pendingRequests.set(requestId, {
        resolve,
        reject,
        resolveOnAssignment,
        timer,
      });
    });

  runtime = {
    instanceId,
    publishClient,
    async requestInstance(targetInstance, userId, method, args = {}) {
      const requestId = randomUUID();
      const response = waitForResponse(requestId, 30000);
      await publishClient.publish(
        `conversa:rpc:command:${targetInstance}`,
        JSON.stringify({
          requestId,
          replyChannel,
          userId,
          method,
          args,
        }),
      );
      return response;
    },
    async requestAssignment(userId) {
      const requestId = randomUUID();
      const response = waitForResponse(requestId, 10000, true);
      await publishClient.publish(
        "conversa:worker:assign",
        JSON.stringify({ requestId, replyChannel, userId }),
      );
      return response;
    },
    setHandlers({ command, assignment }) {
      commandHandler = command;
      assignmentHandler = assignment;
    },
    async close() {
      runtime = null;
      await Promise.all([
        publishClient.quit(),
        adapterSubscribeClient.quit(),
        rpcSubscribeClient.quit(),
      ]);
    },
  };

  return runtime;
};

const getRedisRuntime = () => runtime;

module.exports = { getRedisRuntime, initializeRedis };
