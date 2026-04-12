import { MigrationInterface, QueryRunner } from "typeorm";

export class InitialMigration1775946034426 implements MigrationInterface {
    name = 'InitialMigration1775946034426'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "original_text" ("id" SERIAL NOT NULL, "content" text NOT NULL, "createdAt" jsonb, "updatedAt" jsonb, CONSTRAINT "PK_ef734161ea7c326fedf699309f9" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "original_file" ("id" SERIAL NOT NULL, "filename" character varying NOT NULL, "mimeType" character varying NOT NULL, "type" character varying(50) NOT NULL, "size" integer NOT NULL, CONSTRAINT "PK_36b46d232307066b3a2c9ea3a1d" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "chunk" ("id" SERIAL NOT NULL, "content" text NOT NULL, "embedding" vector(1536), "sourceId" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_444ba832a2c514629d265d81b5f" PRIMARY KEY ("id"))`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "chunk"`);
        await queryRunner.query(`DROP TABLE "original_file"`);
        await queryRunner.query(`DROP TABLE "original_text"`);
    }

}
