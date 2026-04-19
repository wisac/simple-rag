import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import appConfig from './config';
import { DatabaseModule } from './database/database.module';
import { AiService } from './services/ai/ai.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OriginalText } from './database/entities/original-text.entity';
import { OriginalFile } from './database/entities/original-file.entity';
import { Chunk } from './database/entities/chunk.entity';
import { ChunkingService } from './services/chunking/chunking.service';
import { EmbeddingService } from './services/embedding/embedding.service';
import { FileSplitterService } from './services/file-loading/file-splitter.service';
import { FileStorageService } from './services/file-storage/file-storage.service';
import { RetrievalService } from './services/retrieval/retrieval.service';
import { FileTranscriptionService } from './services/file-loading/file-transcription.service';

@Module({
   imports: [
      ConfigModule.forRoot({
         isGlobal: true,
         load: [appConfig],
         envFilePath: ['.env.local', '.env'],
      }),
      DatabaseModule,
      TypeOrmModule.forFeature([OriginalText, OriginalFile, Chunk]),
   ],
   controllers: [AppController],
   providers: [
      AppService,
      AiService,
      ChunkingService,
      EmbeddingService,
      FileSplitterService,
      FileStorageService,
      RetrievalService,
      FileTranscriptionService,
   ],
})
export class AppModule {}
