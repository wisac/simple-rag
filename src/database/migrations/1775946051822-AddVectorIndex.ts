import { MigrationInterface, QueryRunner } from "typeorm";

export class AddVectorIndex1775946051822 implements MigrationInterface {
   public async up(queryRunner: QueryRunner): Promise<void> {
      await queryRunner.query(`
      CREATE INDEX embedding_idx
      ON chunk
      USING ivfflat (embedding vector_cosine_ops)
      WITH (lists = 100);
    `);
   }

   public async down(queryRunner: QueryRunner): Promise<void> {
      await queryRunner.query(`
      DROP INDEX embedding_idx;
    `);
   }
}
