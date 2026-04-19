import {
	BadRequestException,
	Injectable,
	UnsupportedMediaTypeException,
} from '@nestjs/common';
import { execFile } from 'child_process';
import { mkdtemp, readFile, rm, writeFile } from 'fs/promises';
import { extname, join, parse } from 'path';
import { tmpdir } from 'os';
import { PDFDocument } from 'pdf-lib';
import ffmpegPath from 'ffmpeg-static';
import ffprobeStatic from 'ffprobe-static';
import type { MulterFile } from '../../common/types/multer-file.type';

interface ProbeStream {
	codec_type?: string;
	codec_name?: string;
}

interface ProbeResult {
	format?: {
		duration?: string;
	};
	streams?: ProbeStream[];
}

type FileKind = 'audio' | 'video' | 'pdf';

export interface SplitFileChunk {
	index: number;
	filename: string;
	mimeType: string;
	buffer: Buffer;
	metadata: {
		startSeconds?: number;
		endSeconds?: number;
		durationSeconds?: number;
		pageNumber?: number;
		frameTimestampsSeconds?: number[];
		codec?: string;
	};
}

export interface SplitFileResult {
	fileType: FileKind;
	totalChunks: number;
	chunks: SplitFileChunk[];
}

@Injectable()
export class FileSplitterService {
	private static readonly MAX_AUDIO_DURATION_SECONDS = 80;
	private static readonly MAX_VIDEO_DURATION_SECONDS = 120;
	private static readonly MAX_VIDEO_FRAMES = 32;

	private static readonly SUPPORTED_AUDIO_MIME_TYPES = new Set([
		'audio/mpeg',
		'audio/wav',
		'audio/x-wav',
	]);
	private static readonly SUPPORTED_AUDIO_EXTENSIONS = new Set([
		'.mp3',
		'.wav',
	]);

	private static readonly SUPPORTED_VIDEO_MIME_TYPES = new Set([
		'video/mp4',
		'video/quicktime',
	]);
	private static readonly SUPPORTED_VIDEO_EXTENSIONS = new Set([
		'.mp4',
		'.mov',
	]);
	private static readonly SUPPORTED_VIDEO_CODECS = new Set([
		'h264',
		'hevc',
		'av1',
		'vp9',
	]);

	async splitFile(file: MulterFile): Promise<SplitFileResult> {
		const extension = extname(file.originalname).toLowerCase();

		if (file.mimetype === 'application/pdf' || extension === '.pdf') {
			return this.splitPdfFile(file);
		}

		if (
			FileSplitterService.SUPPORTED_AUDIO_MIME_TYPES.has(file.mimetype) ||
			FileSplitterService.SUPPORTED_AUDIO_EXTENSIONS.has(extension)
		) {
			return this.splitAudioFile(file);
		}

		if (
			FileSplitterService.SUPPORTED_VIDEO_MIME_TYPES.has(file.mimetype) ||
			FileSplitterService.SUPPORTED_VIDEO_EXTENSIONS.has(extension)
		) {
			return this.splitVideoFile(file);
		}

		throw new UnsupportedMediaTypeException(
			`Unsupported file type: ${file.mimetype}`,
		);
	}

private	async splitPdfFile(file: MulterFile): Promise<SplitFileResult> {
		this.assertHasBuffer(file);
		this.assertPdfFormat(file);

		const sourcePdf = await PDFDocument.load(file.buffer);
		const pageCount = sourcePdf.getPageCount();

		if (pageCount < 1) {
			throw new BadRequestException('PDF has no pages to split');
		}

		const chunks: SplitFileChunk[] = [];
		const fileBaseName = parse(file.originalname).name || 'document';

		for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
			const pagePdf = await PDFDocument.create();
			const [page] = await pagePdf.copyPages(sourcePdf, [pageIndex]);
			pagePdf.addPage(page);

			const pageBytes = await pagePdf.save();
			const pageNumber = pageIndex + 1;

			chunks.push({
				index: pageIndex,
				filename: `${fileBaseName}-page-${pageNumber}.pdf`,
				mimeType: 'application/pdf',
				buffer: Buffer.from(pageBytes),
				metadata: {
					pageNumber,
				},
			});
		}

		return {
			fileType: 'pdf',
			totalChunks: chunks.length,
			chunks,
		};
	}

 private	async splitAudioFile(file: MulterFile): Promise<SplitFileResult> {
		this.assertHasBuffer(file);
		this.assertAudioFormat(file);

		const extension = extname(file.originalname).toLowerCase() || '.mp3';
		const fileBaseName = parse(file.originalname).name || 'audio';

		return this.withMediaTempFiles(file, extension, async (inputPath) => {
			const probe = await this.probeMedia(inputPath);
			const durationSeconds = this.getDurationSeconds(probe);

			const chunks: SplitFileChunk[] = [];
			const chunkCount = Math.ceil(
				durationSeconds / FileSplitterService.MAX_AUDIO_DURATION_SECONDS,
			);

			for (let index = 0; index < chunkCount; index += 1) {
				const startSeconds =
					index * FileSplitterService.MAX_AUDIO_DURATION_SECONDS;
				const endSeconds = Math.min(
					durationSeconds,
					startSeconds + FileSplitterService.MAX_AUDIO_DURATION_SECONDS,
				);
				const segmentDuration = endSeconds - startSeconds;
				const outputPath = join(
					parse(inputPath).dir,
					`${fileBaseName}-part-${index + 1}${extension}`,
				);

				await this.runBinary(ffmpegPath, [
					'-y',
					'-i',
					inputPath,
					'-ss',
					startSeconds.toString(),
					'-t',
					segmentDuration.toString(),
					'-c',
					'copy',
					outputPath,
				]);

				chunks.push({
					index,
					filename: `${fileBaseName}-part-${index + 1}${extension}`,
					mimeType: file.mimetype,
					buffer: await readFile(outputPath),
					metadata: {
						startSeconds,
						endSeconds,
						durationSeconds: segmentDuration,
					},
				});
			}

			return {
				fileType: 'audio',
				totalChunks: chunks.length,
				chunks,
			};
		});
	}

	private	async splitVideoFile(file: MulterFile): Promise<SplitFileResult> {
		this.assertHasBuffer(file);
		this.assertVideoFormat(file);

		const extension = extname(file.originalname).toLowerCase() || '.mp4';
		const fileBaseName = parse(file.originalname).name || 'video';

		return this.withMediaTempFiles(file, extension, async (inputPath) => {
			const probe = await this.probeMedia(inputPath);
			const durationSeconds = this.getDurationSeconds(probe);

			const videoStream = probe.streams?.find(
				(stream) => stream.codec_type === 'video',
			);

			const codec = videoStream?.codec_name?.toLowerCase();
			if (!codec || !FileSplitterService.SUPPORTED_VIDEO_CODECS.has(codec)) {
				throw new UnsupportedMediaTypeException(
					`Unsupported video codec: ${codec ?? 'unknown'}`,
				);
			}

			const chunks: SplitFileChunk[] = [];
			const chunkCount = Math.ceil(
				durationSeconds / FileSplitterService.MAX_VIDEO_DURATION_SECONDS,
			);

			for (let index = 0; index < chunkCount; index += 1) {
				const startSeconds =
					index * FileSplitterService.MAX_VIDEO_DURATION_SECONDS;
				const endSeconds = Math.min(
					durationSeconds,
					startSeconds + FileSplitterService.MAX_VIDEO_DURATION_SECONDS,
				);
				const segmentDuration = endSeconds - startSeconds;
				const outputPath = join(
					parse(inputPath).dir,
					`${fileBaseName}-part-${index + 1}${extension}`,
				);

				await this.runBinary(ffmpegPath, [
					'-y',
					'-i',
					inputPath,
					'-ss',
					startSeconds.toString(),
					'-t',
					segmentDuration.toString(),
					'-map',
					'0:v:0',
					'-an',
					'-c',
					'copy',
					outputPath,
				]);

				chunks.push({
					index,
					filename: `${fileBaseName}-part-${index + 1}${extension}`,
					mimeType: file.mimetype,
					buffer: await readFile(outputPath),
					metadata: {
						startSeconds,
						endSeconds,
						durationSeconds: segmentDuration,
						frameTimestampsSeconds:
							this.getFrameSampleTimestamps(segmentDuration),
						codec,
					},
				});
			}

			return {
				fileType: 'video',
				totalChunks: chunks.length,
				chunks,
			};
		});
	}

	private async withMediaTempFiles<T>(
		file: MulterFile,
		extension: string,
		operation: (inputPath: string) => Promise<T>,
	): Promise<T> {
		const tempDir = await mkdtemp(join(tmpdir(), 'simple-rag-split-'));
		const inputPath = join(tempDir, `input${extension}`);

		await writeFile(inputPath, file.buffer);

		try {
			return await operation(inputPath);
		} finally {
			await rm(tempDir, { recursive: true, force: true });
		}
	}

	private async probeMedia(filePath: string): Promise<ProbeResult> {
		const output = await this.runBinary(ffprobeStatic.path, [
			'-v',
			'error',
			'-print_format',
			'json',
			'-show_streams',
			'-show_format',
			filePath,
		]);

		try {
			return JSON.parse(output) as ProbeResult;
		} catch {
			throw new BadRequestException('Failed to inspect media metadata');
		}
	}

	private getDurationSeconds(probe: ProbeResult): number {
		const duration = Number.parseFloat(probe.format?.duration ?? '');

		if (!Number.isFinite(duration) || duration <= 0) {
			throw new BadRequestException('Unable to determine media duration');
		}

		return duration;
	}

	private getFrameSampleTimestamps(durationSeconds: number): number[] {
		if (durationSeconds <= 0) {
			return [0];
		}

		if (durationSeconds <= FileSplitterService.MAX_VIDEO_FRAMES) {
			const frameCount = Math.max(1, Math.floor(durationSeconds));
			return Array.from({ length: frameCount }, (_, index) => index);
		}

		const interval = durationSeconds / FileSplitterService.MAX_VIDEO_FRAMES;
		return Array.from(
			{ length: FileSplitterService.MAX_VIDEO_FRAMES },
			(_, index) => Number(((index + 0.5) * interval).toFixed(3)),
		);
	}

	private assertHasBuffer(file: MulterFile): void {
		if (!file.buffer || file.buffer.length === 0) {
			throw new BadRequestException('File buffer is empty or missing');
		}
	}

	private assertPdfFormat(file: MulterFile): void {
		const extension = extname(file.originalname).toLowerCase();
		if (file.mimetype !== 'application/pdf' && extension !== '.pdf') {
			throw new UnsupportedMediaTypeException(
				'Unsupported PDF format. Expected application/pdf',
			);
		}
	}

	private assertAudioFormat(file: MulterFile): void {
		const extension = extname(file.originalname).toLowerCase();

		if (
			!FileSplitterService.SUPPORTED_AUDIO_MIME_TYPES.has(file.mimetype) &&
			!FileSplitterService.SUPPORTED_AUDIO_EXTENSIONS.has(extension)
		) {
			throw new UnsupportedMediaTypeException(
				`Unsupported audio format: ${file.mimetype}`,
			);
		}
	}

	private assertVideoFormat(file: MulterFile): void {
		const extension = extname(file.originalname).toLowerCase();

		if (
			!FileSplitterService.SUPPORTED_VIDEO_MIME_TYPES.has(file.mimetype) &&
			!FileSplitterService.SUPPORTED_VIDEO_EXTENSIONS.has(extension)
		) {
			throw new UnsupportedMediaTypeException(
				`Unsupported video format: ${file.mimetype}`,
			);
		}
	}

	private runBinary(binaryPath: string | null, args: string[]): Promise<string> {
		if (!binaryPath) {
			throw new BadRequestException('Required media binary is unavailable');
		}

		return new Promise((resolve, reject) => {
			execFile(binaryPath, args, (error, stdout, stderr) => {
				if (error) {
					reject(
						new BadRequestException(
							`Media processing failed: ${stderr || error.message}`,
						),
					);
					return;
				}

				resolve(stdout);
			});
		});
	}
}
