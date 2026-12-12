/** 执行能力开关：它依赖的服务原来由旧 node 包注册，新系统里没有（旧功能）。 */
export async function 执行能力操作() { throw new Error('新系统里没有执行能力开关') }
