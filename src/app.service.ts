import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AskQuestionDto } from './common/dto/ask-question.dto';
import { SaveTextDto } from './common/dto/save-text.dto';
import { SearchDto } from './common/dto/search.dto';
import { Chunk } from './database/entities/chunk.entity';
import { OriginalText } from './database/entities/original-text.entity';
import { AiService } from './services/ai/ai.service';
import { ChunkingService } from './services/chunking/chunking.service';
import { EmbeddingService } from './services/embedding/embedding.service';
import { RetrievalService } from './services/retrieval/retrieval.service';

@Injectable()
export class AppService {
   constructor(
      @InjectRepository(OriginalText)
      private readonly originalTextRepository: Repository<OriginalText>,
      @InjectRepository(Chunk)
      private readonly chunkRepository: Repository<Chunk>,
      private readonly chunkingService: ChunkingService,
      private readonly embeddingService: EmbeddingService,
      private readonly retrievalService: RetrievalService,
      private readonly aiService: AiService,
   ) {}

   async saveText(
      payload: SaveTextDto,
   ): Promise<{ message: string; textId: number; chunksSaved: number }> {
      const textContent = payload.text.trim();

      try {
         const chunks = this.chunkingService.chunkText(textContent);

         if (chunks.length === 0) {
            throw new UnprocessableEntityException(
               'No valid chunks could be created from the provided text.',
            );
         }

         const embeddings = await this.embeddingService.embedText(chunks);

         const { savedChunks, textId } =
            await this.chunkRepository.manager.transaction(async (manager) => {
               // Save the original text
               const originalText = await manager.save(
                  this.originalTextRepository.create({ content: textContent }),
               );

               // Save the chunks with their embeddings, linking them to the saved text
               const savedChunks = await manager.save(
                  this.chunkRepository.create(
                     embeddings.map(({ chunk, vector }) => ({
                        content: chunk,
                        embedding: vector,
                        sourceType: 'text',
                        sourceId: originalText.id,
                     })),
                  ),
               );
               return { savedChunks, textId: originalText.id };
            });

         return {
            message: 'Text, chunks, and embeddings saved successfully.',
            chunksSaved: savedChunks.length,
            textId: textId,
         };
      } catch (error) {
         console.error('Error saving text and chunks:', error);
         throw new UnprocessableEntityException(
            'An error occurred while processing the text. Please try again.',
         );
      }
   }

   async searchContent(payload: SearchDto) {
      try {
         const relevantChunks =
            await this.retrievalService.retrieveRelevantChunks({
               query: payload.text,
               limit: payload.limit,
            });
         return {
            chunks: relevantChunks.map((chunk) => ({
               id: chunk.id,
               content: chunk.content,
               score: chunk.score,
               sourceType: chunk.sourceType,
               sourceId: chunk.sourceId,
               sourceReference: chunk.sourceReference,
            })),
         };
      } catch (error) {
         console.error('Error searching chunks:', error);
         throw new UnprocessableEntityException(
            'An error occurred while searching. Please try again.',
         );
      }
   }

   async askQuestion(payload: AskQuestionDto) {
      try {
         const relevantChunks =
            await this.retrievalService.retrieveRelevantChunks({
               query: payload.question,
               limit: payload.contextLimit,
            });

         const contextText = relevantChunks
            .map((chunk, index) => `[Source ${index + 1}] ${chunk.content}`)
            .join('\n\n');

         const augmentedPrompt = `Context information from the knowledge base:${contextText}. Question: ${payload.question}. Please answer the question based on the context provided above.`;

         const systemPrompt =
            payload.systemPrompt ||
            'You are a helpful assistant that answers questions based on provided context. Only use the information provided in the context to answer. If the context does not contain enough information to answer the question, say so.';

         const gemini = this.aiService.getGemini();
         const result = await gemini.models.generateContent({
            model: 'gemini-2.5-flash-lite',
            contents: [
               {
                  role: 'user',
                  parts: [{ text: augmentedPrompt }],
               },
            ],
            config: {
               systemInstruction: {
                  parts: [{ text: systemPrompt }],
               },
            },
         });

         const responseText =
            result.candidates?.[0]?.content?.parts?.[0]?.text ||
            'No response generated';

         return {
            question: payload.question,
            answer: responseText,
            contextChunks: relevantChunks.length,
            sources: relevantChunks.map((chunk) => ({
               id: chunk.id,
               score: chunk.score,
               sourceType: chunk.sourceType,
               sourceId: chunk.sourceId,
            })),
         };
      } catch (error) {
         console.error('Error asking question:', error);
         throw new UnprocessableEntityException(
            'An error occurred while generating an answer. Please try again.',
         );
      }
   }
}
