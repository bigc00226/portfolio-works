import { Body, Controller, Post } from '@nestjs/common';
import { clock } from './clock.js';

/** 開発用：アプリの時計を合わせる（デモ・確認用。本番では読み込まない） */
@Controller('dev')
export class DevController {
  @Post('clock')
  set(@Body() body: { at: string }) {
    clock.set(body.at);
    return { now: clock.now().toISOString() };
  }
}
