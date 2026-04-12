import { BadRequestException, Injectable } from '@nestjs/common';

@Injectable()
export class ChunkingService {
   private static readonly DEFAULT_CHUNK_SIZE = 700;
   private static readonly DEFAULT_OVERLAP = 120;

   chunkText(
      text: string,
      chunkSize = ChunkingService.DEFAULT_CHUNK_SIZE,
      overlap = ChunkingService.DEFAULT_OVERLAP,
   ): string[] {
      if (!text?.trim()) {
         return [];
      }

      if (!Number.isInteger(chunkSize) || chunkSize <= 0) {
         throw new BadRequestException('chunkSize must be a positive integer');
      }

      if (!Number.isInteger(overlap) || overlap < 0) {
         throw new BadRequestException(
            'overlap must be a non-negative integer',
         );
      }

      if (overlap >= chunkSize) {
         throw new BadRequestException('overlap must be less than chunkSize');
      }

      const content = text.trim();
      const chunks: string[] = [];
      let start = 0;

      while (start < content.length) {
         const maxEnd = Math.min(start + chunkSize, content.length);
         let end = maxEnd;

         if (maxEnd < content.length) {
            const lastWhitespace = content.lastIndexOf(' ', maxEnd);
            const minWordBoundary = start + Math.floor(chunkSize * 0.6);

            if (lastWhitespace > minWordBoundary) {
               end = lastWhitespace;
            }
         }

         if (end <= start) {
            end = maxEnd;
         }

         const chunk = content.slice(start, end).trim();
         if (chunk.length > 0) {
            chunks.push(chunk);
         }

         if (end >= content.length) {
            break;
         }

         start = Math.max(end - overlap, start + 1);
         while (start < content.length && content[start] === ' ') {
            start += 1;
         }
      }

      return chunks;
   }
}
