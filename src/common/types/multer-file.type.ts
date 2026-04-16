export type MulterFile = {
   originalname: string;
   mimetype: string;
   size: number;
   buffer: Buffer;
};


export type SourceType = 'text' | 'file';