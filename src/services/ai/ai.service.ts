import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI } from '@google/genai';
import { AppConfig } from '../../config';

@Injectable()
export class AiService {
   private readonly gemini: GoogleGenAI;

   constructor(private readonly configService: ConfigService) {
      const appConfig = this.configService.getOrThrow<AppConfig>('app');

      if (!appConfig.GEMINI_API_KEY) {
         throw new Error('GEMINI_API_KEY is required to initialize Gemini API');
      }

      this.gemini = new GoogleGenAI({ apiKey: appConfig.GEMINI_API_KEY });
   }

   getGemini(): GoogleGenAI {
      return this.gemini;
   }
}
