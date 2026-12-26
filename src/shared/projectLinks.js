import { repository } from '../../package.json'

// 仓库迁移时只需更新一处项目元数据。
export const PROJECT_URL = repository.url.replace(/\.git$/, '')
export const LATEST_RELEASE_URL = 'https://api.github.com/repos' + new URL(PROJECT_URL).pathname + '/releases/latest'
