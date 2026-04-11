import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

@Entity()
export class FileDocument { 

   @PrimaryGeneratedColumn("increment")
   id: number

   @Column()
   filename: string;

   @Column()
   mimeType: string;

   @Column("varchar" , { length: 50 })
   type: "image" | "document" | "audio" | "video" | "other";

   @Column()
   size: number;

   createdAt: Date;

   updatedAt: Date;

}