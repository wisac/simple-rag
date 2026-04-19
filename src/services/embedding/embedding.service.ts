import {
   BadRequestException,
   Injectable,
   InternalServerErrorException,
} from '@nestjs/common';
import {
   DEFAULT_EMBEDDING_TASK_TYPE,
   EmbeddingTaskType,
} from './embedding-task-type.type';
import { AiService } from '../ai/ai.service';
import { file } from 'zod';

@Injectable()
export class EmbeddingService {
   private static readonly TEXT_EMBEDDING_MODEL = 'gemini-embedding-001';
   private static readonly MULTIMODAL_EMBEDDING_MODEL =
      'gemini-embedding-2-preview';
   private static readonly OUTPUT_DIMENSIONALITY = 1536;

   constructor(private readonly aiService: AiService) {}

   async embedText(
      chunks: string[],
      taskType: EmbeddingTaskType = DEFAULT_EMBEDDING_TASK_TYPE,
   ): Promise<{ chunk: string; vector: number[] }[]> {
      if (!chunks || chunks.length === 0) {
         throw new BadRequestException('Text to embed cannot be empty');
      }

      const response = await this.aiService.getGemini().models.embedContent({
         model: EmbeddingService.TEXT_EMBEDDING_MODEL,
         contents: chunks,
         config: {
            outputDimensionality: EmbeddingService.OUTPUT_DIMENSIONALITY,
            taskType,
         },
      });

      const vectors = response.embeddings?.map((e) => e.values);

      if (!vectors || vectors.length === 0) {
         throw new InternalServerErrorException(
            'Embedding API returned an empty vector',
         );
      }

      return chunks.map((chunk, index) => {
         const vector = vectors[index];
         if (
            !vector ||
            vector.length !== EmbeddingService.OUTPUT_DIMENSIONALITY
         ) {
            throw new InternalServerErrorException(
               `Invalid embedding vector for chunk: "${chunk}". Expected dimensionality: ${EmbeddingService.OUTPUT_DIMENSIONALITY}, but got: ${vector?.length}`,
            );
         }

         return {
            chunk: chunk,
            vector: this.normalizeVector(vector),
         };
      });
   }

   
   async embedFile(
      fileChunks: { dataBase64: string; mimeType: string, chunkIndex: number }[],
      taskType: EmbeddingTaskType = DEFAULT_EMBEDDING_TASK_TYPE,
   ) {
      if (!fileChunks || fileChunks.length === 0) {
         throw new BadRequestException('File chunks to embed cannot be empty');
      }

      const contents = fileChunks.map((chunk) => ({
         inlineData: {
            mimeType: chunk.mimeType,
            data: chunk.dataBase64,
         },
      }));

      const response = await this.aiService.getGemini().models.embedContent({
         model: EmbeddingService.MULTIMODAL_EMBEDDING_MODEL,
         contents: contents,
         config: {
            outputDimensionality: EmbeddingService.OUTPUT_DIMENSIONALITY,
            taskType,
         },
      });

      const vectors = response.embeddings?.map((e) => e.values);

      if (!vectors || vectors.length === 0) {
         throw new InternalServerErrorException(
            'Embedding API returned an empty vector',
         );
      }

      return fileChunks.map((chunk, index) => {
         const vector = vectors[index];
         if (
            !vector ||
            vector.length !== EmbeddingService.OUTPUT_DIMENSIONALITY
         ) {
            throw new InternalServerErrorException(
               `Invalid embedding vector for file chunk at index ${index}. Expected dimensionality: ${EmbeddingService.OUTPUT_DIMENSIONALITY}, but got: ${vector?.length}`,
            );
         }

         return {
            fileChunkIndex: chunk.chunkIndex,
            vector: this.normalizeVector(vector),
         };
      });
   }

   private normalizeVector(vector: number[]): number[] {
      let sumSquares = 0;

      for (const value of vector) {
         sumSquares += value * value;
      }

      const norm = Math.sqrt(sumSquares);

      if (!Number.isFinite(norm) || norm === 0) {
         throw new InternalServerErrorException(
            'Embedding API returned a non-normalizable vector',
         );
      }

      return vector.map((value) => value / norm);
   }
}
