import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { config } from 'dotenv';
import type { AppConfig } from '../config';

config({ path: '.env.local' });
config();

const appConfig = {
   DB_HOST: process.env.DB_HOST?.trim() || 'localhost',
   DB_PORT: Number(process.env.DB_PORT) || 5432,
   DB_USERNAME: process.env.DB_USERNAME?.trim() || 'postgres',
   DB_PASSWORD: process.env.DB_PASSWORD?.trim() || 'postgres',
   DB_NAME: process.env.DB_NAME?.trim() || 'simple_rag',
   DB_LOGGING: ['true', '1', 'yes', 'on'].includes(
      process.env.DB_LOGGING?.trim().toLowerCase() || '',
   ),
} as Pick<
   AppConfig,
   | 'DB_HOST'
   | 'DB_PORT'
   | 'DB_USERNAME'
   | 'DB_PASSWORD'
   | 'DB_NAME'
   | 'DB_LOGGING'
>;

export const AppDataSource = new DataSource({
   type: 'postgres',
   host: appConfig.DB_HOST,
   port: appConfig.DB_PORT,
   username: appConfig.DB_USERNAME,
   password: appConfig.DB_PASSWORD,
   database: appConfig.DB_NAME,
   entities: [__dirname + '/entities/*{.ts,.js}'],
   migrations: [__dirname + '/migrations/*{.ts,.js}'],
   logging: appConfig.DB_LOGGING,
});
