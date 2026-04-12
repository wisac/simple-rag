import {
   BadRequestException,
   Injectable,
   InternalServerErrorException,
} from '@nestjs/common';
import { AiService } from '../ai/ai.service';

@Injectable()
export class EmbeddingService {
   private static readonly TEXT_EMBEDDING_MODEL = 'gemini-embedding-001';
   private static readonly OUTPUT_DIMENSIONALITY = 1536;

   constructor(private readonly aiService: AiService) {}

   async embedText(
      chunks: string[],
   ): Promise<{ chunk: string; vector: number[] }[]> {
      if (!chunks || chunks.length === 0) {
         throw new BadRequestException('Text to embed cannot be empty');
      }

      const response = await this.aiService.getGemini().models.embedContent({
         model: EmbeddingService.TEXT_EMBEDDING_MODEL,
         contents: chunks,
         config: {
            outputDimensionality: EmbeddingService.OUTPUT_DIMENSIONALITY,
            taskType: 'RETRIEVAL_QUERY',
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
}
