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
   private static readonly IVFFLAT_PROBES = 100;

   constructor(
      @InjectRepository(Chunk)
      private readonly chunkRepository: Repository<Chunk>,
      private readonly embeddingService: EmbeddingService,
   ) {}

   async retrieveRelevantChunks(params: {
      query: string;
      limit?: number;
      searchMethod?:
         | 'cosine'
         | 'euclidean'
         | 'filtered'
         | 'threshold'
         | 'hybrid';
      sourceFilter?: SourceType;
      threshold?: number;
   }): Promise<RetrievedChunk[]> {
      const {
         query,
         limit = 5,
         searchMethod = 'cosine',
         sourceFilter,
         threshold,
      } = params;

      const normalizedQuery = query?.trim();

      if (!normalizedQuery) {
         throw new BadRequestException('Query cannot be empty');
      }

      if (!Number.isInteger(limit) || limit <= 0 || limit > 50) {
         throw new BadRequestException(
            'limit must be an integer between 1 and 50',
         );
      }

      const [queryEmbedding] = await this.embeddingService.embedText(
         [normalizedQuery],
         'QUESTION_ANSWERING',
      );

      let relevantChunks: RetrievedChunk[] = [];

      switch (searchMethod) {
         case 'cosine':
            relevantChunks = await this.cosineSimilaritySearch(
               queryEmbedding.vector,
               limit,
            );
            break;
         case 'euclidean':
            relevantChunks = await this.euclideanSearch(
               queryEmbedding.vector,
               limit,
            );
            break;
         case 'filtered':
            relevantChunks = await this.filteredSimilaritySearch(
               queryEmbedding.vector,
               limit,
               sourceFilter ?? 'text',
            );
            break;
         case 'threshold':
            relevantChunks = await this.scoreThresholdSearch(
               queryEmbedding.vector,
               limit,
               threshold ?? 0.5,
            );
            break;
         case 'hybrid':
            relevantChunks = await this.hybridSearch(
               queryEmbedding.vector,
               normalizedQuery,
               limit,
            );
            break;
         default:
            throw new BadRequestException('Invalid search method');
      }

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
      return this.cosineSimilaritySearch(embedding, limit);
   }

   /**
    * Cosine similarity search using the <=> operator (default).
    * Measures the angle between vectors, effective for semantic similarity in embeddings.
    */
   private async cosineSimilaritySearch(
      embedding: number[],
      limit: number,
   ): Promise<RetrievedChunk[]> {
      const vectorLiteral = `[${embedding.join(',')}]`;

      const rows = await this.runVectorQuery(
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

      return this.mapRowsToChunks(rows);
   }

   /**
    * Euclidean distance search.
    * Measures straight-line distance between vectors, useful for magnitude-sensitive comparisons.
    */
   private async euclideanSearch(
      embedding: number[],
      limit: number,
   ): Promise<RetrievedChunk[]> {
      const vectorLiteral = `[${embedding.join(',')}]`;

      const rows = await this.runVectorQuery(
         `
         SELECT
            c.id,
            c.content,
            c."sourceId",
            c."sourceType",
            c."createdAt",
            c."updatedAt",
            (1 / (1 + (c.embedding <-> $1::vector))) AS score
         FROM chunk c
         WHERE c.embedding IS NOT NULL
         ORDER BY c.embedding <-> $1::vector
         LIMIT $2
         `,
         [vectorLiteral, limit],
      );

      return this.mapRowsToChunks(rows);
   }

   /**
    * Filtered similarity search by source type.
    * Restricts results to chunks from a specific source (e.g., 'file', 'text', 'url').
    */
   private async filteredSimilaritySearch(
      embedding: number[],
      limit: number,
      sourceType: SourceType,
   ): Promise<RetrievedChunk[]> {
      const vectorLiteral = `[${embedding.join(',')}]`;

      const rows = await this.runVectorQuery(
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
         WHERE c.embedding IS NOT NULL AND c."sourceType" = $3
         ORDER BY c.embedding <=> $1::vector
         LIMIT $2
         `,
         [vectorLiteral, limit, sourceType],
      );

      return this.mapRowsToChunks(rows);
   }

   /**
    * Similarity search with a minimum score threshold.
    * Returns only chunks that exceed the specified similarity score.
    */
   private async scoreThresholdSearch(
      embedding: number[],
      limit: number,
      minScore: number = 0.5,
   ): Promise<RetrievedChunk[]> {
      if (minScore < 0 || minScore > 1) {
         throw new BadRequestException('minScore must be between 0 and 1');
      }

      const vectorLiteral = `[${embedding.join(',')}]`;

      const rows = await this.runVectorQuery(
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
         WHERE c.embedding IS NOT NULL AND (1 - (c.embedding <=> $1::vector)) >= $3
         ORDER BY c.embedding <=> $1::vector
         LIMIT $2
         `,
         [vectorLiteral, limit, minScore],
      );

      return this.mapRowsToChunks(rows);
   }

   /**
    * Hybrid search combining vector similarity with exact text matching.
    * Prioritizes chunks that are both semantically similar and contain query terms.
    */
   private async hybridSearch(
      embedding: number[],
      queryText: string,
      limit: number,
      vectorWeight: number = 0.7,
   ): Promise<RetrievedChunk[]> {
      const vectorLiteral = `[${embedding.join(',')}]`;
      const textWeight = 1 - vectorWeight;

      const rows = await this.runVectorQuery(
         `
         SELECT
            c.id,
            c.content,
            c."sourceId",
            c."sourceType",
            c."createdAt",
            c."updatedAt",
            (
               $3 * (1 - (c.embedding <=> $1::vector)) +
               $4 * CASE 
                  WHEN c.content ILIKE $2 THEN 1.0
                  WHEN c.content ILIKE '%' || $2 || '%' THEN 0.5
                  ELSE 0
               END
            ) AS score
         FROM chunk c
         WHERE c.embedding IS NOT NULL
         ORDER BY score DESC
         LIMIT $5
         `,
         [vectorLiteral, queryText, vectorWeight, textWeight, limit],
      );

      return this.mapRowsToChunks(rows);
   }

   /**
    * Maps database rows to RetrievedChunk objects with similarity scores.
    */
   private mapRowsToChunks(rows: SimilarityResultRow[]): RetrievedChunk[] {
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

   private async runVectorQuery(
      sql: string,
      params: unknown[],
   ): Promise<SimilarityResultRow[]> {
      const queryRunner =
         this.chunkRepository.manager.connection.createQueryRunner();
      await queryRunner.connect();

      try {
         await queryRunner.startTransaction();
         await queryRunner.query(
            `SET LOCAL ivfflat.probes = ${RetrievalService.IVFFLAT_PROBES}`,
         );

         const rows = (await queryRunner.query(
            sql,
            params,
         )) as SimilarityResultRow[];

         await queryRunner.commitTransaction();
         return rows;
      } catch (error) {
         if (queryRunner.isTransactionActive) {
            await queryRunner.rollbackTransaction();
         }
         throw error;
      } finally {
         await queryRunner.release();
      }
   }
}
