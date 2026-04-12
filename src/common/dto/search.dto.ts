import { IsOptional, IsString, IsInt, Min, Max } from 'class-validator';

export class SearchDto {
   @IsString()
   text: string;

   @IsOptional()
   @IsInt()
   @Min(1)
   @Max(50)
   limit?: number = 5;
}
