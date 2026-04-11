import { Injectable } from '@nestjs/common';
import { SaveTextDto } from './common/dto/save-text.dto';

@Injectable()
export class AppService {
   saveText(payload: SaveTextDto): { message: string } {
      throw new Error('Method not implemented.');
   }
}
