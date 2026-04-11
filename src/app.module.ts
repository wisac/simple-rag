import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import appConfig from './config';
import { DatabaseModule } from './database/database.module';
import { RagModule } from './rag/rag.module';

@Module({
   imports: [
      ConfigModule.forRoot({
         isGlobal: true,
         load: [appConfig],
         envFilePath: ['.env.local', '.env'],
      }),
      DatabaseModule,
      RagModule,
   ],
   controllers: [AppController],
   providers: [AppService],
})
export class AppModule {}
