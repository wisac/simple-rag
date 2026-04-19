import {
   BadRequestException,
   Injectable,
   NotFoundException,
   UnsupportedMediaTypeException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { mkdir, readFile, stat, writeFile } from 'fs/promises';
import { basename, extname, join } from 'path';
import type { MulterFile } from '../../common/types/multer-file.type';

export type FileStorageGroup = 'images' | 'docs' | 'videos' | 'audios';
export type StoredFileDomainType = 'image' | 'document' | 'video' | 'audio';

export interface SavedLocalFile {
   group: FileStorageGroup;
   domainType: StoredFileDomainType;
   filename: string;
   mimeType: string;
   size: number;
   absolutePath: string;
   relativePath: string;
}

export interface RetrievedLocalFile extends SavedLocalFile {
   buffer: Buffer;
}

@Injectable()
export class FileStorageService {
   private readonly baseDirectory = join(process.cwd(), 'storage');

   private readonly docMimeTypes = new Set([
      'application/pdf',
      'application/json',
      'text/plain',
      'text/csv',
   ]);

   private readonly docExtensions = new Set([
      '.pdf',
      '.json',
      '.txt',
      '.csv',
      '.md',
      '.doc',
      '.docx',
   ]);

   private readonly mimeFromExtension: Record<string, string> = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.gif': 'image/gif',
      '.webp': 'image/webp',
      '.pdf': 'application/pdf',
      '.txt': 'text/plain',
      '.csv': 'text/csv',
      '.json': 'application/json',
      '.mp3': 'audio/mpeg',
      '.wav': 'audio/wav',
      '.mp4': 'video/mp4',
      '.mov': 'video/quicktime',
   };

   private readonly extensionByMimeType: Record<string, string> = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/gif': '.gif',
      'image/webp': '.webp',
      'application/pdf': '.pdf',
      'text/plain': '.txt',
      'text/csv': '.csv',
      'application/json': '.json',
      'audio/mpeg': '.mp3',
      'audio/wav': '.wav',
      'audio/x-wav': '.wav',
      'video/mp4': '.mp4',
      'video/quicktime': '.mov',
   };

   async saveFile(file: MulterFile): Promise<SavedLocalFile> {
      this.assertValidUpload(file);

      const classification = this.classifyFile(file);
      const groupDirectory = join(this.baseDirectory, classification.group);

      await mkdir(groupDirectory, { recursive: true });

      const extension = this.resolveExtension(file);
      const safeBaseName = this.sanitizeBaseName(file.originalname);
      const filename = `${Date.now()}-${randomUUID()}-${safeBaseName}${extension}`;
      const absolutePath = join(groupDirectory, filename);

      await writeFile(absolutePath, file.buffer);

      return {
         group: classification.group,
         domainType: classification.domainType,
         filename,
         mimeType: file.mimetype || this.inferMimeType(filename),
         size: file.size,
         absolutePath,
         relativePath: `${classification.group}/${filename}`,
      };
   }

   async getFile(
      group: FileStorageGroup,
      filename: string,
   ): Promise<RetrievedLocalFile> {
      this.assertValidGroup(group);

      const safeFilename = basename(filename);
      if (safeFilename !== filename) {
         throw new BadRequestException('Invalid filename');
      }

      const absolutePath = join(this.baseDirectory, group, safeFilename);

      try {
         const [buffer, fileStats] = await Promise.all([
            readFile(absolutePath),
            stat(absolutePath),
         ]);

         return {
            group,
            domainType: this.groupToDomainType(group),
            filename: safeFilename,
            mimeType: this.inferMimeType(safeFilename),
            size: fileStats.size,
            absolutePath,
            relativePath: `${group}/${safeFilename}`,
            buffer,
         };
      } catch {
         throw new NotFoundException('File not found');
      }
   }

   async getFileByRelativePath(relativePath: string): Promise<RetrievedLocalFile> {
      if (!relativePath?.trim()) {
         throw new BadRequestException('relativePath is required');
      }

      const normalized = relativePath.replace(/\\+/g, '/').trim();
      if (normalized.includes('..') || normalized.startsWith('/')) {
         throw new BadRequestException('Invalid relativePath');
      }

      const parts = normalized.split('/').filter(Boolean);
      if (parts.length < 2) {
         throw new BadRequestException('Invalid relativePath');
      }

      const group = parts[0];
      this.assertValidGroup(group);

      const absolutePath = join(this.baseDirectory, ...parts);

      try {
         const [buffer, fileStats] = await Promise.all([
            readFile(absolutePath),
            stat(absolutePath),
         ]);

         const filename = parts[parts.length - 1];

         return {
            group,
            domainType: this.groupToDomainType(group),
            filename,
            mimeType: this.inferMimeType(filename),
            size: fileStats.size,
            absolutePath,
            relativePath: parts.join('/'),
            buffer,
         };
      } catch {
         throw new NotFoundException('File not found');
      }
   }

   private assertValidUpload(file: MulterFile): void {
      if (!file?.buffer || file.buffer.length === 0) {
         throw new BadRequestException('File is empty or missing buffer');
      }
   }

   private assertValidGroup(group: string): asserts group is FileStorageGroup {
      if (!['images', 'docs', 'videos', 'audios'].includes(group)) {
         throw new BadRequestException('Invalid file group');
      }
   }

   private classifyFile(file: MulterFile): {
      group: FileStorageGroup;
      domainType: StoredFileDomainType;
   } {
      const mimeType = file.mimetype?.toLowerCase() ?? '';
      const extension = extname(file.originalname).toLowerCase();

      if (mimeType.startsWith('image/')) {
         return { group: 'images', domainType: 'image' };
      }

      if (mimeType.startsWith('audio/')) {
         return { group: 'audios', domainType: 'audio' };
      }

      if (mimeType.startsWith('video/')) {
         return { group: 'videos', domainType: 'video' };
      }

      if (this.docMimeTypes.has(mimeType) || this.docExtensions.has(extension)) {
         return { group: 'docs', domainType: 'document' };
      }

      throw new UnsupportedMediaTypeException(
         `Unsupported file type for local storage: ${file.mimetype}`,
      );
   }

   private groupToDomainType(group: FileStorageGroup): StoredFileDomainType {
      if (group === 'images') {
         return 'image';
      }

      if (group === 'docs') {
         return 'document';
      }

      if (group === 'videos') {
         return 'video';
      }

      return 'audio';
   }

   private sanitizeBaseName(originalName: string): string {
      const withoutExtension = basename(originalName, extname(originalName));
      const cleaned = withoutExtension
         .toLowerCase()
         .replace(/[^a-z0-9-_]+/g, '-')
         .replace(/^-+|-+$/g, '');

      return cleaned || 'file';
   }

   private resolveExtension(file: MulterFile): string {
      const fromName = extname(file.originalname).toLowerCase();
      const validNameExtension = /^\.[a-z0-9]{1,10}$/.test(fromName)
         ? fromName
         : '';

      if (validNameExtension) {
         return validNameExtension;
      }

      return this.extensionByMimeType[file.mimetype] ?? '';
   }

   private inferMimeType(filename: string): string {
      const extension = extname(filename).toLowerCase();
      return this.mimeFromExtension[extension] ?? 'application/octet-stream';
   }
}
