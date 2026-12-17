import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'

test('film filters, drill-down, quick check, persistence and matching home progress', async ({ page }) => {
  await page.goto('/movies?phase=1')
  await expect(page.getByText('6 部作品')).toBeVisible()
  await page.getByRole('searchbox', { name:'搜索电影' }).fill('iron man')
  await expect(page.getByText('2 部作品')).toBeVisible()
  const mark = page.getByRole('button', { name:'打卡：钢铁侠', exact:true })
  await mark.click()
  await page.getByRole('button', { name:'已看', exact:true }).click()
  await expect(page.getByText('1 部作品')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name:'取消打卡：钢铁侠', exact:true })).toBeEnabled()
  await page.goto('/')
  await expect(page.getByRole('progressbar', { name:'电影总进度' })).toHaveAttribute('aria-valuenow','3')
  await page.goto('/movies/iron-man')
  await page.getByRole('button', { name:'已打卡 · 点击取消' }).click()
  await expect(page.getByRole('button', { name:'标记已看' })).toBeVisible()
  await page.getByRole('button', { name:'收藏作品' }).click()
  await page.getByRole('button', { name:'4 星', exact:true }).click()
  await page.goto('/me')
  await page.getByRole('button', { name:'评分', exact:true }).click()
  await expect(page.getByText('4 / 5 星')).toBeVisible()
  await page.goto('/movies')
  await page.getByRole('button', { name:'待上映', exact:true }).click()
  await expect(page.getByText('1 部作品')).toBeVisible()
  await expect(page.getByText('复仇者联盟：毁灭之日', {exact:true})).toBeVisible()
})

test('episode progress and valid/invalid backup round trip', async ({ page }) => {
  await page.goto('/series/loki')
  await page.getByRole('button', { name:'第 2 季' }).click()
  await page.getByRole('button', { name:'第 1 集' }).click()
  await expect(page.getByText('1 / 6 集已看')).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name:'第 2 季' }).click()
  await expect(page.getByText('1 / 6 集已看')).toBeVisible()

  await page.goto('/me')
  const input = page.getByLabel('选择备份文件', { exact:true })
  await input.setInputFiles({ name:'invalid.json', mimeType:'application/json', buffer:Buffer.from('{}') })
  await expect(page.getByRole('alert')).toContainText('备份格式或版本无效')
  await input.setInputFiles({
    name:'valid.json', mimeType:'application/json',
    buffer:Buffer.from(JSON.stringify({
      schemaVersion:1, exportedAt:'2026-12-17T00:00:00Z',
      records: [{ kind:'watch', key:'movie-1726', value:true, updatedAt:'2026-12-17T00:00:00Z', count:1 }],
    })),
  })
  await expect(page.getByText('新增 1 条，保留 0 条现有记录。')).toBeVisible()
  await page.getByRole('button', { name:'确认合并' }).click()
  await expect(page.getByText('已合并 1 条记录。')).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name:'导出 JSON' }).click()
  const saved = await download
  expect(saved.suggestedFilename()).toMatch(/^mcu-archive-.*\.json$/)
  const backup = JSON.parse(await readFile(await saved.path(), 'utf8'))
  expect(backup.records).toEqual(expect.arrayContaining([
    expect.objectContaining({ kind: 'episode', key: 'tv-84958:s2:e1', value: true }),
    expect.objectContaining({ kind: 'watch', key: 'movie-1726', value: true }),
  ]))
})

test('viewport and fallback preserve poster layout', async ({ page }, info) => {
  await page.route('https://media.themoviedb.org/**', route => route.abort())
  await page.goto('/')
  await expect(page.getByRole('heading', {level:1})).toContainText('漫威宇宙')
  await page.goto('/movies?phase=1')
  const card = page.locator('.poster-card').first()
  await expect(card.getByRole('img', {name:'钢铁侠海报暂不可用'})).toBeVisible()
  const width = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth])
  expect(width[0]).toBeLessThanOrEqual(width[1]!)
  const columns = await page.locator('.poster-grid').first().evaluate(element => getComputedStyle(element).gridTemplateColumns.split(' ').length)
  expect(columns).toBe(info.project.name === 'mobile' ? 2 : 6)
})

test('guide routes and spoiler preference work in guest mode', async ({ page }) => {
  await page.goto('/guide')
  await expect(page.locator('.guide-list li').first()).toContainText('钢铁侠')
  await page.getByRole('button', {name:'剧情时间线'}).click()
  await expect(page.locator('.guide-list li').first()).toContainText('美国队长')
  await page.getByRole('button', { name:'主线精简' }).click()
  await expect(page.locator('.guide-list li')).toHaveCount(14)
  await page.goto('/movies/iron-man')
  await expect(page.getByRole('heading', { name:'关联电影' })).toHaveCount(0)
  await page.goto('/me')
  await page.getByRole('checkbox', { name:'隐藏未观看作品可能涉及的关联信息' }).uncheck()
  await expect(page.getByText('显示设置已保存。')).toBeVisible()
  await page.goto('/movies/iron-man')
  await expect(page.getByRole('heading', { name:'关联电影' })).toBeVisible()
  await page.goto('/login')
  await expect(page.getByText(/当前为本地访客模式/)).toBeVisible()
})
