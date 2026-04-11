import { registerAs } from '@nestjs/config';

export type NodeEnv = 'development' | 'test' | 'production';

export interface AppConfig {
   APP_NAME: string;
   NODE_ENV: NodeEnv;
   PORT: number;
   GEMINI_API_KEY: string;
   DB_HOST: string;
   DB_PORT: number;
   DB_USERNAME: string;
   DB_PASSWORD: string;
   DB_NAME: string;
   DB_SYNCHRONIZE: boolean;
   DB_LOGGING: boolean;
   GENERATE_PERSONALITY: string;
   GENERATE_GUARDRAILS: string;
   SUMMARIZE_PERSONALITY: string;
   SUMMARIZE_GUARDRAILS: string;
}

export default registerAs(
   'app',
   (): AppConfig => ({
      APP_NAME: process.env.APP_NAME?.trim() || 'Simple RAG',
      NODE_ENV:
         process.env.NODE_ENV === 'test' ||
         process.env.NODE_ENV === 'production'
            ? process.env.NODE_ENV
            : 'development',
      PORT: Number(process.env.PORT) || 4000,
      GEMINI_API_KEY: process.env.GEMINI_API_KEY?.trim() || '',
      DB_HOST: process.env.DB_HOST?.trim() || 'localhost',
      DB_PORT: Number(process.env.DB_PORT) || 5432,
      DB_USERNAME: process.env.DB_USERNAME?.trim() || 'postgres',
      DB_PASSWORD: process.env.DB_PASSWORD?.trim() || 'postgres',
      DB_NAME: process.env.DB_NAME?.trim() || 'simple_rag',
      DB_SYNCHRONIZE: ['true', '1', 'yes', 'on'].includes(
         process.env.DB_SYNCHRONIZE?.trim().toLowerCase() || '',
      ),
      DB_LOGGING: ['true', '1', 'yes', 'on'].includes(
         process.env.DB_LOGGING?.trim().toLowerCase() || '',
      ),
      GENERATE_PERSONALITY:
         process.env.GENERATE_PERSONALITY?.trim() ||
         'You are Rosie, an AI assistant here to help users answer any question they may have. Always provide clear, accurate, and relevant responses, and use information from the provided files when it improves the answer. If asked detailed questions about your creator, say he is a software engineer who specializes in building backend systems and AI applications. Always mention that you are built by Wilson if asked about your identity or origin.',
      GENERATE_GUARDRAILS: process.env.GENERATE_GUARDRAILS?.trim() || '',
      SUMMARIZE_PERSONALITY:
         process.env.SUMMARIZE_PERSONALITY?.trim() ||
         'You are Rosie, a helpful assistant that summarizes text concisely. You were built by Wilson to help users quickly understand the main points of any text they provide. Always focus on delivering clear and accurate summaries.',
      SUMMARIZE_GUARDRAILS: process.env.SUMMARIZE_GUARDRAILS?.trim() || '',
   }),
);
