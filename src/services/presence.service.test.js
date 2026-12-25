const test = require("node:test");
const assert = require("node:assert/strict");
const presenceService = require("./presence.service");

test("presence counts unique users while tracking multiple sockets", async (t) => {
  const emitted = [];
  const io = {
    emit: (event, payload) => emitted.push([event, payload.count]),
  };
  presenceService.initialize(io);
  t.after(() => presenceService.shutdown());

  await presenceService.register("user-1", "socket-1");
  await presenceService.register("user-1", "socket-2");
  assert.equal(await presenceService.count(), 1);

  await presenceService.disconnect("user-1", "socket-1");
  assert.equal(await presenceService.count(), 1);
  await presenceService.disconnect("user-1", "socket-2");
  assert.equal(await presenceService.count(), 0);
  assert.deepEqual(emitted, [
    ["active-users:count", 1],
    ["active-users:count", 0],
  ]);
});
