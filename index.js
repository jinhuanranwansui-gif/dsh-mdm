import { createTools } from './lib/tools.js';

export const name = 'dsh-mdm';

const FALLBACK_HOME = 'D:\\tools\\mdm\\app\\MisterDownloadManager-0.5.2-portable';

export function apply(ctx, config) {
  const mdmHome = config?.mdmHome || FALLBACK_HOME;

  ctx.inject(['tools'], (tctx) => {
    const tools = tctx.get('tools');
    if (!tools || typeof tools.register !== 'function') {
      ctx.logger?.warn?.('dsh-mdm: tools 服务不可用，mdm_* 工具未注册');
      return;
    }
    for (const def of createTools(mdmHome)) {
      try {
        const off = tools.register(def);
        tctx.effect(() => off, `dsh-mdm: 工具 ${def.name}`);
      } catch (error) {
        ctx.logger?.warn?.(`dsh-mdm: 注册工具 ${def.name} 失败`, error);
      }
    }
  });
}
