const { cloudinary, configured } = require("../config/cloudinary");
const env = require("../config/env");
const { AppError } = require("../utils/errors");
const { Readable } = require("stream");
const { pipeline } = require("stream/promises");

async function storePrivateFile(file, folder) {
  if (!configured) {
    throw new AppError("Private file uploads are not configured. Set the Cloudinary environment variables.", 503);
  }
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: `${env.cloudinary.folder}/${folder}`,
        resource_type: "auto",
        type: "authenticated",
        access_mode: "authenticated",
        overwrite: false,
        headers: "X-Robots-Tag: noindex"
      },
      (error, result) => {
        if (error) return reject(error);
        resolve({ publicId: result.public_id, resourceType: result.resource_type, format: result.format });
      }
    );
    stream.end(file.buffer);
  });
}

async function pipePrivateFile(asset, response) {
  if (!configured) throw new AppError("File storage is not configured.", 503);
  const url = cloudinary.url(asset.publicId, {
    secure: true,
    sign_url: true,
    type: "authenticated",
    resource_type: asset.resourceType,
    format: asset.format || undefined
  });
  const result = await fetch(url);
  if (!result.ok || !result.body) throw new AppError("Private document could not be retrieved.", 502);
  response.setHeader("Content-Type", result.headers.get("content-type") || "application/octet-stream");
  response.setHeader("Content-Disposition", "inline");
  response.setHeader("Cache-Control", "private, no-store");
  response.setHeader("X-Content-Type-Options", "nosniff");
  await pipeline(Readable.fromWeb(result.body), response);
}

async function deletePrivateFile(asset) {
  if (!configured) throw new AppError("File storage is not configured.", 503);
  const result = await cloudinary.uploader.destroy(asset.publicId, {
    resource_type: asset.resourceType,
    type: "authenticated",
    invalidate: true
  });
  if (!["ok", "not found"].includes(result.result)) {
    throw new AppError("Private document could not be removed from file storage.", 502);
  }
}

module.exports = { storePrivateFile, pipePrivateFile, deletePrivateFile };
