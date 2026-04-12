import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppConfig } from '../config';
import { Type } from 'class-transformer';

@Module({
   imports: [
      TypeOrmModule.forRootAsync({
         imports: [ConfigModule],
         inject: [ConfigService],
         useFactory: (configService: ConfigService) => {
            const appConfig = configService.getOrThrow<AppConfig>('app');

            return {
               type: 'postgres',
               host: appConfig.DB_HOST,
               port: appConfig.DB_PORT,
               username: appConfig.DB_USERNAME,
               password: appConfig.DB_PASSWORD,
               database: appConfig.DB_NAME,
               autoLoadEntities: true,
               // synchronize: appConfig.DB_SYNCHRONIZE,
               logging: appConfig.DB_LOGGING,
            };
         },
      }),
      // TypeOrmModule.forFeature([])
   ],
   exports: [TypeOrmModule],
})
export class DatabaseModule {}
