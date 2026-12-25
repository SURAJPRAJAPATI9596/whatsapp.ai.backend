const { getRedisRuntime } = require("../infra/redis");

const CONNECTION_TTL_MS = 60000;
const HEARTBEAT_INTERVAL_MS = 20000;
const USER_INDEX = "conversa:presence:users";
const USER_CONNECTIONS = (userId) => `conversa:presence:connections:${userId}`;

const REGISTER_SCRIPT = `
  redis.call('ZADD', KEYS[1], ARGV[1], ARGV[2])
  redis.call('EXPIRE', KEYS[1], ARGV[3])
  redis.call('ZADD', KEYS[2], ARGV[1], ARGV[4])
  redis.call('EXPIRE', KEYS[2], ARGV[3])
  redis.call('ZREMRANGEBYSCORE', KEYS[2], '-inf', ARGV[5])
  return redis.call('ZCARD', KEYS[2])
`;
const HEARTBEAT_SCRIPT = `
  if redis.call('ZSCORE', KEYS[1], ARGV[2]) then
    redis.call('ZADD', KEYS[1], ARGV[1], ARGV[2])
    redis.call('EXPIRE', KEYS[1], ARGV[4])
    redis.call('ZADD', KEYS[2], ARGV[1], ARGV[3])
    redis.call('EXPIRE', KEYS[2], ARGV[4])
    return 1
  end
  return 0
`;
const DISCONNECT_SCRIPT = `
  redis.call('ZREM', KEYS[1], ARGV[1])
  local remaining = redis.call('ZCARD', KEYS[1])
  if remaining == 0 then
    redis.call('DEL', KEYS[1])
    redis.call('ZREM', KEYS[2], ARGV[2])
    return 0
  end
  local latest = redis.call('ZREVRANGE', KEYS[1], 0, 0, 'WITHSCORES')
  redis.call('ZADD', KEYS[2], latest[2], ARGV[2])
  return remaining
`;
const COUNT_SCRIPT = `
  redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', ARGV[1])
  return redis.call('ZCARD', KEYS[1])
`;

class PresenceService {
  constructor() {
    this.localConnections = new Map();
    this.io = null;
    this.lastCount = null;
    this.broadcastTimer = null;
  }

  initialize(io) {
    this.io = io;
    this.broadcastTimer = setInterval(() => {
      this.broadcastCount().catch((error) => {
        console.error("Failed to broadcast active-user count:", error);
      });
    }, HEARTBEAT_INTERVAL_MS);
    this.broadcastTimer.unref();
  }

  async register(userId, socketId) {
    const redis = getRedisRuntime();
    if (redis) {
      await redis.publishClient.eval(REGISTER_SCRIPT, {
        keys: [USER_CONNECTIONS(userId), USER_INDEX],
        arguments: [
          String(Date.now() + CONNECTION_TTL_MS),
          socketId,
          "180",
          userId,
          String(Date.now()),
        ],
      });
    } else {
      const connections = this.localConnections.get(userId) || new Set();
      connections.add(socketId);
      this.localConnections.set(userId, connections);
    }
    return this.broadcastCount();
  }

  async heartbeat(userId, socketId) {
    const redis = getRedisRuntime();
    if (redis) {
      await redis.publishClient.eval(HEARTBEAT_SCRIPT, {
        keys: [USER_CONNECTIONS(userId), USER_INDEX],
        arguments: [
          String(Date.now() + CONNECTION_TTL_MS),
          socketId,
          userId,
          "180",
        ],
      });
      return;
    }
  }

  async disconnect(userId, socketId) {
    const redis = getRedisRuntime();
    if (redis) {
      await redis.publishClient.eval(DISCONNECT_SCRIPT, {
        keys: [USER_CONNECTIONS(userId), USER_INDEX],
        arguments: [socketId, userId],
      });
    } else {
      const connections = this.localConnections.get(userId);
      connections?.delete(socketId);
      if (connections?.size === 0) {
        this.localConnections.delete(userId);
      }
    }
    return this.broadcastCount();
  }

  async count() {
    const redis = getRedisRuntime();
    if (redis) {
      return Number(
        await redis.publishClient.eval(COUNT_SCRIPT, {
          keys: [USER_INDEX],
          arguments: [String(Date.now())],
        }),
      );
    }
    return this.localConnections.size;
  }

  async broadcastCount() {
    const count = await this.count();
    if (count !== this.lastCount) {
      this.lastCount = count;
      this.io?.emit("active-users:count", {
        count,
        asOf: new Date().toISOString(),
      });
    }
    return count;
  }

  shutdown() {
    clearInterval(this.broadcastTimer);
  }
}

module.exports = new PresenceService();
module.exports.heartbeatIntervalMs = HEARTBEAT_INTERVAL_MS;
