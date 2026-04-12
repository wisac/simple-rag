import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity()
export class OriginalText {
   @PrimaryGeneratedColumn('increment')
   id: number;

   @Column('text')
   content: string;

   @Column('jsonb', { nullable: true })
   createdAt: Date;

   @Column('jsonb', { nullable: true })
   updatedAt: Date;
}
