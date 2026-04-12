import { MigrationInterface, QueryRunner } from "typeorm";

export class AddDateColums1775954698810 implements MigrationInterface {
    name = 'AddDateColums1775954698810'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "original_file" ADD "createdAt" TIMESTAMP NOT NULL DEFAULT now()`);
        await queryRunner.query(`ALTER TABLE "original_file" ADD "updatedAt" TIMESTAMP NOT NULL DEFAULT now()`);
        await queryRunner.query(`ALTER TABLE "original_text" DROP COLUMN "createdAt"`);
        await queryRunner.query(`ALTER TABLE "original_text" ADD "createdAt" TIMESTAMP NOT NULL DEFAULT now()`);
        await queryRunner.query(`ALTER TABLE "original_text" DROP COLUMN "updatedAt"`);
        await queryRunner.query(`ALTER TABLE "original_text" ADD "updatedAt" TIMESTAMP NOT NULL DEFAULT now()`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "original_text" DROP COLUMN "updatedAt"`);
        await queryRunner.query(`ALTER TABLE "original_text" ADD "updatedAt" jsonb`);
        await queryRunner.query(`ALTER TABLE "original_text" DROP COLUMN "createdAt"`);
        await queryRunner.query(`ALTER TABLE "original_text" ADD "createdAt" jsonb`);
        await queryRunner.query(`ALTER TABLE "original_file" DROP COLUMN "updatedAt"`);
        await queryRunner.query(`ALTER TABLE "original_file" DROP COLUMN "createdAt"`);
    }

}
