import { Column, CreateDateColumn, PrimaryGeneratedColumn } from "typeorm";

export class  DocumentChunk { 

   @PrimaryGeneratedColumn("increment")
   id: number

   @Column("text")
   content: string;

   @Column("vector", { length: 1536, nullable: true })
   embedding: number[];

   sourceType: "text" | "file";
   
   @Column({ nullable: true })
   sourceId: number;

  @CreateDateColumn()
   createdAt: Date;
   
   @CreateDateColumn()
   updatedAt: Date;

}