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

   @Post('save-text')
   @HttpCode(200)
   addText(@Body() payload: SaveTextDto) {
      return this.appService.saveText(payload);
   }

   @Post('save-file')
   @HttpCode(200)
   @UseInterceptors(
      FileUploadInterceptor(
         [MimeType.PDF, MimeType.PLAIN_TEXT, MimeType.CSV, MimeType.JSON],
         10 * 1024 * 1024,
      ),
   )
   uploadFiles(@UploadedFile() file: MulterFile) {
      return {
         originalName: file.originalname,
         mimeType: file.mimetype,
         size: file.size,
      };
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
