import {
   Injectable,
   InternalServerErrorException,
   UnsupportedMediaTypeException,
} from '@nestjs/common';
import { AiService } from '../ai/ai.service';

@Injectable()
export class FileTranscriptionService {
   constructor(private readonly aiService: AiService) {}
   private readonly MODEL = 'gemini-2.5-flash-lite';

   private getFileType(mimeType: string): 'document' | 'audio' | 'video' {
      if (mimeType.startsWith('image/') || mimeType === 'application/pdf') {
         return 'document';
      } else if (mimeType.startsWith('audio/')) {
         return 'audio';
      } else if (mimeType.startsWith('video/')) {
         return 'video';
      }

      throw new UnsupportedMediaTypeException(
         `Unsupported file type: ${mimeType}`,
      );
   }

   async transcribeFile(file: { buffer: Buffer; mimeType: string }) {
      const fileType = this.getFileType(file.mimeType);

      if (fileType === 'document') {
         return this.transcribeDocumentFile({
            buffer: file.buffer,
            mimetype: file.mimeType,
         });
      } else if (fileType === 'audio') {
         return this.transcribeAudioFile({
            buffer: file.buffer,
            mimetype: file.mimeType,
         });
      } else if (fileType === 'video') {
         return this.transcribeVideoFile({
            buffer: file.buffer,
            mimetype: file.mimeType,
         });
      }
      throw new UnsupportedMediaTypeException(
         `Unsupported file type for transcription: ${file.mimeType}`,   
      );
   }

   private async transcribeWithPrompt(
      file: { buffer: Buffer; mimetype: string },
      prompt: string,
   ) {
      const response = await this.aiService.getGemini().models.generateContent({
         model: this.MODEL,
         contents: [
            {
               role: 'user',
               parts: [
                  {
                     text: prompt,
                  },
                  {
                     inlineData: {
                        data: file.buffer.toString('base64'),
                        mimeType: file.mimetype,
                     },
                  },
               ],
            },
         ],
      });

      const transcription =
         response.candidates?.[0]?.content?.parts
            ?.map((part) => part.text ?? '')
            .join('')
            .trim() ?? '';

      if (!transcription) {
         throw new InternalServerErrorException(
            'Transcription API returned empty text',
         );
      }

      return {
         transcription,
         file,
      };
   }

   private async transcribeDocumentFile(file: {
      buffer: Buffer;
      mimetype: string;
   }) {
      return this.transcribeWithPrompt(
         file,
         'Please extract and transcribe the document content. Return only the transcribed text with no preamble, markdown, or extra commentary.',
      );
   }

   private async transcribeAudioFile(file: {
      buffer: Buffer;
      mimetype: string;
   }) {
      return this.transcribeWithPrompt(
         file,
         'Please transcribe the audio and return only the final transcription text with no preamble or extra formatting.',
      );
   }

   private async transcribeVideoFile(file: {
      buffer: Buffer;
      mimetype: string;
   }) {
      return this.transcribeWithPrompt(
         file,
         'Please transcribe the spoken and visible textual content from the video and return only the final transcription text.',
      );
   }
}
