import fs from "node:fs";
import path from "node:path";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { PrismaClient } from "@prisma/client";

// Load .env from project root without requiring dotenv package
const envPath = path.resolve(process.cwd(), ".env");
if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const eqIdx = trimmed.indexOf("=");
        if (eqIdx === -1) continue;
        const k = trimmed.slice(0, eqIdx).trim();
        let v = trimmed.slice(eqIdx + 1).trim();
        if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
            v = v.slice(1, -1);
        }
        if (!(k in process.env)) {
            process.env[k] = v;
        }
    }
}

const REQUIRED_ENV = [
    "R2_ACCOUNT_ID",
    "R2_ACCESS_KEY_ID",
    "R2_SECRET_ACCESS_KEY",
    "R2_BUCKET_NAME",
    "R2_PUBLIC_URL",
];

const MIME_TO_EXT = {
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/avif": "avif",
};

async function main() {
    const dryRun = process.argv.includes("--dry-run");
    const missing = REQUIRED_ENV.filter((k) => !process.env[k]?.trim());

    if (missing.length > 0 && !dryRun) {
        console.error("Missing required Cloudflare R2 environment variables:");
        for (const k of missing) console.error(`  - ${k}`);
        console.error("\nAdd them to .env, then run: node scripts/migrate-photos-to-r2.mjs");
        process.exit(1);
    }

    const prisma = new PrismaClient();
    try {
        const inlinePhotos = await prisma.spacePhoto.findMany({
            where: { url: { startsWith: "data:image/" } },
            select: { id: true, spaceId: true, url: true },
        });

        console.log(`Found ${inlinePhotos.length} Base64 SpacePhoto record(s).${dryRun ? " [DRY RUN]" : ""}`);
        if (inlinePhotos.length === 0) return;

        const r2PublicUrl = (process.env.R2_PUBLIC_URL || "").replace(/\/+$/, "");
        const client = dryRun
            ? null
            : new S3Client({
                  region: "auto",
                  endpoint: `https://${process.env.R2_ACCOUNT_ID.trim()}.r2.cloudflarestorage.com`,
                  credentials: {
                      accessKeyId: process.env.R2_ACCESS_KEY_ID.trim(),
                      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY.trim(),
                  },
              });

        let migrated = 0;
        let savedBytes = 0;

        for (const photo of inlinePhotos) {
            const match = photo.url.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/s);
            if (!match) {
                console.warn(`Skipping photo ${photo.id}: unrecognized data URL header`);
                continue;
            }
            const contentType = match[1].toLowerCase();
            const base64Body = match[2];
            const buffer = Buffer.from(base64Body, "base64");
            const ext = MIME_TO_EXT[contentType] || "jpg";
            const key = `spaces/migrated/${photo.spaceId}/${photo.id}.${ext}`;

            if (dryRun) {
                console.log(`[DRY RUN] Would upload ${key} (${Math.round(buffer.length / 1024)} KB, ${contentType})`);
                migrated++;
                savedBytes += photo.url.length;
                continue;
            }

            await client.send(
                new PutObjectCommand({
                    Bucket: process.env.R2_BUCKET_NAME.trim(),
                    Key: key,
                    Body: buffer,
                    ContentType: contentType,
                    CacheControl: "public, max-age=31536000, immutable",
                })
            );

            const publicUrl = `${r2PublicUrl}/${key}`;
            await prisma.spacePhoto.update({
                where: { id: photo.id },
                data: { url: publicUrl },
            });

            migrated++;
            savedBytes += photo.url.length;
            console.log(`Migrated ${photo.id} -> ${publicUrl} (${Math.round(buffer.length / 1024)} KB)`);
        }

        console.log(
            `Done: ${migrated}/${inlinePhotos.length} photo(s) processed, ${Math.round(savedBytes / 1024)} KB removed from PostgreSQL rows.`
        );
    } finally {
        await prisma.$disconnect();
    }
}

main().catch((err) => {
    console.error("Migration error:", err);
    process.exit(1);
});
