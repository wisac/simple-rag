import {
   Body,
   Controller,
   Get,
   HttpCode,
   Post,
   UploadedFile,
   UseInterceptors,
} from '@nestjs/common';
import { AppService } from './app.service';
import { MimeType } from './common/enums/mime-type.enum';
import { FileUploadInterceptor } from './common/interceptors/file-upload.interceptor';
import { SaveTextDto } from './common/dto/save-text.dto';
import { SearchDto } from './common/dto/search.dto';
import { AskQuestionDto } from './common/dto/ask-question.dto';
import type { MulterFile } from './common/types/multer-file.type';

@Controller()
export class AppController {
   constructor(private readonly appService: AppService) {}

   @Get()
   health(): string {
      return 'OK';
   }

   @Post('add-text-knowledge')
   @HttpCode(200)
   addText(@Body() payload: SaveTextDto) {
      return this.appService.addTextKnowledge(payload);
   }

   @Post('add-file-knowledge')
   @HttpCode(200)
   @UseInterceptors(
      FileUploadInterceptor(
         [
            MimeType.PDF,
            MimeType.MP3,
            MimeType.WAV,
            MimeType.WAV_X,
            MimeType.MP4,
            MimeType.MOV,
         ],
         10 * 1024 * 1024,
      ),
   )
   addFileKnowledge(@UploadedFile() file: MulterFile) {
      return this.appService.addFileKnowledge(file);
   }

   @Post('search')
   @HttpCode(200)
   searchChunks(@Body() payload: SearchDto) {
      return this.appService.searchContent(payload);
   }

   @Post('ask')
   @HttpCode(200)
   askQuestion(@Body() payload: AskQuestionDto) {
      return this.appService.askQuestion(payload);
   }
}
