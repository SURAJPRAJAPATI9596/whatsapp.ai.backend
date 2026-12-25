const { randomUUID } = require("node:crypto");
const User = require("../models/user.model");
const { getRedisRuntime } = require("../infra/redis");
const registerWhatsAppEvents = require("./whatsapp.events");
const createWhatsappClient = require("./whatsapp.client");
const { operations: whatsappOperations } = require("./whatsapp.operations");

const LEASE_TTL_MS = 60000;
const LEASE_RENEW_INTERVAL_MS = 20000;
const OWNER_INDEX = "conversa:whatsapp:owners";
const OWNER_KEY = (userId) => `conversa:whatsapp:owner:${userId}`;
const STATE_KEY = (userId) => `conversa:whatsapp:state:${userId}`;
const QR_KEY = (userId) => `conversa:whatsapp:qr:${userId}`;
const USER_ROOM = (userId) => `user:${userId}`;
const SESSION_CAPACITY = Number.parseInt(
  process.env.WHATSAPP_MAX_SESSIONS_PER_INSTANCE || "2",
  10,
);
const GLOBAL_SESSION_LIMIT = Number.parseInt(
  process.env.WHATSAPP_MAX_SESSIONS || "10",
  10,
);

const CLAIM_SCRIPT = `
  local owner = redis.call('GET', KEYS[1])
  if owner then return owner end
  redis.call('ZREMRANGEBYSCORE', KEYS[2], '-inf', ARGV[1])
  if redis.call('ZCARD', KEYS[2]) >= tonumber(ARGV[4]) then return '' end
  local result = redis.call('SET', KEYS[1], ARGV[2], 'PX', ARGV[3], 'NX')
  if result then
    redis.call('ZADD', KEYS[2], ARGV[5], ARGV[6])
    return ARGV[2]
  end
  return redis.call('GET', KEYS[1]) or ''
`;
const RENEW_SCRIPT = `
  if redis.call('GET', KEYS[1]) ~= ARGV[1] then return 0 end
  redis.call('PEXPIRE', KEYS[1], ARGV[2])
  redis.call('ZADD', KEYS[2], ARGV[3], ARGV[4])
  return 1
`;
const RELEASE_SCRIPT = `
  if redis.call('GET', KEYS[1]) ~= ARGV[1] then return 0 end
  redis.call('DEL', KEYS[1])
  redis.call('ZREM', KEYS[2], ARGV[2])
  return 1
`;

class WhatsappManager {
  constructor() {
    this.clients = new Map();
    this.starting = new Map();
    this.instanceId = randomUUID();
    this.io = null;
    this.restoreTimer = null;
  }

  async initialize(io) {
    this.io = io;
    const redis = getRedisRuntime();
    if (redis) {
      this.instanceId = redis.instanceId;
      redis.setHandlers({
        command: (request) => this.handleCommand(request),
        assignment: (request) => this.handleAssignment(request),
      });
      this.restoreTimer = setInterval(() => {
        this.restoreEnabledSessions().catch((error) => {
          console.error("Failed to restore WhatsApp worker sessions:", error);
        });
      }, 30000);
      this.restoreTimer.unref();
    }
    await this.restoreEnabledSessions();
  }

  async restoreEnabledSessions() {
    const users = await User.find({ whatsappEnabled: true }).select("_id").lean();
    for (const user of users) {
      const owner = await this.getOwner(String(user._id));
      if (!owner) {
        await this.requestAssignment(String(user._id)).catch((error) => {
          if (error.statusCode !== 503) {
            throw error;
          }
        });
      }
    }
  }

  async getOwner(userId) {
    const redis = getRedisRuntime();
    if (!redis) {
      return this.clients.has(userId) ? this.instanceId : null;
    }
    return (await redis.publishClient.get(OWNER_KEY(userId))) || null;
  }

  async getState(userId) {
    const redis = getRedisRuntime();
    if (redis) {
      const owner = await this.getOwner(userId);
      if (!owner) {
        return { status: "DISCONNECTED", error: "", qr: "" };
      }
      const [state, qr] = await Promise.all([
        redis.publishClient.hGetAll(STATE_KEY(userId)),
        redis.publishClient.get(QR_KEY(userId)),
      ]);
      if (state.status) {
        return {
          status: state.status,
          error: state.error || "",
          qr: qr || "",
        };
      }
    }

    const record = this.clients.get(userId);
    return record
      ? { ...record.state, qr: record.qr || "" }
      : { status: "DISCONNECTED", error: "", qr: "" };
  }

  async setState(userId, status, error = "", qr = "") {
    const state = { status, error: error ? String(error) : "" };
    const record = this.clients.get(userId);
    if (record) {
      record.state = state;
      record.qr = qr || "";
    }

    const redis = getRedisRuntime();
    if (redis) {
      await redis.publishClient
        .multi()
        .hSet(STATE_KEY(userId), state)
        .expire(STATE_KEY(userId), 86400)
        .exec();
      if (qr) {
        await redis.publishClient.set(QR_KEY(userId), qr, { EX: 60 });
      } else if (status !== "QR_REQUIRED") {
        await redis.publishClient.del(QR_KEY(userId));
      }
    }

    this.io?.to(USER_ROOM(userId)).emit("whatsapp-status", { status, error: state.error });
    if (qr) {
      this.io?.to(USER_ROOM(userId)).emit("whatsapp-qr", { qr });
    }
  }

  async acquireLease(userId) {
    const redis = getRedisRuntime();
    if (!redis) {
      return this.instanceId;
    }
    const now = Date.now();
    return redis.publishClient.eval(CLAIM_SCRIPT, {
      keys: [OWNER_KEY(userId), OWNER_INDEX],
      arguments: [
        String(now),
        this.instanceId,
        String(LEASE_TTL_MS),
        String(GLOBAL_SESSION_LIMIT),
        String(now + LEASE_TTL_MS),
        userId,
      ],
    });
  }

  async renewLease(userId) {
    const redis = getRedisRuntime();
    if (!redis) {
      return true;
    }
    const now = Date.now();
    const result = await redis.publishClient.eval(RENEW_SCRIPT, {
      keys: [OWNER_KEY(userId), OWNER_INDEX],
      arguments: [
        this.instanceId,
        String(LEASE_TTL_MS),
        String(now + LEASE_TTL_MS),
        userId,
      ],
    });
    return result === 1;
  }

  async releaseLease(userId) {
    const redis = getRedisRuntime();
    if (!redis) {
      return;
    }
    await redis.publishClient.eval(RELEASE_SCRIPT, {
      keys: [OWNER_KEY(userId), OWNER_INDEX],
      arguments: [this.instanceId, userId],
    });
  }

  async clearSession(userId) {
    const record = this.clients.get(userId);
    if (record?.client?._sessionStore) {
      await record.client._sessionStore
        .delete({ session: `RemoteAuth-${userId}` })
        .catch((error) => {
          console.error(
            `Failed to clear stored WhatsApp session for user ${userId}:`,
            error,
          );
        });
    }
  }

  async requestAssignment(userId) {
    const redis = getRedisRuntime();
    if (!redis) {
      return this.startLocal(userId);
    }

    if (this.clients.size >= SESSION_CAPACITY) {
      const assigned = await redis.requestAssignment(userId);
      if (assigned) {
        return assigned;
      }
      const currentOwner = await this.getOwner(userId);
      if (currentOwner) {
        return this.requestOwner(currentOwner, userId, "__connect");
      }
      throw this.unavailableError(
        "WhatsApp session capacity is full. Try again later.",
      );
    }

    const owner = await this.acquireLease(userId);
    if (owner === this.instanceId) {
      return this.startLocal(userId, true);
    }
    if (owner) {
      return this.requestOwner(owner, userId, "__connect");
    }

    const assigned = await redis.requestAssignment(userId);
    if (assigned) {
      return assigned;
    }
    const currentOwner = await this.getOwner(userId);
    if (currentOwner) {
      return this.requestOwner(currentOwner, userId, "__connect");
    }
    throw this.unavailableError(
      "WhatsApp session capacity is full. Try again later.",
    );
  }

  async connect(userId) {
    const owner = await this.getOwner(userId);
    if (owner) {
      return owner === this.instanceId
        ? this.startLocal(userId, true)
        : this.requestOwner(owner, userId, "__connect");
    }
    return this.requestAssignment(userId);
  }

  async logout(userId) {
    const owner = await this.getOwner(userId);
    if (!owner) {
      throw this.unavailableError("WhatsApp is not connected.");
    }
    return owner === this.instanceId
      ? this.logoutLocal(userId)
      : this.requestOwner(owner, userId, "__logout");
  }

  async execute(userId, operation, args = {}) {
    const owner = await this.getOwner(userId);
    if (!owner) {
      throw this.unavailableError("WhatsApp is not connected.");
    }
    if (owner !== this.instanceId) {
      return this.requestOwner(owner, userId, operation, args);
    }
    return this.executeLocal(userId, operation, args);
  }

  async requestOwner(owner, userId, method, args = {}) {
    const redis = getRedisRuntime();
    if (!redis) {
      throw this.unavailableError("The WhatsApp worker is unavailable.");
    }
    try {
      return await redis.requestInstance(owner, userId, method, args);
    } catch (error) {
      if (error.message === "WhatsApp worker request timed out.") {
        throw this.unavailableError("The WhatsApp worker did not respond.");
      }
      throw error;
    }
  }

  async handleAssignment(request) {
    if (this.clients.size >= SESSION_CAPACITY) {
      return null;
    }
    const owner = await this.acquireLease(request.userId);
    if (owner !== this.instanceId) {
      return null;
    }
    await this.startLocal(request.userId, true);
    return { assigned: true, owner: this.instanceId, ...(await this.getState(request.userId)) };
  }

  async handleCommand(request) {
    if (request.method === "__connect") {
      return this.startLocal(request.userId, true);
    }
    if (request.method === "__logout") {
      return this.logoutLocal(request.userId);
    }
    return this.executeLocal(request.userId, request.method, request.args || {});
  }

  async startLocal(userId, leaseAlreadyAcquired = false) {
    const pendingStart = this.starting.get(userId);
    if (pendingStart) {
      return pendingStart;
    }

    const startPromise = this.startLocalOnce(userId, leaseAlreadyAcquired);
    this.starting.set(userId, startPromise);
    try {
      return await startPromise;
    } finally {
      if (this.starting.get(userId) === startPromise) {
        this.starting.delete(userId);
      }
    }
  }

  async startLocalOnce(userId, leaseAlreadyAcquired) {
    const existing = this.clients.get(userId);
    if (existing) {
      if (!["DISCONNECTED", "AUTH_FAILURE"].includes(existing.state.status)) {
        return this.getState(userId);
      }
      await this.stopLocal(userId);
    }
    if (this.clients.size >= SESSION_CAPACITY) {
      if (leaseAlreadyAcquired) {
        await this.releaseLease(userId);
      }
      throw this.unavailableError(
        "This WhatsApp worker has reached its session limit.",
      );
    }
    const owner = leaseAlreadyAcquired
      ? this.instanceId
      : await this.acquireLease(userId);
    if (owner !== this.instanceId) {
      return this.requestOwner(owner, userId, "__connect");
    }

    const client = createWhatsappClient(userId, this.instanceId);
    const record = {
      client,
      state: { status: "INITIALIZING", error: "" },
      qr: "",
      renewalTimer: null,
    };
    this.clients.set(userId, record);
    await this.setState(userId, "INITIALIZING");
    await User.updateOne({ _id: userId }, { $set: { whatsappEnabled: true } });

    registerWhatsAppEvents(client, userId, this.io, this);
    record.renewalTimer = setInterval(() => {
      this.renewLease(userId).then((renewed) => {
        if (!renewed) {
          this.stopLocal(userId).catch((error) => {
            console.error("Failed to stop a WhatsApp client after lease loss:", error);
          });
        }
      }).catch((error) => {
        console.error("Failed to renew the WhatsApp worker lease:", error);
        this.stopLocal(userId).catch((cleanupError) => {
          console.error("Failed to stop a WhatsApp client after Redis loss:", cleanupError);
        });
      });
    }, LEASE_RENEW_INTERVAL_MS);
    record.renewalTimer.unref();

    client.initialize().catch((error) => {
      console.error("WhatsApp initialization failed:", error);
      this.setState(userId, "DISCONNECTED", error.message).catch((stateError) => {
        console.error("Failed to publish WhatsApp initialization failure:", stateError);
      });
      this.stopLocal(userId).catch((cleanupError) => {
        console.error("WhatsApp browser cleanup failed:", cleanupError);
      });
    });

    return this.getState(userId);
  }

  async executeLocal(userId, operation, args) {
    const record = this.clients.get(userId);
    if (!record) {
      throw this.unavailableError("The WhatsApp client is not available on its worker.");
    }
    if (record.state.status !== "CONNECTED") {
      throw this.unavailableError(
        "WhatsApp is not connected.",
        record.state.status,
      );
    }
    const handler = whatsappOperations[operation];
    if (!handler) {
      throw new Error("Unsupported WhatsApp operation.");
    }
    return handler(record.client, userId, args);
  }

  async logoutLocal(userId) {
    const record = this.clients.get(userId);
    if (!record) {
      throw this.unavailableError("WhatsApp is not connected.");
    }

    await this.setState(userId, "DISCONNECTING");
    try {
      await record.client.logout();
    } finally {
      await this.stopLocal(userId);
      await User.updateOne({ _id: userId }, { $set: { whatsappEnabled: false } });
      await this.setState(userId, "DISCONNECTED");
    }
    return this.getState(userId);
  }

  async stopLocal(userId) {
    const record = this.clients.get(userId);
    if (!record) {
      return;
    }
    clearInterval(record.renewalTimer);
    this.clients.delete(userId);
    try {
      await record.client.destroy();
    } finally {
      await this.releaseLease(userId);
    }
  }

  async shutdown() {
    clearInterval(this.restoreTimer);
    await Promise.all(
      [...this.clients.keys()].map((userId) => this.stopLocal(userId)),
    );
  }

  async publishStatus(userId, status, error = "", qr = "") {
    await this.setState(userId, status, error, qr);
  }

  getLocalClient(userId) {
    const record = this.clients.get(userId);
    if (!record) {
      throw this.unavailableError("The WhatsApp client is not available.");
    }
    return record.client;
  }

  unavailableError(message, status = "DISCONNECTED") {
    const error = new Error(message);
    error.statusCode = 503;
    error.connectionStatus = status;
    return error;
  }
}

module.exports = new WhatsappManager();
module.exports.WhatsappManager = WhatsappManager;
