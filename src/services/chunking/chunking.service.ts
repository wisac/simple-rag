import { BadRequestException, Injectable } from '@nestjs/common';

interface TextUnit {
   text: string;
   tokenCount: number;
}

@Injectable()
export class ChunkingService {
   private static readonly DEFAULT_CHUNK_SIZE = 280;
   private static readonly DEFAULT_OVERLAP = 60;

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
      const units = this.buildTextUnits(content, chunkSize, overlap);

      if (units.length === 0) {
         return [];
      }

      const chunks: string[] = [];
      let currentUnits: TextUnit[] = [];
      let currentTokenCount = 0;

      for (const unit of units) {
         if (
            currentUnits.length === 0 ||
            currentTokenCount + unit.tokenCount <= chunkSize
         ) {
            currentUnits.push(unit);
            currentTokenCount += unit.tokenCount;
            continue;
         }

         chunks.push(currentUnits.map((item) => item.text).join(' ').trim());
         currentUnits = this.selectOverlapUnits(currentUnits, overlap);
         currentTokenCount = currentUnits.reduce(
            (sum, item) => sum + item.tokenCount,
            0,
         );

         while (
            currentUnits.length > 0 &&
            currentTokenCount + unit.tokenCount > chunkSize
         ) {
            const removed = currentUnits.shift();
            if (!removed) {
               break;
            }
            currentTokenCount -= removed.tokenCount;
         }

         currentUnits.push(unit);
         currentTokenCount += unit.tokenCount;
      }

      if (currentUnits.length > 0) {
         chunks.push(currentUnits.map((item) => item.text).join(' ').trim());
      }

      return chunks.filter((chunk) => chunk.length > 0);
   }

   private buildTextUnits(
      content: string,
      chunkSize: number,
      overlap: number,
   ): TextUnit[] {
      const paragraphs = content
         .split(/\n\s*\n/g)
         .map((paragraph) => paragraph.replace(/\s+/g, ' ').trim())
         .filter((paragraph) => paragraph.length > 0);

      const units: TextUnit[] = [];

      for (const paragraph of paragraphs) {
         const sentences = this.splitSentences(paragraph);

         for (const sentence of sentences) {
            const normalizedSentence = sentence.trim();
            if (!normalizedSentence) {
               continue;
            }

            const tokenCount = this.estimateTokenCount(normalizedSentence);
            if (tokenCount <= chunkSize) {
               units.push({ text: normalizedSentence, tokenCount });
               continue;
            }

            units.push(
               ...this.splitOversizedText(
                  normalizedSentence,
                  chunkSize,
                  overlap,
               ),
            );
         }
      }

      return units;
   }

   private splitSentences(paragraph: string): string[] {
      const SegmenterCtor = (globalThis as any).Intl?.Segmenter;

      if (SegmenterCtor) {
         const segmenter = new SegmenterCtor(undefined, {
            granularity: 'sentence',
         });
         const segments = Array.from(
            segmenter.segment(paragraph) as Iterable<{ segment: string }>,
         )
            .map((segment) => segment.segment.trim())
            .filter(Boolean);

         if (segments.length > 0) {
            return segments;
         }
      }

      return paragraph
         .split(/(?<=[.!?])\s+(?=[A-Z0-9])/g)
         .map((sentence) => sentence.trim())
         .filter(Boolean);
   }

   private splitOversizedText(
      text: string,
      chunkSize: number,
      overlap: number,
   ): TextUnit[] {
      const words = text.split(/\s+/).filter(Boolean);
      if (words.length === 0) {
         return [];
      }

      const step = Math.max(chunkSize - overlap, 1);
      const units: TextUnit[] = [];

      for (let start = 0; start < words.length; start += step) {
         const slice = words.slice(start, start + chunkSize);
         if (slice.length === 0) {
            continue;
         }

         const unitText = slice.join(' ');
         units.push({
            text: unitText,
            tokenCount: this.estimateTokenCount(unitText),
         });

         if (start + chunkSize >= words.length) {
            break;
         }
      }

      return units;
   }

   private selectOverlapUnits(units: TextUnit[], overlap: number): TextUnit[] {
      if (overlap <= 0 || units.length === 0) {
         return [];
      }

      const selected: TextUnit[] = [];
      let overlapCount = 0;

      for (let index = units.length - 1; index >= 0; index -= 1) {
         const unit = units[index];
         selected.unshift(unit);
         overlapCount += unit.tokenCount;

         if (overlapCount >= overlap) {
            break;
         }
      }

      return selected;
   }

   private estimateTokenCount(text: string): number {
      const tokens = text.match(/[A-Za-z0-9]+(?:'[A-Za-z0-9]+)?|[^\s]/g);
      return tokens?.length ?? 0;
   }
}
