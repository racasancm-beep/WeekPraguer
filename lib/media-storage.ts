import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import crypto from "node:crypto";

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
    "image/avif",
]);

const MIME_TO_EXT: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/avif": "avif",
};

interface R2Config {
    accountId: string;
    accessKeyId: string;
    secretAccessKey: string;
    bucketName: string;
    publicUrl: string;
}

function getR2Config(): R2Config | null {
    const accountId = process.env.R2_ACCOUNT_ID?.trim();
    const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
    const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
    const bucketName = process.env.R2_BUCKET_NAME?.trim();
    const publicUrl = process.env.R2_PUBLIC_URL?.trim();

    if (!accountId || !accessKeyId || !secretAccessKey || !bucketName || !publicUrl) {
        return null;
    }

    return {
        accountId,
        accessKeyId,
        secretAccessKey,
        bucketName,
        publicUrl: publicUrl.replace(/\/+$/, ""),
    };
}

export function isR2Configured(): boolean {
    return getR2Config() !== null;
}

export async function uploadImageBufferToR2(params: {
    buffer: Buffer;
    contentType: string;
    ownerId: string;
    folder?: string;
}): Promise<{ key: string; url: string }> {
    const cfg = getR2Config();
    if (!cfg) {
        throw new Error("Cloudflare R2 credentials are not configured.");
    }

    const normalizedType = params.contentType.toLowerCase().split(";")[0].trim();
    const ext = MIME_TO_EXT[normalizedType] || "webp";
    const safeFolder = (params.folder || "spaces").replace(/[^a-zA-Z0-9/_-]/g, "");
    const safeOwner = (params.ownerId || "shared").replace(/[^a-zA-Z0-9_-]/g, "");
    const key = `${safeFolder}/${safeOwner}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;

    const client = new S3Client({
        region: "auto",
        endpoint: `https://${cfg.accountId}.r2.cloudflarestorage.com`,
        credentials: {
            accessKeyId: cfg.accessKeyId,
            secretAccessKey: cfg.secretAccessKey,
        },
    });

    await client.send(
        new PutObjectCommand({
            Bucket: cfg.bucketName,
            Key: key,
            Body: params.buffer,
            ContentType: normalizedType,
            CacheControl: "public, max-age=31536000, immutable",
        })
    );

    return {
        key,
        url: `${cfg.publicUrl}/${key}`,
    };
}
