import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class SaveTextDto {
   @IsString()
   @IsNotEmpty()
   @MaxLength(10000)
   text: string;
}
