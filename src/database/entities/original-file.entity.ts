import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity()
export class OriginalFile {
   @PrimaryGeneratedColumn('increment')
   id: number;

   @Column()
   filename: string;

   @Column()
   mimeType: string;

   @Column('varchar', { length: 50 })
   type: 'image' | 'document' | 'audio' | 'video' | 'other';

   @Column()
   size: number;

   @CreateDateColumn()
   createdAt: Date;

   @CreateDateColumn()
   updatedAt: Date;
}
