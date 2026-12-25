import { Body, Controller, Get, Param, ParseIntPipe, Put } from '@nestjs/common';
import { Redis } from 'ioredis';
import { MenuService } from './menu.service.js';
 
@Controller('v1/restaurants/:rid/menu')
export class MenuController {
  private readonly redis = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379');

  constructor(private readonly menus: MenuService) {}
 
  @Get()
  async get(@Param('rid', ParseIntPipe) rid: number) {
    const key = `menu:${rid}`;
    const cached = await this.redis.get(key);

    if (cached) {
      return JSON.parse(cached);
    }

    console.log('cache miss', rid);

    const lockKey = `lock:${key}`;
    const acquiredLock = await this.redis.set(lockKey, '1', 'EX', 5, 'NX');

    if (acquiredLock === 'OK') {
      const menu = await this.menus.loadMenuFromDb(rid);
      const ttlSeconds = Number(process.env.MENU_CACHE_TTL_SECONDS ?? 60);
      await this.redis.set(key, JSON.stringify(menu), 'EX', ttlSeconds);
      await this.redis.del(lockKey);
      return menu;
    }

    for (let attempt = 0; attempt < 10; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 50));
      const retriedCache = await this.redis.get(key);
      if (retriedCache) {
        return JSON.parse(retriedCache);
      }
    }

    return this.menus.loadMenuFromDb(rid);
  }
 
  @Put()
  async update(@Param('rid', ParseIntPipe) rid: number, @Body() body: { item: string; priceCents: number }) {
    await this.menus.updatePrice(rid, body.item, body.priceCents);
    await this.redis.del(`menu:${rid}`);
    return { ok: true };
  }
}
