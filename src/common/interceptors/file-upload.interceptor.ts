import {
   BadRequestException,
   Injectable,
   NestInterceptor,
   Type,
   UnsupportedMediaTypeException,
   mixin,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';

export function FileUploadInterceptor(
   mimeTypes: string[],
   maxFileSize: number,
): Type<NestInterceptor> {
   if (!mimeTypes.length) {
      throw new BadRequestException(
         'mimeTypes must contain at least one value',
      );
   }

   if (!Number.isInteger(maxFileSize) || maxFileSize < 1) {
      throw new BadRequestException('maxFileSize must be a positive integer');
   }

   @Injectable()
   class MixinFileUploadInterceptor implements NestInterceptor {
      private readonly fileInterceptor: NestInterceptor;

      constructor() {
         const interceptor = FileInterceptor('file', {
            limits: {
               fileSize: maxFileSize,
            },
            fileFilter: (_request, file, callback) => {
               if (!mimeTypes.includes(file.mimetype)) {
                  callback(
                     new UnsupportedMediaTypeException(
                        `Unsupported file type: ${file.mimetype}`,
                     ),
                     false,
                  );
                  return;
               }

               callback(null, true);
            },
         });

         this.fileInterceptor = new interceptor();
      }

      intercept(...args: Parameters<NestInterceptor['intercept']>) {
         return this.fileInterceptor.intercept(...args);
      }
   }

   return mixin(MixinFileUploadInterceptor);
}
