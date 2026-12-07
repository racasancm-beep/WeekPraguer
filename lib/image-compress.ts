export interface CompressedImageResult {
    blob: Blob;
    dataUrl: string;
    fileName: string;
    contentType: string;
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            if (typeof reader.result === "string") resolve(reader.result);
            else reject(new Error("Failed to read compressed image"));
        };
        reader.onerror = () => reject(new Error("FileReader error"));
        reader.readAsDataURL(blob);
    });
}

function loadImageElement(srcUrl: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const img = new window.Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("Image decode failed"));
        img.src = srcUrl;
    });
}

/**
 * Resizes and compresses a user-selected image in the browser using <canvas>
 * before uploading to Cloudflare R2 (or fallback storage).
 */
export async function compressImageFile(
    file: File,
    opts?: { maxWidth?: number; maxHeight?: number; quality?: number }
): Promise<CompressedImageResult> {
    const maxWidth = opts?.maxWidth ?? 1600;
    const maxHeight = opts?.maxHeight ?? 1600;
    const quality = opts?.quality ?? 0.82;

    if (typeof window === "undefined" || !file.type.startsWith("image/")) {
        const dataUrl = await readBlobAsDataUrl(file);
        return {
            blob: file,
            dataUrl,
            fileName: file.name || "photo.jpg",
            contentType: file.type || "image/jpeg",
        };
    }

    const objectUrl = URL.createObjectURL(file);
    try {
        const img = await loadImageElement(objectUrl);
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;

        if (!width || !height) {
            throw new Error("Invalid image dimensions");
        }

        const scale = Math.min(1, maxWidth / width, maxHeight / height);
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
            throw new Error("Canvas context unavailable");
        }
        ctx.drawImage(img, 0, 0, width, height);

        const toBlob = (mime: string) =>
            new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, quality));

        let outputMime = "image/webp";
        let blob = await toBlob("image/webp");
        if (!blob || blob.type !== "image/webp") {
            outputMime = "image/jpeg";
            blob = await toBlob("image/jpeg");
        }
        if (!blob) {
            throw new Error("Canvas serialization failed");
        }

        const ext = outputMime === "image/webp" ? "webp" : "jpg";
        const baseName = (file.name || "photo").replace(/\.[^.]+$/, "");
        const dataUrl = await readBlobAsDataUrl(blob);

        return {
            blob,
            dataUrl,
            fileName: `${baseName}.${ext}`,
            contentType: outputMime,
        };
    } catch {
        const dataUrl = await readBlobAsDataUrl(file);
        return {
            blob: file,
            dataUrl,
            fileName: file.name || "photo.jpg",
            contentType: file.type || "image/jpeg",
        };
    } finally {
        URL.revokeObjectURL(objectUrl);
    }
}
