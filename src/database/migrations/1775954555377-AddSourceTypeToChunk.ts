import { MigrationInterface, QueryRunner } from "typeorm";

export class AddSourceTypeToChunk1775954555377 implements MigrationInterface {
    name = 'AddSourceTypeToChunk1775954555377'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "chunk" ADD "sourceType" character varying NOT NULL DEFAULT 'text'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "chunk" DROP COLUMN "sourceType"`);
    }

}
