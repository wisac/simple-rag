import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity()
export class OriginalText {
   @PrimaryGeneratedColumn('increment')
   id: number;

   @Column('text')
   content: string;

   @CreateDateColumn()
   createdAt: Date;

   @CreateDateColumn()
   updatedAt: Date;
}