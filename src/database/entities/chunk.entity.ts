import {
   Column,
   CreateDateColumn,
   Entity,
   EntityManager,
   Equal,
   Index,
   PrimaryGeneratedColumn,
} from 'typeorm';
import type { SourceType } from '../../common/types/multer-file.type';
import { OriginalFile } from './original-file.entity';
import { OriginalText } from './original-text.entity';

@Entity()
export class Chunk {
   @PrimaryGeneratedColumn('increment')
   id: number;

   @Column('text')
   content: string;

   @Column('vector', { length: 1536, nullable: true })
   embedding: number[];

   @Column("varchar")
   sourceType: SourceType;

   @Column({ nullable: true })
   sourceId: number;

   sourceReference: OriginalFile | OriginalText | null // virtual field

   @CreateDateColumn()
   createdAt: Date;

   @CreateDateColumn()
   updatedAt: Date;


  async loadSourceReference(manager: EntityManager) {
      if (this.sourceType === "text") {
         this.sourceReference = await manager.findOne(OriginalText, {
            where: {
               id: Equal(this.sourceId)
            }
         })
      }
     
     if (this.sourceType === 'file') {
        this.sourceReference = await manager.findOne(OriginalFile, {
           where: {
              id: Equal(this.sourceId),
           },
        });
     }
     
   }
}
