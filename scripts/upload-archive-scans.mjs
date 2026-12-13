import { readdir } from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

const args = process.argv.slice(2);
const upload = args.includes("--upload");
const all = args.includes("--all");
const subject = args.find((arg) => arg.startsWith("--subject="))?.slice(10);
const limitArg = args.find((arg) => arg.startsWith("--limit="))?.slice(8);
const limit = limitArg ? Number(limitArg) : all ? Infinity : 10;
if (!Number.isInteger(limit) && limit !== Infinity || limit < 1) throw new Error("--limit must be a positive integer");

try { process.loadEnvFile(".env.local"); } catch { /* Environment may already be supplied by the shell. */ }
const root = path.resolve("docs/processed");
const bucket = process.env.PAST_PAPER_ASSET_BUCKET || "exam-archive";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY;

async function* scanFiles(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) yield* scanFiles(file);
    else if (entry.isFile() && entry.name.toLowerCase().endsWith(".png")) yield file;
  }
}

const files = [];
for (const entry of await readdir(root, { withFileTypes: true })) {
  if (!entry.isDirectory() || !entry.name.endsWith("-rag-preprocessing")) continue;
  const subjectId = entry.name.slice(0, -"-rag-preprocessing".length);
  if (subject && subject !== subjectId) continue;
  const imageRoot = path.join(root, entry.name, "image_assets");
  try {
    for await (const file of scanFiles(imageRoot)) {
      files.push({ file, objectPath: `${subjectId}/${path.relative(imageRoot, file).split(path.sep).join("/").replace(/\.png$/i, ".webp")}` });
    }
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}
files.sort((a, b) => a.objectPath.localeCompare(b.objectPath));
const selected = files.slice(0, limit);
if (!selected.length) throw new Error("No archive PNG scans found for the selection.");
console.log(`${upload ? "Uploading" : "Dry run:"} ${selected.length} of ${files.length} scans to private bucket ${bucket}.`);

let storage;
if (upload) {
  if (!url || !key) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY in the shell or .env.local. Never use a browser key for uploads.");
  storage = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }).storage.from(bucket);
  const { data, error } = await createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }).storage.getBucket(bucket);
  if (error || !data) throw new Error(`Bucket ${bucket} is unavailable: ${error?.message ?? "not found"}`);
  if (data.public) throw new Error(`Bucket ${bucket} is public. Create or select a private bucket before uploading.`);
}

let next = 0;
let completed = 0;
let uploaded = 0;
let skipped = 0;
let totalBytes = 0;
let failed = false;
async function worker() {
  while (!failed && next < selected.length) {
    const item = selected[next++];
    try {
      const bytes = await sharp(item.file).resize({ width: 850, withoutEnlargement: true }).webp({ quality: 70, effort: 4 }).toBuffer();
      totalBytes += bytes.length;
      if (upload) {
        let error;
        for (let attempt = 0; attempt < 3; attempt++) {
          ({ error } = await storage.upload(item.objectPath, bytes, { contentType: "image/webp", cacheControl: "3600", upsert: false }));
          if (!error || String(error.statusCode) === "409") break;
          if (attempt < 2 && [429, 500, 502, 503, 504].includes(Number(error.statusCode))) {
            await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
            continue;
          }
          break;
        }
        if (error && String(error.statusCode) !== "409") throw error;
        if (error) skipped++;
        else uploaded++;
      }
      completed++;
      if (completed % 100 === 0 || completed === selected.length) console.log(`${completed}/${selected.length} processed; ${(totalBytes / 1e9).toFixed(2)} GB compressed`);
    } catch (error) {
      failed = true;
      console.error(`Stopped at ${item.objectPath}:`, error);
    }
  }
}
await Promise.all(Array.from({ length: Math.min(4, selected.length) }, () => worker()));
if (failed) process.exitCode = 1;
else if (upload) {
  console.log(`Uploaded ${uploaded}, already present ${skipped}.`);
  const { data, error } = await storage.createSignedUrl(selected[0].objectPath, 60);
  if (error || !data?.signedUrl) throw new Error(`Could not sign sample scan: ${error?.message ?? "missing URL"}`);
  const response = await fetch(data.signedUrl);
  await response.body?.cancel();
  if (!response.ok || !response.headers.get("content-type")?.includes("image/webp")) throw new Error(`Sample scan did not load correctly (${response.status}).`);
  console.log("Sample signed scan returned image/webp successfully.");
}
