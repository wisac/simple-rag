import { Module } from '@nestjs/common';
import { RagService } from './rag.service';

@Module({
  controllers: [],
  providers: [RagService],
})
export class RagModule {}
