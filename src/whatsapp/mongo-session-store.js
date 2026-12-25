const fs = require("node:fs");
const path = require("node:path");
const { pipeline } = require("node:stream/promises");
const mongoose = require("mongoose");

class MongoSessionStore {
  constructor(dataPath) {
    if (!mongoose.connection.db) {
      throw new Error("MongoDB must be connected before creating the session store.");
    }
    this.dataPath = dataPath;
    this.bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
      bucketName: "whatsapp_sessions",
    });
  }

  async findSession(session) {
    return this.bucket
      .find({ filename: `${session}.zip` })
      .sort({ uploadDate: -1 })
      .next();
  }

  async sessionExists({ session }) {
    return Boolean(await this.findSession(session));
  }

  async save({ session }) {
    const zipPath = path.join(this.dataPath, `${session}.zip`);
    const upload = this.bucket.openUploadStream(`${session}.zip`, {
      metadata: { userSession: session },
    });
    await pipeline(fs.createReadStream(zipPath), upload);
    const oldFiles = await this.bucket
      .find({ filename: `${session}.zip`, _id: { $ne: upload.id } })
      .toArray();
    await Promise.all(oldFiles.map((file) => this.bucket.delete(file._id)));
  }

  async extract({ session, path: extractPath }) {
    const file = await this.findSession(session);
    if (!file) {
      throw new Error("The stored WhatsApp session was not found.");
    }
    const dir = path.dirname(extractPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    await pipeline(
      this.bucket.openDownloadStream(file._id),
      fs.createWriteStream(extractPath),
    );
  }

  async delete({ session }) {
    const files = await this.bucket
      .find({ filename: `${session}.zip` })
      .toArray();
    await Promise.all(files.map((file) => this.bucket.delete(file._id)));
  }
}

module.exports = MongoSessionStore;
