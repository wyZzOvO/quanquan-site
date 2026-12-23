import type { APIRoute } from 'astro'
import { version } from '../../../package.json'

// 官网自身的发布版本。各商店已上架的客户端版本独立记录在 releases.json。
export const GET: APIRoute = () => Response.json({ version })
