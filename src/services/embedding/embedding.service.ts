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

@Injectable()
export class EmbeddingService {
   private static readonly TEXT_EMBEDDING_MODEL = 'gemini-embedding-001';
   private static readonly MULTIMODAL_EMBEDDING_MODEL = 'gemini-embedding-2-preview';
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
            vector: vector,
         };
      });
   }

   async embedFile(
      fileChunks: { content: string; mimeType: string }[],
      taskType: EmbeddingTaskType = DEFAULT_EMBEDDING_TASK_TYPE,
   )
   {
      
      const contents = fileChunks.map((chunk) => ({
         inlineData: {
            mimeType: chunk.mimeType,
            data: Buffer.from(chunk.content, 'utf-8').toString('base64'),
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
               `Invalid embedding vector for file chunk with mimeType: "${chunk.mimeType}". Expected dimensionality: ${EmbeddingService.OUTPUT_DIMENSIONALITY}, but got: ${vector?.length}`,
            );
         }

         return {
            content: chunk.content,
            mimeType: chunk.mimeType,
            vector: vector,
         };
      });
   }

}
