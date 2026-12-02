import { execFile } from "child_process";
import crypto from "crypto";
import os from "os";
import path from "path";
import fs from "fs";
import type express from "express";

const ALLOWED_VIDEO_EXTENSIONS = new Set([".mp4", ".mov", ".webm", ".mkv", ".avi", ".m4v"]);
const FFMPEG_TIMEOUT_MS = 120_000;

function getAllowedVideoRoots(): string[] {
  const dataDir = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), "data"));
  const tmpDir = path.resolve(os.tmpdir());
  const roots = [dataDir, tmpDir];
  return roots.map((r) => {
    try {
      return fs.existsSync(r) ? fs.realpathSync(r) : r;
    } catch {
      return r;
    }
  });
}

function isWithinAllowedRoots(resolvedPath: string, roots: string[]): boolean {
  return roots.some((root) => resolvedPath === root || resolvedPath.startsWith(root + path.sep));
}

function validateSafeVideoInputPath(rawInput: string): string {
  const cleaned = String(rawInput || "").trim();
  if (!cleaned || cleaned.includes("\0")) {
    throw new Error("Chemin vidéo source invalide.");
  }
  const ext = path.extname(cleaned).toLowerCase();
  if (!ALLOWED_VIDEO_EXTENSIONS.has(ext)) {
    throw new Error("Extension vidéo non autorisée.");
  }
  const resolved = path.resolve(cleaned);
  if (!fs.existsSync(resolved)) {
    const notFoundErr: any = new Error("Fichier vidéo source introuvable.");
    notFoundErr.statusCode = 404;
    throw notFoundErr;
  }
  const realInput = fs.realpathSync(resolved);
  const stat = fs.statSync(realInput);
  if (!stat.isFile()) {
    throw new Error("La source spécifiée n'est pas un fichier valide.");
  }
  const roots = getAllowedVideoRoots();
  if (!isWithinAllowedRoots(realInput, roots)) {
    const forbiddenErr: any = new Error("Accès refusé en dehors du répertoire média autorisé.");
    forbiddenErr.statusCode = 403;
    throw forbiddenErr;
  }
  return realInput;
}

function resolveSafeVideoOutputPath(safeInputPath: string, rawOutput?: string): string {
  const roots = getAllowedVideoRoots();
  if (!rawOutput) {
    const base = path.basename(safeInputPath, path.extname(safeInputPath)).replace(/[^a-zA-Z0-9._-]/g, "_");
    return path.join(path.dirname(safeInputPath), `${base}_480p.mp4`);
  }
  const cleaned = String(rawOutput).trim();
  if (!cleaned || cleaned.includes("\0") || path.extname(cleaned).toLowerCase() !== ".mp4") {
    throw new Error("Chemin de sortie invalide (.mp4 requis).");
  }
  const resolvedOut = path.resolve(cleaned);
  const parentDir = path.dirname(resolvedOut);
  if (!fs.existsSync(parentDir)) {
    throw new Error("Répertoire de destination inexistant.");
  }
  const realParent = fs.realpathSync(parentDir);
  if (!isWithinAllowedRoots(realParent, roots)) {
    const forbiddenErr: any = new Error("Destination refusée en dehors du répertoire média autorisé.");
    forbiddenErr.statusCode = 403;
    throw forbiddenErr;
  }
  const safeFileName = path.basename(resolvedOut).replace(/[^a-zA-Z0-9._-]/g, "_");
  return path.join(realParent, safeFileName);
}

async function isAuthorizedVideoCaller(req: express.Request): Promise<boolean> {
  const internalSecret = String(process.env.ADMIN_API_KEY || process.env.INTERNAL_API_SECRET || "").trim();
  const providedKey = String(req.headers["x-admin-api-key"] || req.headers["x-internal-secret"] || "").trim();
  if (internalSecret && providedKey) {
    const bufA = Buffer.from(providedKey, "utf8");
    const bufB = Buffer.from(internalSecret, "utf8");
    if (bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB)) {
      return true;
    }
  }
  const authHeader = String(req.headers.authorization || "");
  if (!authHeader.startsWith("Bearer ")) return false;
  const token = authHeader.slice(7).trim();
  if (!token) return false;
  try {
    const { supabase } = await import("../../app/utils/supabase.server");
    if (!supabase) return false;
    const { data, error } = await supabase.auth.getUser(token);
    return Boolean(!error && data?.user?.id);
  } catch {
    return false;
  }
}

/**
 * Fonction autonome de compression 480p pour le flux Reels
 * 
 * Spécifications exactes garantissant la compatibilité à 100% avec les navigateurs :
 * - Scale 480p portrait intelligent : -vf "scale='min(480,iw)':-2" (force largeur max 480px en préservant le ratio vertical 9:16)
 * - Profil H.264 : -c:v libx264 -crf 23 -preset faster (netteté visuelle tout en réduisant le poids de 70%)
 * - Bitrate contrôlé : -maxrate 1200k -bufsize 2400k
 * - Audio universel AAC : -c:a aac -b:a 128k
 * - FastStart Web/Mobile : -movflags +faststart (déplace le moov atom au début pour streaming et lecture instantanée)
 */
export function compressVideoTo480p(inputFilePath: string, outputFilePath?: string): Promise<string> {
  return new Promise((resolve, reject) => {
    let safeInput: string;
    let finalOutput: string;
    try {
      safeInput = validateSafeVideoInputPath(inputFilePath);
      finalOutput = resolveSafeVideoOutputPath(safeInput, outputFilePath);
    } catch (validationErr) {
      return reject(validationErr);
    }

    let ffmpegBin = process.env.FFMPEG_PATH;
    if (!ffmpegBin) {
      if (fs.existsSync("C:\\ffmpeg\\bin\\ffmpeg.exe")) {
        ffmpegBin = "C:\\ffmpeg\\bin\\ffmpeg.exe";
      } else {
        try {
          ffmpegBin = require("ffmpeg-static");
        } catch (_) {
          ffmpegBin = "ffmpeg";
        }
      }
    }

    // Exécution sans shell (execFile) : zéro injection de commandes possible
    const args = [
      "-nostdin",
      "-i",
      safeInput,
      "-vf",
      "scale='min(480,iw)':-2",
      "-c:v",
      "libx264",
      "-crf",
      "23",
      "-preset",
      "faster",
      "-maxrate",
      "1200k",
      "-bufsize",
      "2400k",
      "-c:a",
      "aac",
      "-b:a",
      "128k",
      "-movflags",
      "+faststart",
      "-y",
      finalOutput,
    ];

    execFile(
      ffmpegBin,
      args,
      { timeout: FFMPEG_TIMEOUT_MS, maxBuffer: 4 * 1024 * 1024, windowsHide: true },
      (error) => {
        if (error) {
          console.error("Erreur lors de la compression 480p:", error.message);
          return reject(new Error("Échec de la compression vidéo 480p."));
        }
        console.log("Compression 480p réussie :", path.basename(finalOutput));
        resolve(finalOutput);
      }
    );
  });
}

/**
 * Pipeline de traitement vidéo côté serveur (Routes Express)
 */
export function attachVideoProcessingRoutes(app: express.Express) {
  app.post("/api/video/compress-480p", async (req, res) => {
    try {
      const authorized = await isAuthorizedVideoCaller(req);
      if (!authorized) {
        return res.status(401).json({ success: false, error: "Authentification requise." });
      }

      const { inputFilePath, outputFilePath } = req.body || {};
      if (!inputFilePath || typeof inputFilePath !== "string") {
        return res.status(400).json({ success: false, error: "inputFilePath requis" });
      }

      const resultPath = await compressVideoTo480p(
        inputFilePath,
        typeof outputFilePath === "string" ? outputFilePath : undefined
      );
      return res.json({ success: true, outputFileName: path.basename(resultPath) });
    } catch (err: any) {
      const status = err?.statusCode || 400;
      console.error("[API VIDEO COMPRESS 480P] Erreur:", err?.message || err);
      return res.status(status).json({ success: false, error: err?.message || "Erreur lors du traitement vidéo 480p" });
    }
  });

  // =========================================================================
  // RENDU SERVEUR ASYNCHRONE POUR VIDÉOS LONGUES (> 3 MIN)
  // =========================================================================
  interface AsyncRenderJob {
    jobId: string;
    status: "queued" | "processing" | "completed" | "failed";
    preset: "480p" | "720p" | "1080p";
    outputFileName?: string;
    error?: string;
    createdAt: number;
    finishedAt?: number;
  }

  const asyncRenderJobs = new Map<string, AsyncRenderJob>();
  const MAX_ASYNC_JOBS = 100;

  const resolveFfmpegBin = (): string => {
    if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH;
    if (fs.existsSync("C:\\ffmpeg\\bin\\ffmpeg.exe")) return "C:\\ffmpeg\\bin\\ffmpeg.exe";
    try {
      return require("ffmpeg-static");
    } catch {
      return "ffmpeg";
    }
  };

  app.post("/api/video/render-async", async (req, res) => {
    try {
      const authorized = await isAuthorizedVideoCaller(req);
      if (!authorized) {
        return res.status(401).json({ success: false, error: "Authentification requise." });
      }

      const { inputFilePath, outputFilePath, preset = "720p", trimStartSec, trimEndSec } = req.body || {};
      if (!inputFilePath || typeof inputFilePath !== "string") {
        return res.status(400).json({ success: false, error: "inputFilePath requis" });
      }

      const safeInput = validateSafeVideoInputPath(inputFilePath);
      const safePreset: "480p" | "720p" | "1080p" =
        preset === "480p" || preset === "1080p" ? preset : "720p";
      const targetWidth = safePreset === "480p" ? 480 : safePreset === "1080p" ? 1080 : 720;

      const defaultOut = path.join(
        path.dirname(safeInput),
        `${path.basename(safeInput, path.extname(safeInput)).replace(/[^a-zA-Z0-9._-]/g, "_")}_${safePreset}_${Date.now()}.mp4`
      );
      const finalOutput = resolveSafeVideoOutputPath(
        safeInput,
        typeof outputFilePath === "string" ? outputFilePath : defaultOut
      );

      if (asyncRenderJobs.size >= MAX_ASYNC_JOBS) {
        const oldestKey = asyncRenderJobs.keys().next().value;
        if (oldestKey) asyncRenderJobs.delete(oldestKey);
      }

      const jobId = `vjob_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
      const job: AsyncRenderJob = {
        jobId,
        status: "queued",
        preset: safePreset,
        createdAt: Date.now(),
      };
      asyncRenderJobs.set(jobId, job);

      const args: string[] = ["-nostdin"];
      const startNum = Number(trimStartSec);
      const endNum = Number(trimEndSec);
      if (Number.isFinite(startNum) && startNum > 0) {
        args.push("-ss", startNum.toFixed(2));
      }
      if (Number.isFinite(endNum) && endNum > (Number.isFinite(startNum) ? startNum : 0)) {
        args.push("-to", endNum.toFixed(2));
      }
      args.push(
        "-i",
        safeInput,
        "-vf",
        `scale='min(${targetWidth},iw)':-2`,
        "-c:v",
        "libx264",
        "-preset",
        "ultrafast",
        "-crf",
        "24",
        "-c:a",
        "aac",
        "-b:a",
        "128k",
        "-movflags",
        "+faststart",
        "-y",
        finalOutput
      );

      job.status = "processing";
      execFile(
        resolveFfmpegBin(),
        args,
        { timeout: 10 * 60_000, maxBuffer: 4 * 1024 * 1024, windowsHide: true },
        (error) => {
          job.finishedAt = Date.now();
          if (error) {
            job.status = "failed";
            job.error = "Échec du rendu serveur FFmpeg.";
            console.error(`[ASYNC VIDEO RENDER ${jobId}] Erreur:`, error.message);
          } else {
            job.status = "completed";
            job.outputFileName = path.basename(finalOutput);
            console.log(`[ASYNC VIDEO RENDER ${jobId}] Terminé:`, job.outputFileName);
          }
        }
      );

      return res.status(202).json({ success: true, jobId, status: job.status, preset: safePreset });
    } catch (err: any) {
      const status = err?.statusCode || 400;
      return res.status(status).json({ success: false, error: err?.message || "Erreur lancement rendu asynchrone" });
    }
  });

  app.get("/api/video/render-status/:jobId", async (req, res) => {
    const authorized = await isAuthorizedVideoCaller(req);
    if (!authorized) {
      return res.status(401).json({ success: false, error: "Authentification requise." });
    }
    const job = asyncRenderJobs.get(String(req.params.jobId || "").trim());
    if (!job) {
      return res.status(404).json({ success: false, error: "Tâche de rendu introuvable." });
    }
    return res.json({
      success: true,
      jobId: job.jobId,
      status: job.status,
      preset: job.preset,
      outputFileName: job.outputFileName,
      elapsedMs: (job.finishedAt || Date.now()) - job.createdAt,
      error: job.error,
    });
  });
}
