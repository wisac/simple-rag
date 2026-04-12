import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Chunk } from '../../database/entities/chunk.entity';
import { EmbeddingService } from '../embedding/embedding.service';
import { SourceType } from '../../common/types/multer-file.type';

interface SimilarityResultRow {
   id: number;
   content: string;
   sourceId: number | null;
   sourceType: SourceType;
   createdAt: Date;
   updatedAt: Date;
   score: number;
}

export type RetrievedChunk = Chunk & { score: number };

@Injectable()
export class RetrievalService {
   constructor(
      @InjectRepository(Chunk)
      private readonly chunkRepository: Repository<Chunk>,
      private readonly embeddingService: EmbeddingService,
   ) {}

   async retrieveRelevantChunks(
      query: string,
      limit = 5,
   ): Promise<RetrievedChunk[]> {
      const normalizedQuery = query?.trim();

      if (!normalizedQuery) {
         throw new BadRequestException('Query cannot be empty');
      }

      if (!Number.isInteger(limit) || limit <= 0 || limit > 50) {
         throw new BadRequestException(
            'limit must be an integer between 1 and 50',
         );
      }

      const [queryEmbedding] = await this.embeddingService.embedText([
         normalizedQuery,
      ]);
      const relevantChunks = await this.similaritySearch(
         queryEmbedding.vector,
         limit,
      );

      await Promise.all(
         relevantChunks.map(async (chunk) => {
            if (chunk.sourceId == null) {
               chunk.sourceReference = null;
               return;
            }

            await chunk.loadSourceReference(this.chunkRepository.manager);
            chunk.sourceReference = chunk.sourceReference ?? null;
         }),
      );

      return relevantChunks;
   }

   private async similaritySearch(
      embedding: number[],
      limit: number,
   ): Promise<RetrievedChunk[]> {
      const vectorLiteral = `[${embedding.join(',')}]`;

      const rows = await this.chunkRepository.query<SimilarityResultRow[]>(
         `
         SELECT
            c.id,
            c.content,
            c."sourceId",
            c."sourceType",
            c."createdAt",
            c."updatedAt",
            (1 - (c.embedding <=> $1::vector)) AS score
         FROM chunk c
         WHERE c.embedding IS NOT NULL
         ORDER BY c.embedding <=> $1::vector
         LIMIT $2
         `,
         [vectorLiteral, limit],
      );

      return rows.map((row) => {
         const chunk = this.chunkRepository.create({
            id: row.id,
            content: row.content,
            sourceId: row.sourceId ?? undefined,
            sourceType: row.sourceType,
            createdAt: new Date(row.createdAt),
            updatedAt: new Date(row.updatedAt),
         });

         return Object.assign(chunk, {
            score: Number(row.score),
            sourceReference: null,
         });
      });

   }
}
