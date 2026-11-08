import crypto from "crypto";

export const cloudinaryConfig = {
  cloudName: process.env.CLOUDINARY_CLOUD_NAME ?? "",
  apiKey: process.env.CLOUDINARY_API_KEY ?? "",
  apiSecret: process.env.CLOUDINARY_API_SECRET ?? "",
};

export const isCloudinaryConfigured = () =>
  Boolean(
    cloudinaryConfig.cloudName && cloudinaryConfig.apiKey && cloudinaryConfig.apiSecret
  );

/**
 * Build a signed-set of params for a direct (client -> Cloudinary) upload.
 * Only safe: any requested folder must be forced under "shoppk/".
 */
export function createUploadSignature(prefix: string) {
  const folder = `shoppk/${prefix.startsWith("/") ? prefix.slice(1) : prefix}`;
  const timestamp = Math.round(Date.now() / 1000);
  const params = { folder, timestamp };
  const toSign = Object.keys(params)
    .sort()
    .map((key) => `${key}=${(params as Record<string, unknown>)[key]}`)
    .join("&");
  const signature = crypto
    .createHash("sha1")
    .update(toSign + cloudinaryConfig.apiSecret)
    .digest("hex");

  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudinaryConfig.cloudName}/image/upload`,
    cloudName: cloudinaryConfig.cloudName,
    apiKey: cloudinaryConfig.apiKey,
    timestamp,
    folder,
    signature,
  };
}
