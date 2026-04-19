import {
   Body,
   Controller,
   Get,
   HttpCode,
   Post,
   Res,
   UploadedFile,
   UseInterceptors,
} from '@nestjs/common';
import express from 'express';
import { AppService } from './app.service';
import { AskQuestionDto } from './common/dto/ask-question.dto';
import { SaveTextDto } from './common/dto/save-text.dto';
import { SearchDto } from './common/dto/search.dto';
import { MimeType } from './common/enums/mime-type.enum';
import { FileUploadInterceptor } from './common/interceptors/file-upload.interceptor';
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
   async askQuestion(
      @Body() payload: AskQuestionDto,
      @Res() res: express.Response,
   ) {
      const stream = await this.appService.askQuestion(payload);
      try {
         res.setHeader('Content-Type', 'text/event-stream');
         res.setHeader('Cache-Control', 'no-cache');
         res.setHeader('Connection', 'keep-alive');
         res.flushHeaders();

         for await (const chunk of stream) {
            if (!chunk.text) {
               continue;
            }

            res.write(`data: ${JSON.stringify({ text: chunk.text })}\n\n`);
         }

         res.write('event: done\ndata: [DONE]\n\n');
      } catch (error) {
         const message =
            error instanceof Error
               ? error.message
               : 'Failed to generate content';

         res.write(`event: error\ndata: ${JSON.stringify({ message })}\n\n`);
      } finally {
         res.end();
      }
   }
}
