import { IsOptional, IsString, IsInt, Min, Max } from 'class-validator';

export class AskQuestionDto {
   @IsString()
   question: string;

   @IsOptional()
   @IsInt()
   @Min(1)
   @Max(50)
   contextLimit?: number = 5;

   @IsOptional()
   @IsString()
   systemPrompt?: string;
}
