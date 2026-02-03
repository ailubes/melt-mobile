# Component Deep-Dive: File Upload & Storage System

## Overview

The file system handles uploads, storage management, thumbnail generation, and the asset library interface. Storage quotas are central to the monetization model.

---

## 1. Backend Implementation

### 1.1 File Upload Service

```typescript
// src/services/file-service.ts
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import sharp from 'sharp';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import { db } from '../db';
import { fileProcessingQueue } from '../queues';
import { BroadcastService } from '../realtime/broadcast-service';

// Configuration
const ALLOWED_MIME_TYPES = {
  images: ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml'],
  documents: ['application/pdf', 'application/msword', 
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  archives: ['application/zip', 'application/x-rar-compressed'],
  text: ['text/plain', 'text/csv', 'text/markdown'],
};

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB
const THUMBNAIL_SIZE = { width: 400, height: 400 };

export interface UploadContext {
  orgId: string;
  projectId: string;
  userId: string;
  messageId?: string;
  folderPath?: string;
}

export interface FileUploadResult {
  file: FileRecord;
  uploadUrl?: string; // For presigned upload
}

export class FileService {
  private s3: S3Client;
  private bucket: string;
  private cdnUrl: string;

  constructor(private broadcastService: BroadcastService) {
    this.s3 = new S3Client({
      region: process.env.S3_REGION || 'auto',
      endpoint: process.env.S3_ENDPOINT, // For R2 or MinIO
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY!,
        secretAccessKey: process.env.S3_SECRET_KEY!,
      },
    });
    this.bucket = process.env.S3_BUCKET!;
    this.cdnUrl = process.env.CDN_URL || '';
  }

  /**
   * Direct upload (small files, server processes immediately)
   */
  async uploadFile(
    file: Express.Multer.File,
    context: UploadContext
  ): Promise<FileRecord> {
    // Validate file
    this.validateFile(file);

    // Check storage quota
    await this.checkStorageQuota(context.orgId, file.size);

    // Generate storage key
    const fileId = uuidv4();
    const ext = path.extname(file.originalname).toLowerCase();
    const storageKey = this.generateStorageKey(context, fileId, ext);

    // Upload to S3
    await this.s3.send(new PutObjectCommand({
      Bucket: this.bucket,
      Key: storageKey,
      Body: file.buffer,
      ContentType: file.mimetype,
      Metadata: {
        'original-name': encodeURIComponent(file.originalname),
        'uploaded-by': context.userId,
      },
    }));

    // Create database record
    const fileRecord = await db.files.create({
      id: fileId,
      orgId: context.orgId,
      projectId: context.projectId,
      uploadedBy: context.userId,
      originalName: file.originalname,
      storageKey,
      mimeType: file.mimetype,
      sizeBytes: file.size,
      status: 'processing',
      folderPath: context.folderPath || '/',
    });

    // Update org storage usage
    await db.organizations.incrementStorageUsed(context.orgId, file.size);

    // Queue background processing (thumbnails, previews)
    await fileProcessingQueue.add('process-file', {
      fileId,
      storageKey,
      mimeType: file.mimetype,
      originalName: file.originalname,
    }, {
      attempts: 3,
      backoff: { type: 'exponential', delay: 1000 },
    });

    return fileRecord;
  }

  /**
   * Presigned upload (large files, client uploads directly to S3)
   */
  async createPresignedUpload(
    filename: string,
    mimeType: string,
    size: number,
    context: UploadContext
  ): Promise<{ fileId: string; uploadUrl: string; fields: Record<string, string> }> {
    // Validate
    if (!this.isAllowedMimeType(mimeType)) {
      throw new ValidationError(`File type ${mimeType} is not allowed`);
    }
    if (size > MAX_FILE_SIZE) {
      throw new ValidationError(`File size exceeds maximum of ${MAX_FILE_SIZE / 1024 / 1024}MB`);
    }

    // Check quota
    await this.checkStorageQuota(context.orgId, size);

    // Generate IDs and keys
    const fileId = uuidv4();
    const ext = path.extname(filename).toLowerCase();
    const storageKey = this.generateStorageKey(context, fileId, ext);

    // Create presigned POST URL (expires in 1 hour)
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: storageKey,
      ContentType: mimeType,
    });

    const uploadUrl = await getSignedUrl(this.s3, command, { expiresIn: 3600 });

    // Create pending file record
    await db.files.create({
      id: fileId,
      orgId: context.orgId,
      projectId: context.projectId,
      uploadedBy: context.userId,
      originalName: filename,
      storageKey,
      mimeType,
      sizeBytes: size,
      status: 'pending_upload',
      folderPath: context.folderPath || '/',
    });

    return {
      fileId,
      uploadUrl,
      fields: {
        'Content-Type': mimeType,
      },
    };
  }

  /**
   * Confirm presigned upload completed
   */
  async confirmUpload(fileId: string, userId: string): Promise<FileRecord> {
    const file = await db.files.findById(fileId);
    
    if (!file) {
      throw new NotFoundError('File not found');
    }
    if (file.uploadedBy !== userId) {
      throw new ForbiddenError('Not authorized');
    }
    if (file.status !== 'pending_upload') {
      throw new ConflictError('File already confirmed');
    }

    // Verify file exists in S3
    try {
      await this.s3.send(new GetObjectCommand({
        Bucket: this.bucket,
        Key: file.storageKey,
      }));
    } catch (error) {
      throw new ValidationError('File not found in storage');
    }

    // Update status
    await db.files.update(fileId, { status: 'processing' });

    // Update storage usage
    await db.organizations.incrementStorageUsed(file.orgId, file.sizeBytes);

    // Queue processing
    await fileProcessingQueue.add('process-file', {
      fileId,
      storageKey: file.storageKey,
      mimeType: file.mimeType,
      originalName: file.originalName,
    });

    return db.files.findById(fileId);
  }

  /**
   * Get signed download URL
   */
  async getDownloadUrl(
    fileId: string,
    userId: string,
    options: { inline?: boolean; expiresIn?: number } = {}
  ): Promise<string> {
    const file = await db.files.findById(fileId);
    
    if (!file) {
      throw new NotFoundError('File not found');
    }

    // Verify access
    const hasAccess = await this.verifyFileAccess(userId, file);
    if (!hasAccess) {
      throw new ForbiddenError('No access to file');
    }

    const disposition = options.inline 
      ? 'inline' 
      : `attachment; filename="${encodeURIComponent(file.originalName)}"`;

    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: file.storageKey,
      ResponseContentDisposition: disposition,
    });

    return getSignedUrl(this.s3, command, { 
      expiresIn: options.expiresIn || 3600 
    });
  }

  /**
   * Get thumbnail URL (or original for small images)
   */
  async getThumbnailUrl(fileId: string, userId: string): Promise<string | null> {
    const file = await db.files.findById(fileId);
    
    if (!file) {
      throw new NotFoundError('File not found');
    }

    const hasAccess = await this.verifyFileAccess(userId, file);
    if (!hasAccess) {
      throw new ForbiddenError('No access to file');
    }

    if (!file.thumbnailKey) {
      // No thumbnail generated, return null or original for images
      if (file.mimeType.startsWith('image/')) {
        return this.getPublicUrl(file.storageKey);
      }
      return null;
    }

    return this.getPublicUrl(file.thumbnailKey);
  }

  /**
   * Delete file
   */
  async deleteFile(fileId: string, userId: string): Promise<void> {
    const file = await db.files.findById(fileId);
    
    if (!file) {
      throw new NotFoundError('File not found');
    }

    // Check permission (owner or project admin)
    const canDelete = await this.canDeleteFile(userId, file);
    if (!canDelete) {
      throw new ForbiddenError('Not authorized to delete this file');
    }

    // Delete from S3
    await this.s3.send(new DeleteObjectCommand({
      Bucket: this.bucket,
      Key: file.storageKey,
    }));

    // Delete thumbnail if exists
    if (file.thumbnailKey) {
      await this.s3.send(new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: file.thumbnailKey,
      }));
    }

    // Soft delete in database
    await db.files.update(fileId, { deletedAt: new Date() });

    // Update storage usage
    await db.organizations.decrementStorageUsed(file.orgId, file.sizeBytes);

    // Broadcast deletion
    this.broadcastService.broadcastToProject(file.projectId, 'file:deleted', {
      fileId,
      projectId: file.projectId,
    });
  }

  /**
   * Move file to folder
   */
  async moveFile(
    fileId: string,
    newFolderPath: string,
    userId: string
  ): Promise<FileRecord> {
    const file = await db.files.findById(fileId);
    
    if (!file) {
      throw new NotFoundError('File not found');
    }

    const hasAccess = await this.verifyFileAccess(userId, file);
    if (!hasAccess) {
      throw new ForbiddenError('No access to file');
    }

    // Normalize folder path
    const normalizedPath = this.normalizeFolderPath(newFolderPath);

    return db.files.update(fileId, { folderPath: normalizedPath });
  }

  /**
   * List files in project/folder
   */
  async listFiles(
    projectId: string,
    userId: string,
    options: {
      folderPath?: string;
      mimeTypes?: string[];
      limit?: number;
      offset?: number;
      sortBy?: 'name' | 'size' | 'createdAt';
      sortOrder?: 'asc' | 'desc';
    } = {}
  ): Promise<{ files: FileRecord[]; total: number; folders: string[] }> {
    // Verify project access
    const hasAccess = await db.projectMemberships.exists({ projectId, userId });
    if (!hasAccess) {
      throw new ForbiddenError('No access to project');
    }

    const folderPath = options.folderPath 
      ? this.normalizeFolderPath(options.folderPath)
      : '/';

    // Get files
    const { files, total } = await db.files.findByProject(projectId, {
      folderPath,
      mimeTypes: options.mimeTypes,
      limit: options.limit || 50,
      offset: options.offset || 0,
      sortBy: options.sortBy || 'createdAt',
      sortOrder: options.sortOrder || 'desc',
      excludeDeleted: true,
    });

    // Get unique subfolders at this level
    const folders = await db.files.getSubfolders(projectId, folderPath);

    // Add URLs to files
    const filesWithUrls = await Promise.all(
      files.map(async (file) => ({
        ...file,
        url: await this.getPublicUrl(file.storageKey),
        thumbnailUrl: file.thumbnailKey 
          ? await this.getPublicUrl(file.thumbnailKey)
          : null,
      }))
    );

    return { files: filesWithUrls, total, folders };
  }

  /**
   * Get storage usage for organization
   */
  async getStorageUsage(orgId: string): Promise<{
    used: number;
    limit: number;
    percentage: number;
    breakdown: { mimeType: string; size: number; count: number }[];
  }> {
    const org = await db.organizations.findById(orgId);
    
    if (!org) {
      throw new NotFoundError('Organization not found');
    }

    const breakdown = await db.files.getStorageBreakdown(orgId);

    return {
      used: org.storageUsedBytes,
      limit: org.storageLimitBytes,
      percentage: Math.round((org.storageUsedBytes / org.storageLimitBytes) * 100),
      breakdown,
    };
  }

  // Private helper methods

  private validateFile(file: Express.Multer.File): void {
    if (!this.isAllowedMimeType(file.mimetype)) {
      throw new ValidationError(`File type ${file.mimetype} is not allowed`);
    }
    if (file.size > MAX_FILE_SIZE) {
      throw new ValidationError(`File size exceeds maximum of ${MAX_FILE_SIZE / 1024 / 1024}MB`);
    }
  }

  private isAllowedMimeType(mimeType: string): boolean {
    const allAllowed = [
      ...ALLOWED_MIME_TYPES.images,
      ...ALLOWED_MIME_TYPES.documents,
      ...ALLOWED_MIME_TYPES.archives,
      ...ALLOWED_MIME_TYPES.text,
    ];
    return allAllowed.includes(mimeType);
  }

  private async checkStorageQuota(orgId: string, additionalBytes: number): Promise<void> {
    const org = await db.organizations.findById(orgId);
    
    if (!org) {
      throw new NotFoundError('Organization not found');
    }

    const newTotal = org.storageUsedBytes + additionalBytes;
    
    if (newTotal > org.storageLimitBytes) {
      const limitMB = Math.round(org.storageLimitBytes / 1024 / 1024);
      const usedMB = Math.round(org.storageUsedBytes / 1024 / 1024);
      
      throw new StorageQuotaExceededError(
        `Storage quota exceeded. Used: ${usedMB}MB / ${limitMB}MB. ` +
        `Upgrade your plan for more storage.`
      );
    }

    // Warn if approaching limit (>90%)
    const percentage = (newTotal / org.storageLimitBytes) * 100;
    if (percentage > 90) {
      // Could trigger a notification here
    }
  }

  private generateStorageKey(
    context: UploadContext,
    fileId: string,
    extension: string
  ): string {
    // Structure: {orgId}/{projectId}/{year}/{month}/{fileId}{ext}
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    
    return `${context.orgId}/${context.projectId}/${year}/${month}/${fileId}${extension}`;
  }

  private normalizeFolderPath(folderPath: string): string {
    // Ensure path starts with / and doesn't end with /
    let normalized = folderPath.trim();
    if (!normalized.startsWith('/')) {
      normalized = '/' + normalized;
    }
    if (normalized.length > 1 && normalized.endsWith('/')) {
      normalized = normalized.slice(0, -1);
    }
    return normalized;
  }

  private async verifyFileAccess(userId: string, file: FileRecord): Promise<boolean> {
    return db.projectMemberships.exists({
      projectId: file.projectId,
      userId,
    });
  }

  private async canDeleteFile(userId: string, file: FileRecord): Promise<boolean> {
    // Owner can always delete
    if (file.uploadedBy === userId) {
      return true;
    }

    // Project admins can delete
    const membership = await db.projectMemberships.findOne({
      projectId: file.projectId,
      userId,
    });

    return membership?.role === 'owner' || membership?.role === 'admin';
  }

  private getPublicUrl(storageKey: string): string {
    if (this.cdnUrl) {
      return `${this.cdnUrl}/${storageKey}`;
    }
    // Fallback to S3 URL
    return `https://${this.bucket}.s3.amazonaws.com/${storageKey}`;
  }
}
```

### 1.2 File Processing Worker

```typescript
// src/workers/file-processor.ts
import { Worker, Job } from 'bullmq';
import sharp from 'sharp';
import { S3Client, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { Readable } from 'stream';
import pdf from 'pdf-parse';
import { db } from '../db';
import { logger } from '../lib/logger';

interface FileProcessingJob {
  fileId: string;
  storageKey: string;
  mimeType: string;
  originalName: string;
}

const s3 = new S3Client({
  region: process.env.S3_REGION || 'auto',
  endpoint: process.env.S3_ENDPOINT,
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY!,
    secretAccessKey: process.env.S3_SECRET_KEY!,
  },
});

const bucket = process.env.S3_BUCKET!;

export const fileProcessingWorker = new Worker<FileProcessingJob>(
  'file-processing',
  async (job: Job<FileProcessingJob>) => {
    const { fileId, storageKey, mimeType, originalName } = job.data;
    
    logger.info('Processing file', { fileId, mimeType });

    try {
      // Get file from S3
      const response = await s3.send(new GetObjectCommand({
        Bucket: bucket,
        Key: storageKey,
      }));

      const bodyStream = response.Body as Readable;
      const buffer = await streamToBuffer(bodyStream);

      let thumbnailKey: string | null = null;
      let previewData: Record<string, any> = {};

      // Process based on mime type
      if (mimeType.startsWith('image/')) {
        const result = await processImage(buffer, storageKey, mimeType);
        thumbnailKey = result.thumbnailKey;
        previewData = result.metadata;
      } else if (mimeType === 'application/pdf') {
        const result = await processPdf(buffer, storageKey);
        thumbnailKey = result.thumbnailKey;
        previewData = result.metadata;
      } else if (mimeType.startsWith('video/')) {
        // Video processing would go here (extract thumbnail frame)
        previewData = { type: 'video' };
      }

      // Update database
      await db.files.update(fileId, {
        status: 'ready',
        thumbnailKey,
        previewData,
      });

      logger.info('File processing completed', { fileId });

      return { success: true, thumbnailKey, previewData };
    } catch (error) {
      logger.error('File processing failed', { fileId, error });

      await db.files.update(fileId, { status: 'failed' });

      throw error;
    }
  },
  {
    connection: {
      host: process.env.REDIS_HOST,
      port: parseInt(process.env.REDIS_PORT || '6379'),
    },
    concurrency: 5,
  }
);

async function processImage(
  buffer: Buffer,
  storageKey: string,
  mimeType: string
): Promise<{ thumbnailKey: string | null; metadata: any }> {
  const image = sharp(buffer);
  const metadata = await image.metadata();

  const result = {
    width: metadata.width,
    height: metadata.height,
    format: metadata.format,
  };

  // Only generate thumbnail if image is large enough
  if ((metadata.width || 0) > 400 || (metadata.height || 0) > 400) {
    const thumbnail = await image
      .resize(400, 400, { 
        fit: 'inside',
        withoutEnlargement: true,
      })
      .jpeg({ quality: 80 })
      .toBuffer();

    const thumbnailKey = storageKey.replace(
      /(\.[^.]+)$/,
      '_thumb.jpg'
    );

    await s3.send(new PutObjectCommand({
      Bucket: bucket,
      Key: thumbnailKey,
      Body: thumbnail,
      ContentType: 'image/jpeg',
    }));

    return { thumbnailKey, metadata: result };
  }

  return { thumbnailKey: null, metadata: result };
}

async function processPdf(
  buffer: Buffer,
  storageKey: string
): Promise<{ thumbnailKey: string | null; metadata: any }> {
  // Extract PDF metadata
  const pdfData = await pdf(buffer);
  
  const metadata = {
    pageCount: pdfData.numpages,
    info: pdfData.info,
  };

  // Generate first page preview using pdf-to-img or similar
  // This is a simplified example - real implementation would use
  // a library like pdf-poppler or pdf2pic
  
  // For now, we'll skip thumbnail generation for PDFs
  // In production, you'd want to render the first page as an image

  return { thumbnailKey: null, metadata };
}

async function streamToBuffer(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  
  return new Promise((resolve, reject) => {
    stream.on('data', (chunk) => chunks.push(chunk));
    stream.on('end', () => resolve(Buffer.concat(chunks)));
    stream.on('error', reject);
  });
}

// Handle worker events
fileProcessingWorker.on('completed', (job) => {
  logger.debug('Job completed', { jobId: job.id });
});

fileProcessingWorker.on('failed', (job, error) => {
  logger.error('Job failed', { jobId: job?.id, error: error.message });
});
```

### 1.3 File API Routes

```typescript
// src/routes/files.routes.ts
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { FileService } from '../services/file-service';
import { requireAuth } from '../middleware/auth';
import { validateBody, validateQuery } from '../middleware/validation';

const router = Router();
const fileService = new FileService(broadcastService);

// Multer configuration for direct uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB
    files: 10,
  },
});

// Validation schemas
const uploadQuerySchema = z.object({
  projectId: z.string().uuid(),
  folderPath: z.string().optional(),
  messageId: z.string().uuid().optional(),
});

const presignedUploadSchema = z.object({
  filename: z.string().min(1).max(500),
  mimeType: z.string(),
  size: z.number().positive().max(50 * 1024 * 1024),
  projectId: z.string().uuid(),
  folderPath: z.string().optional(),
});

const listFilesSchema = z.object({
  projectId: z.string().uuid(),
  folderPath: z.string().optional(),
  mimeTypes: z.string().optional(), // Comma-separated
  limit: z.coerce.number().min(1).max(100).optional(),
  offset: z.coerce.number().min(0).optional(),
  sortBy: z.enum(['name', 'size', 'createdAt']).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});

// Direct upload (small files)
router.post(
  '/upload',
  requireAuth,
  upload.single('file'),
  validateQuery(uploadQuerySchema),
  async (req, res, next) => {
    try {
      const file = req.file;
      if (!file) {
        return res.status(400).json({ error: 'No file provided' });
      }

      const { projectId, folderPath, messageId } = req.query;
      const userId = req.user.id;
      const orgId = req.user.orgId;

      const result = await fileService.uploadFile(file, {
        orgId,
        projectId: projectId as string,
        userId,
        folderPath: folderPath as string,
        messageId: messageId as string,
      });

      res.status(201).json({ data: result });
    } catch (error) {
      next(error);
    }
  }
);

// Multi-file upload
router.post(
  '/upload/batch',
  requireAuth,
  upload.array('files', 10),
  validateQuery(uploadQuerySchema),
  async (req, res, next) => {
    try {
      const files = req.files as Express.Multer.File[];
      if (!files || files.length === 0) {
        return res.status(400).json({ error: 'No files provided' });
      }

      const { projectId, folderPath } = req.query;
      const userId = req.user.id;
      const orgId = req.user.orgId;

      const results = await Promise.allSettled(
        files.map(file => 
          fileService.uploadFile(file, {
            orgId,
            projectId: projectId as string,
            userId,
            folderPath: folderPath as string,
          })
        )
      );

      const successful = results
        .filter((r): r is PromiseFulfilledResult<FileRecord> => r.status === 'fulfilled')
        .map(r => r.value);

      const failed = results
        .filter((r): r is PromiseRejectedResult => r.status === 'rejected')
        .map((r, i) => ({ filename: files[i].originalname, error: r.reason.message }));

      res.status(201).json({ 
        data: { 
          uploaded: successful, 
          failed,
          summary: {
            total: files.length,
            successful: successful.length,
            failed: failed.length,
          }
        } 
      });
    } catch (error) {
      next(error);
    }
  }
);

// Request presigned upload URL (large files)
router.post(
  '/upload/presigned',
  requireAuth,
  validateBody(presignedUploadSchema),
  async (req, res, next) => {
    try {
      const { filename, mimeType, size, projectId, folderPath } = req.body;
      const userId = req.user.id;
      const orgId = req.user.orgId;

      const result = await fileService.createPresignedUpload(
        filename,
        mimeType,
        size,
        { orgId, projectId, userId, folderPath }
      );

      res.json({ data: result });
    } catch (error) {
      next(error);
    }
  }
);

// Confirm presigned upload
router.post(
  '/:fileId/confirm',
  requireAuth,
  async (req, res, next) => {
    try {
      const { fileId } = req.params;
      const userId = req.user.id;

      const file = await fileService.confirmUpload(fileId, userId);

      res.json({ data: file });
    } catch (error) {
      next(error);
    }
  }
);

// List files
router.get(
  '/',
  requireAuth,
  validateQuery(listFilesSchema),
  async (req, res, next) => {
    try {
      const userId = req.user.id;
      const { projectId, folderPath, mimeTypes, limit, offset, sortBy, sortOrder } = req.query;

      const result = await fileService.listFiles(
        projectId as string,
        userId,
        {
          folderPath: folderPath as string,
          mimeTypes: mimeTypes ? (mimeTypes as string).split(',') : undefined,
          limit: limit as number,
          offset: offset as number,
          sortBy: sortBy as any,
          sortOrder: sortOrder as any,
        }
      );

      res.json({ data: result });
    } catch (error) {
      next(error);
    }
  }
);

// Get file details
router.get(
  '/:fileId',
  requireAuth,
  async (req, res, next) => {
    try {
      const { fileId } = req.params;
      const userId = req.user.id;

      const file = await db.files.findById(fileId);
      
      if (!file) {
        return res.status(404).json({ error: 'File not found' });
      }

      // Verify access
      const hasAccess = await db.projectMemberships.exists({
        projectId: file.projectId,
        userId,
      });

      if (!hasAccess) {
        return res.status(403).json({ error: 'No access to file' });
      }

      // Add URLs
      const fileWithUrls = {
        ...file,
        downloadUrl: await fileService.getDownloadUrl(fileId, userId),
        thumbnailUrl: await fileService.getThumbnailUrl(fileId, userId),
      };

      res.json({ data: fileWithUrls });
    } catch (error) {
      next(error);
    }
  }
);

// Download file
router.get(
  '/:fileId/download',
  requireAuth,
  async (req, res, next) => {
    try {
      const { fileId } = req.params;
      const { inline } = req.query;
      const userId = req.user.id;

      const url = await fileService.getDownloadUrl(fileId, userId, {
        inline: inline === 'true',
      });

      res.redirect(url);
    } catch (error) {
      next(error);
    }
  }
);

// Move file
router.patch(
  '/:fileId/move',
  requireAuth,
  validateBody(z.object({ folderPath: z.string() })),
  async (req, res, next) => {
    try {
      const { fileId } = req.params;
      const { folderPath } = req.body;
      const userId = req.user.id;

      const file = await fileService.moveFile(fileId, folderPath, userId);

      res.json({ data: file });
    } catch (error) {
      next(error);
    }
  }
);

// Delete file
router.delete(
  '/:fileId',
  requireAuth,
  async (req, res, next) => {
    try {
      const { fileId } = req.params;
      const userId = req.user.id;

      await fileService.deleteFile(fileId, userId);

      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

// Get storage usage
router.get(
  '/storage/usage',
  requireAuth,
  async (req, res, next) => {
    try {
      const orgId = req.user.orgId;

      const usage = await fileService.getStorageUsage(orgId);

      res.json({ data: usage });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
```

---

## 2. Frontend Implementation

### 2.1 File Upload Hook

```typescript
// src/hooks/use-file-upload.ts
import { useState, useCallback } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api-client';

interface UploadProgress {
  fileId: string;
  filename: string;
  progress: number;
  status: 'pending' | 'uploading' | 'processing' | 'complete' | 'error';
  error?: string;
}

interface UseFileUploadOptions {
  projectId: string;
  folderPath?: string;
  onComplete?: (file: FileRecord) => void;
  onError?: (error: Error, filename: string) => void;
}

const CHUNK_SIZE = 5 * 1024 * 1024; // 5MB chunks for large files
const DIRECT_UPLOAD_LIMIT = 10 * 1024 * 1024; // 10MB - use direct upload below this

export function useFileUpload(options: UseFileUploadOptions) {
  const { projectId, folderPath, onComplete, onError } = options;
  const queryClient = useQueryClient();
  
  const [uploads, setUploads] = useState<Map<string, UploadProgress>>(new Map());

  const updateUpload = useCallback((fileId: string, update: Partial<UploadProgress>) => {
    setUploads(prev => {
      const newMap = new Map(prev);
      const current = newMap.get(fileId);
      if (current) {
        newMap.set(fileId, { ...current, ...update });
      }
      return newMap;
    });
  }, []);

  const removeUpload = useCallback((fileId: string) => {
    setUploads(prev => {
      const newMap = new Map(prev);
      newMap.delete(fileId);
      return newMap;
    });
  }, []);

  const uploadFile = useCallback(async (file: File): Promise<FileRecord> => {
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    // Add to progress tracking
    setUploads(prev => new Map(prev).set(tempId, {
      fileId: tempId,
      filename: file.name,
      progress: 0,
      status: 'pending',
    }));

    try {
      let result: FileRecord;

      if (file.size <= DIRECT_UPLOAD_LIMIT) {
        // Direct upload for small files
        result = await uploadDirect(file, tempId);
      } else {
        // Presigned upload for large files
        result = await uploadPresigned(file, tempId);
      }

      updateUpload(tempId, { 
        fileId: result.id, 
        status: 'complete', 
        progress: 100 
      });

      // Invalidate file queries
      queryClient.invalidateQueries({ queryKey: ['files', projectId] });

      onComplete?.(result);

      // Remove from progress after delay
      setTimeout(() => removeUpload(tempId), 3000);

      return result;
    } catch (error) {
      const err = error as Error;
      updateUpload(tempId, { status: 'error', error: err.message });
      onError?.(err, file.name);
      throw error;
    }
  }, [projectId, folderPath, queryClient, onComplete, onError, updateUpload, removeUpload]);

  const uploadDirect = async (file: File, tempId: string): Promise<FileRecord> => {
    const formData = new FormData();
    formData.append('file', file);

    updateUpload(tempId, { status: 'uploading' });

    const response = await fetch(
      `/api/v1/files/upload?projectId=${projectId}&folderPath=${encodeURIComponent(folderPath || '/')}`,
      {
        method: 'POST',
        body: formData,
        headers: {
          Authorization: `Bearer ${getAuthToken()}`,
        },
      }
    );

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || 'Upload failed');
    }

    const { data } = await response.json();
    
    updateUpload(tempId, { status: 'processing', progress: 90 });
    
    return data;
  };

  const uploadPresigned = async (file: File, tempId: string): Promise<FileRecord> => {
    // Get presigned URL
    const { data: presigned } = await api.files.createPresignedUpload({
      filename: file.name,
      mimeType: file.type,
      size: file.size,
      projectId,
      folderPath,
    });

    updateUpload(tempId, { status: 'uploading', fileId: presigned.fileId });

    // Upload to S3 with progress tracking
    await uploadToS3WithProgress(
      file,
      presigned.uploadUrl,
      (progress) => updateUpload(tempId, { progress: Math.round(progress * 80) })
    );

    updateUpload(tempId, { status: 'processing', progress: 85 });

    // Confirm upload
    const { data: confirmed } = await api.files.confirmUpload(presigned.fileId);

    return confirmed;
  };

  const uploadToS3WithProgress = (
    file: File,
    url: string,
    onProgress: (progress: number) => void
  ): Promise<void> => {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();

      xhr.upload.addEventListener('progress', (e) => {
        if (e.lengthComputable) {
          onProgress(e.loaded / e.total);
        }
      });

      xhr.addEventListener('load', () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve();
        } else {
          reject(new Error(`Upload failed: ${xhr.statusText}`));
        }
      });

      xhr.addEventListener('error', () => {
        reject(new Error('Upload failed'));
      });

      xhr.open('PUT', url);
      xhr.setRequestHeader('Content-Type', file.type);
      xhr.send(file);
    });
  };

  const uploadFiles = useCallback(async (files: File[]): Promise<FileRecord[]> => {
    const results = await Promise.allSettled(files.map(uploadFile));
    
    return results
      .filter((r): r is PromiseFulfilledResult<FileRecord> => r.status === 'fulfilled')
      .map(r => r.value);
  }, [uploadFile]);

  const cancelUpload = useCallback((fileId: string) => {
    // Implementation would involve aborting XHR and cleaning up
    removeUpload(fileId);
  }, [removeUpload]);

  return {
    uploads: Array.from(uploads.values()),
    uploadFile,
    uploadFiles,
    cancelUpload,
    isUploading: Array.from(uploads.values()).some(u => 
      u.status === 'uploading' || u.status === 'processing'
    ),
  };
}
```

### 2.2 File Upload Component

```tsx
// src/components/files/file-upload.tsx
import { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, X, FileIcon, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { Button } from '../ui/button';
import { Progress } from '../ui/progress';
import { useFileUpload } from '../../hooks/use-file-upload';
import { cn, formatBytes } from '../../lib/utils';

interface FileUploadProps {
  projectId: string;
  folderPath?: string;
  onUploadComplete?: (files: FileRecord[]) => void;
  accept?: Record<string, string[]>;
  maxFiles?: number;
  maxSize?: number;
  className?: string;
}

export function FileUpload({
  projectId,
  folderPath,
  onUploadComplete,
  accept,
  maxFiles = 10,
  maxSize = 50 * 1024 * 1024, // 50MB
  className,
}: FileUploadProps) {
  const [uploadedFiles, setUploadedFiles] = useState<FileRecord[]>([]);

  const { uploads, uploadFiles, cancelUpload, isUploading } = useFileUpload({
    projectId,
    folderPath,
    onComplete: (file) => {
      setUploadedFiles(prev => [...prev, file]);
    },
    onError: (error, filename) => {
      console.error(`Failed to upload ${filename}:`, error);
    },
  });

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    if (acceptedFiles.length === 0) return;
    
    const results = await uploadFiles(acceptedFiles);
    
    if (results.length > 0) {
      onUploadComplete?.(results);
    }
  }, [uploadFiles, onUploadComplete]);

  const { getRootProps, getInputProps, isDragActive, isDragReject } = useDropzone({
    onDrop,
    accept,
    maxFiles,
    maxSize,
    disabled: isUploading,
  });

  return (
    <div className={cn('space-y-4', className)}>
      {/* Dropzone */}
      <div
        {...getRootProps()}
        className={cn(
          'border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors',
          isDragActive && !isDragReject && 'border-blue-500 bg-blue-50 dark:bg-blue-950',
          isDragReject && 'border-red-500 bg-red-50 dark:bg-red-950',
          !isDragActive && 'border-gray-300 hover:border-gray-400 dark:border-gray-700',
          isUploading && 'opacity-50 cursor-not-allowed'
        )}
      >
        <input {...getInputProps()} />
        
        <div className="flex flex-col items-center gap-2">
          <Upload className={cn(
            'w-10 h-10',
            isDragActive ? 'text-blue-500' : 'text-gray-400'
          )} />
          
          {isDragActive ? (
            <p className="text-blue-500 font-medium">Drop files here...</p>
          ) : (
            <>
              <p className="font-medium">
                Drag & drop files here, or click to browse
              </p>
              <p className="text-sm text-gray-500">
                Max {maxFiles} files, up to {formatBytes(maxSize)} each
              </p>
            </>
          )}
        </div>
      </div>

      {/* Upload progress list */}
      {uploads.length > 0 && (
        <div className="space-y-2">
          {uploads.map((upload) => (
            <UploadProgressItem
              key={upload.fileId}
              upload={upload}
              onCancel={() => cancelUpload(upload.fileId)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface UploadProgressItemProps {
  upload: {
    fileId: string;
    filename: string;
    progress: number;
    status: 'pending' | 'uploading' | 'processing' | 'complete' | 'error';
    error?: string;
  };
  onCancel: () => void;
}

function UploadProgressItem({ upload, onCancel }: UploadProgressItemProps) {
  const statusConfig = {
    pending: { icon: FileIcon, color: 'text-gray-400' },
    uploading: { icon: Loader2, color: 'text-blue-500', spin: true },
    processing: { icon: Loader2, color: 'text-amber-500', spin: true },
    complete: { icon: CheckCircle, color: 'text-green-500' },
    error: { icon: AlertCircle, color: 'text-red-500' },
  };

  const config = statusConfig[upload.status];
  const Icon = config.icon;

  return (
    <div className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-900 rounded-lg">
      <Icon className={cn(
        'w-5 h-5 flex-shrink-0',
        config.color,
        'spin' in config && config.spin && 'animate-spin'
      )} />

      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{upload.filename}</p>
        
        {upload.status === 'uploading' || upload.status === 'processing' ? (
          <Progress value={upload.progress} className="h-1 mt-1" />
        ) : upload.status === 'error' ? (
          <p className="text-xs text-red-500 mt-1">{upload.error}</p>
        ) : null}
      </div>

      {(upload.status === 'uploading' || upload.status === 'pending') && (
        <Button
          variant="ghost"
          size="sm"
          onClick={onCancel}
          className="flex-shrink-0"
        >
          <X className="w-4 h-4" />
        </Button>
      )}
    </div>
  );
}
```

### 2.3 Storage Indicator Component

```tsx
// src/components/files/storage-indicator.tsx
import { useQuery } from '@tanstack/react-query';
import { Progress } from '../ui/progress';
import { Button } from '../ui/button';
import { HardDrive, AlertTriangle } from 'lucide-react';
import { api } from '../../lib/api-client';
import { formatBytes, cn } from '../../lib/utils';

interface StorageIndicatorProps {
  orgId: string;
  showUpgradeLink?: boolean;
  compact?: boolean;
}

export function StorageIndicator({ 
  orgId, 
  showUpgradeLink = true,
  compact = false,
}: StorageIndicatorProps) {
  const { data: usage, isLoading } = useQuery({
    queryKey: ['storage-usage', orgId],
    queryFn: () => api.storage.getUsage(orgId),
    refetchInterval: 60000, // Refresh every minute
  });

  if (isLoading || !usage) {
    return (
      <div className="animate-pulse h-8 bg-gray-200 dark:bg-gray-800 rounded" />
    );
  }

  const isNearLimit = usage.percentage >= 80;
  const isAtLimit = usage.percentage >= 95;

  if (compact) {
    return (
      <div className="flex items-center gap-2 text-sm">
        <HardDrive className={cn(
          'w-4 h-4',
          isAtLimit ? 'text-red-500' : isNearLimit ? 'text-amber-500' : 'text-gray-500'
        )} />
        <span className={cn(
          isAtLimit ? 'text-red-500' : isNearLimit ? 'text-amber-500' : ''
        )}>
          {formatBytes(usage.used)} / {formatBytes(usage.limit)}
        </span>
      </div>
    );
  }

  return (
    <div className="p-4 border rounded-lg space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <HardDrive className={cn(
            'w-5 h-5',
            isAtLimit ? 'text-red-500' : isNearLimit ? 'text-amber-500' : 'text-gray-500'
          )} />
          <span className="font-medium">Storage</span>
        </div>
        
        <span className="text-sm text-gray-500">
          {usage.percentage}% used
        </span>
      </div>

      <Progress 
        value={usage.percentage} 
        className={cn(
          'h-2',
          isAtLimit ? '[&>div]:bg-red-500' : isNearLimit ? '[&>div]:bg-amber-500' : ''
        )}
      />

      <div className="flex items-center justify-between text-sm">
        <span className="text-gray-500">
          {formatBytes(usage.used)} of {formatBytes(usage.limit)}
        </span>
        
        {isNearLimit && showUpgradeLink && (
          <Button variant="link" size="sm" className="p-0 h-auto">
            Upgrade for more
          </Button>
        )}
      </div>

      {isAtLimit && (
        <div className="flex items-center gap-2 p-2 bg-red-50 dark:bg-red-950 rounded text-sm text-red-600">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          <span>Storage full. Delete files or upgrade to continue uploading.</span>
        </div>
      )}

      {/* Storage breakdown */}
      {usage.breakdown.length > 0 && (
        <div className="pt-2 border-t space-y-1">
          <p className="text-xs text-gray-500 font-medium">Breakdown</p>
          {usage.breakdown.slice(0, 4).map((item) => (
            <div key={item.mimeType} className="flex justify-between text-xs">
              <span className="text-gray-600">{getMimeTypeLabel(item.mimeType)}</span>
              <span className="text-gray-500">
                {formatBytes(item.size)} ({item.count} files)
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function getMimeTypeLabel(mimeType: string): string {
  if (mimeType.startsWith('image/')) return 'Images';
  if (mimeType.startsWith('video/')) return 'Videos';
  if (mimeType === 'application/pdf') return 'PDFs';
  if (mimeType.includes('document') || mimeType.includes('word')) return 'Documents';
  if (mimeType.includes('spreadsheet') || mimeType.includes('excel')) return 'Spreadsheets';
  return 'Other';
}
```

### 2.4 Asset Library View

```tsx
// src/components/files/asset-library.tsx
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { 
  Grid3X3, 
  List, 
  Upload, 
  FolderPlus, 
  Search,
  ChevronRight,
  Home,
  MoreVertical,
  Download,
  Trash2,
  Move,
} from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import { FileUpload } from './file-upload';
import { StorageIndicator } from './storage-indicator';
import { FilePreview } from './file-preview';
import { api } from '../../lib/api-client';
import { formatBytes, formatDate, cn } from '../../lib/utils';

interface AssetLibraryProps {
  projectId: string;
  orgId: string;
}

export function AssetLibrary({ projectId, orgId }: AssetLibraryProps) {
  const [currentPath, setCurrentPath] = useState('/');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [sortBy, setSortBy] = useState<'name' | 'size' | 'createdAt'>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [searchQuery, setSearchQuery] = useState('');
  const [showUpload, setShowUpload] = useState(false);
  const [selectedFile, setSelectedFile] = useState<FileRecord | null>(null);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['files', projectId, currentPath, sortBy, sortOrder],
    queryFn: () => api.files.list({
      projectId,
      folderPath: currentPath,
      sortBy,
      sortOrder,
      limit: 100,
    }),
  });

  const files = data?.files ?? [];
  const folders = data?.folders ?? [];

  // Parse breadcrumb from path
  const breadcrumbs = currentPath === '/' 
    ? [] 
    : currentPath.split('/').filter(Boolean);

  const navigateToFolder = (folder: string) => {
    setCurrentPath(folder === '/' ? '/' : `${currentPath}/${folder}`.replace('//', '/'));
  };

  const navigateToBreadcrumb = (index: number) => {
    if (index === -1) {
      setCurrentPath('/');
    } else {
      setCurrentPath('/' + breadcrumbs.slice(0, index + 1).join('/'));
    }
  };

  const filteredFiles = searchQuery
    ? files.filter(f => f.originalName.toLowerCase().includes(searchQuery.toLowerCase()))
    : files;

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b">
        <h1 className="text-xl font-semibold">Assets</h1>
        
        <div className="flex items-center gap-2">
          <Button onClick={() => setShowUpload(true)}>
            <Upload className="w-4 h-4 mr-2" />
            Upload
          </Button>
          <Button variant="outline">
            <FolderPlus className="w-4 h-4 mr-2" />
            New Folder
          </Button>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex items-center justify-between p-4 border-b">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-1 text-sm">
          <button
            onClick={() => navigateToBreadcrumb(-1)}
            className="p-1 hover:bg-gray-100 rounded"
          >
            <Home className="w-4 h-4" />
          </button>
          
          {breadcrumbs.map((crumb, index) => (
            <div key={index} className="flex items-center">
              <ChevronRight className="w-4 h-4 text-gray-400" />
              <button
                onClick={() => navigateToBreadcrumb(index)}
                className="px-2 py-1 hover:bg-gray-100 rounded"
              >
                {crumb}
              </button>
            </div>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search files..."
              className="pl-9 w-64"
            />
          </div>

          {/* Sort */}
          <Select value={`${sortBy}-${sortOrder}`} onValueChange={(v) => {
            const [by, order] = v.split('-');
            setSortBy(by as any);
            setSortOrder(order as any);
          }}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="createdAt-desc">Newest first</SelectItem>
              <SelectItem value="createdAt-asc">Oldest first</SelectItem>
              <SelectItem value="name-asc">Name A-Z</SelectItem>
              <SelectItem value="name-desc">Name Z-A</SelectItem>
              <SelectItem value="size-desc">Largest first</SelectItem>
              <SelectItem value="size-asc">Smallest first</SelectItem>
            </SelectContent>
          </Select>

          {/* View toggle */}
          <div className="flex border rounded">
            <button
              onClick={() => setViewMode('grid')}
              className={cn(
                'p-2',
                viewMode === 'grid' && 'bg-gray-100 dark:bg-gray-800'
              )}
            >
              <Grid3X3 className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={cn(
                'p-2',
                viewMode === 'list' && 'bg-gray-100 dark:bg-gray-800'
              )}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-4">
        {isLoading ? (
          <div className="grid grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="aspect-square bg-gray-100 animate-pulse rounded-lg" />
            ))}
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {/* Folders */}
            {folders.map((folder) => (
              <FolderCard
                key={folder}
                name={folder}
                onClick={() => navigateToFolder(folder)}
              />
            ))}

            {/* Files */}
            {filteredFiles.map((file) => (
              <FileCard
                key={file.id}
                file={file}
                onClick={() => setSelectedFile(file)}
              />
            ))}
          </div>
        ) : (
          <FileListView
            folders={folders}
            files={filteredFiles}
            onFolderClick={navigateToFolder}
            onFileClick={setSelectedFile}
          />
        )}

        {files.length === 0 && folders.length === 0 && (
          <div className="flex flex-col items-center justify-center h-64 text-gray-500">
            <FolderPlus className="w-12 h-12 mb-4 opacity-50" />
            <p>No files yet</p>
            <Button 
              variant="link" 
              onClick={() => setShowUpload(true)}
              className="mt-2"
            >
              Upload your first file
            </Button>
          </div>
        )}
      </div>

      {/* Storage indicator */}
      <div className="border-t p-4">
        <StorageIndicator orgId={orgId} compact />
      </div>

      {/* Upload dialog */}
      {showUpload && (
        <UploadDialog
          projectId={projectId}
          folderPath={currentPath}
          onClose={() => setShowUpload(false)}
          onComplete={() => {
            refetch();
            setShowUpload(false);
          }}
        />
      )}

      {/* File preview */}
      {selectedFile && (
        <FilePreview
          file={selectedFile}
          onClose={() => setSelectedFile(null)}
        />
      )}
    </div>
  );
}

// Sub-components would be defined here:
// FolderCard, FileCard, FileListView, UploadDialog
```
