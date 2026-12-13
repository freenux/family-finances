# 家庭资产三期开发与验收

范围是现有 `/assets`。原型的「演示设置」只切换测试场景，正式页面不提供模拟数据或第二套草稿。

## 行情与估值

- 房产、车辆卡片增加「行情比对」。三期没有选定可用的外部数据源，只做手录和 `port.MarketProvider` 接口，不抓取网站。未配置时隐藏「更新行情」。手录样本含成交日、价格、简短备注。日期以快照季末为准，未来日期拒绝，超过 90 天标为过期，挂牌和过期样本不参与估算。最少两笔有效成交才可采用。失败或超时保留原样本与原估值。
- `CompareMarket` 在 Go 本地筛选，计算中位数和相对原值的差额。元转分后全程用整数，偶数笔取中间两笔均值，四舍五入到分。房产按百分之一平方米换算，车辆同时展示二期折旧值。解读用本地模板，不调用大模型。
- 已知份额沿用首次采用前的比例，Wife 份额向下取整到分，尾差归 Husband。乘法使用大整数中间值。只有家庭总额或没有分配依据时，保留未分配项，不默认均分。成员净值标明缺少份额，允许手动补齐。
- 将来接入外部服务时，`QueryMarket` 只向配置的白名单主机发送用户逐次确认的字段。只允许城市、小区或车型、面积或里程区间、年款和季度。禁止发送精确地址、备注、余额、估值、流水与图片。更改接收方或字段后重新确认。

## 截图与隐私

- 现金和股票核对步骤、合并的定期及银行理财明细增加「截图录入」。浏览器选图、裁剪、识别数字、人工校正、明确确认，替换选中成员的汇总金额。保留另一人金额。已有到期计划时，区分计划前余额和季末校准，禁止重复计息。股票保留海外权益的原有校验。
- 正式页面使用本地打包的 Tesseract.js、Worker、WASM 和数字识别所需的英文模型。仅在用户点击「识别选区」后加载，禁用 CDN 与远端回退。代价是静态包体积增加、首次加载较慢、移动端内存与识别准确度需实测。只识别用户框选区域的数字，不承诺自动判断账户口径。测试使用合成截图，手机端通过浏览器模拟窄屏。取消、组件不可用、超时或识别失败均可直接手填。
- 原图、裁剪、候选文字仅在浏览器内存中处理，关闭时释放画布、对象 URL 与 Worker。不上传、不持久化、不进日志。只向家庭账本提交最终确认金额，不调用视觉模型，不设置外发授权。
- 「隐私记录」为资产页子视图。新增 `port.MarketAuditRepo` 与 SQLite goose 017 迁移，含 Down。只记录外发尝试时间、主机、字段名和结果状态，不记值、URL 参数、响应正文或原始错误。审计不可写时不外发。纯手录及本地识别不生成外发记录。

## 草稿与分析

- 扩展 `AssetSnapshotService.Quarter`，通过现有 `WithQuarter` 和 `asset_quarters.payload` 保存手录样本、确认依据与余额。沿用同一版本号、409 冲突校验、现金重算与归档锁。采样与试算不自动采用估值。归档只写家庭合计，财报只读已归档快照。
- 在二期「变化分析」增加 `AssetRiskView`。净资产为总资产减负债。金融资产为现金活期、股票基金、定期及银行理财、黄金及另类的合计，合并前先归一化旧科目。可用资金仅取现金及活期。展示较上次快照和本次校准的变化。原型仅示范本次调整，黄金余额为零。
- 房价按 ±10%、±20% 变动，股票基金可同时下跌 30%。收入中断独立计算，近 12 个完整月的已确认日常支出取 `ScopeDaily`，每月缺口为月均支出减另一人税后月收入，最低为零。展示中断 N 月后的缺口或剩余可用资金和完整覆盖月数。缺口为零时不除零。基线不足时注明缺失并允许输入假设。试算不改余额。
- 测试覆盖金额舍入、旧快照、样本边界、外发字段白名单、审计迁移与回滚、归档锁、隐私和移动端。页面使用 playwright-cli 和隔离数据库。

## 实现边界与验收

本期没有生产行情服务，也未注册外发路由。仅实现可测试的查询用例。房车的「行情比对」使用手录样本，每项最多 30 条。预览会将样本提交给家庭账本计算，不写入数据库。「仅保存样本」保留已采用估值的原始依据。「确认采用」才更新余额。手动修改房车余额或重新采用档案估值会替换已采用的行情结果。

截图支持 PNG、JPEG、WebP，最大 12 MiB、2,000 万像素。只识别选区。识别结果可能漏读数字或小数点，点选后还需检查成员、校正并确认填入。定期按季末金额反推计划前余额。识别超时为 25 秒，可以取消并手填。

### OCR 资源与体积

- 静态目录为 `internal/adapter/web/static/js/vendor/ocr/`。Tesseract.js 6.0.1 使用浏览器脚本和 Worker。Tesseract.js-core 6.1.2 使用非 SIMD 的 LSTM 加载器和 WASM。保留两者的 Apache 2.0 许可证及打包声明。
- 英文模型来自 [tessdata_fast 的 eng.traineddata](https://github.com/tesseract-ocr/tessdata_fast/blob/main/eng.traineddata)，沿用 Apache 2.0。未压缩文件的 SHA-256 为 `7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2`。使用 `gzip -n -9` 压缩。
- Go 1.23.2、darwin/arm64、相同的 `go build ./cmd/server` 构建方式。原程序 22,868,978 字节，只嵌入 OCR 资源后为 28,070,354 字节，增加 5,201,376 字节，约 4.96 MiB。三期完整程序为 28,138,818 字节。其他平台的体积可能不同。

### 验收对照

| 项目 | 自动化验证 |
| --- | --- |
| 1. 本机识别 | `scripts/assets_v3_ui.js` 拦截非同源请求，检查 5 项同源资源、真实识别结果和识别期间零写请求。另测组件不可用、负值、股票海外权益、续存反推。 |
| 2. 外发记录 | `TestAssetMarketIntegration` 和三期页面测试验证本地操作不产生日志，外发记录能显示。 |
| 3. 查询保护 | `TestQueryMarket` 使用假适配器和两个 TLS 测试服务，覆盖主机、确认、重定向、超时、禁止字段、审计失败、日志脱敏及解析失败。 |
| 4. 精度和归属 | `TestHundredths`、`TestCompareMarket`、`TestMarketShares`、`TestMarketReplacesPlanAndReverts` 验证精度、舍入、份额、样本筛选和撤销。 |
| 5. 季度兼容 | `TestAssetMarketIntegration` 覆盖一、二期草稿、预览、409、确认依据、归档锁和家庭合计。`TestMarketAuditMigration017` 在临时 SQLite 上回滚至 016，再执行 017。 |
| 6. 风险口径 | `TestAssetRiskView` 校验完整月份与日常支出。复用原有分桶查询，没有新增聚合 SQL。页面验证工资计划、切换成员、中断月数、零缺口、短缺和混合情景。 |
| 7. 全量回归 | `go test -race ./...`、`go vet ./...`、`python3 scripts/test_assets_ui.py`。页面脚本在临时工作目录启动独立服务和数据库，运行一、二期回归及三期 1280、390、320 像素测试。 |

### 改动文件

- `cmd/server/main.go`
- `docs/asset-phase3.md`
- `internal/adapter/web/handler/asset_integration_test.go`
- `internal/adapter/web/handler/assets.go`
- `internal/adapter/web/handler/handler.go`
- `internal/adapter/web/static/css/assets.css`
- `internal/adapter/web/static/js/asset_market.js`
- `internal/adapter/web/static/js/asset_ocr.js`
- `internal/adapter/web/static/js/asset_plans.js`
- `internal/adapter/web/static/js/asset_risk.js`
- `internal/adapter/web/static/js/assets.js`
- `internal/adapter/web/static/js/vendor/ocr/LICENSE`
- `internal/adapter/web/static/js/vendor/ocr/LICENSE.md`
- `internal/adapter/web/static/js/vendor/ocr/eng.traineddata.gz`
- `internal/adapter/web/static/js/vendor/ocr/tesseract-core-lstm.js`
- `internal/adapter/web/static/js/vendor/ocr/tesseract-core-lstm.wasm`
- `internal/adapter/web/static/js/vendor/ocr/tesseract.min.js`
- `internal/adapter/web/static/js/vendor/ocr/tesseract.min.js.LICENSE.txt`
- `internal/adapter/web/static/js/vendor/ocr/worker.min.js`
- `internal/adapter/web/static/js/vendor/ocr/worker.min.js.LICENSE.txt`
- `internal/adapter/web/template/layout/base.html`
- `internal/adapter/web/template/pages/assets.html`
- `internal/domain/asset_quarter.go`
- `internal/infrastructure/sqlite/market_audit.go`
- `internal/infrastructure/sqlite/migration_017_test.go`
- `internal/infrastructure/sqlite/migrations/017_market_audit.sql`
- `internal/port/market.go`
- `internal/usecase/asset_market.go`
- `internal/usecase/asset_market_test.go`
- `internal/usecase/asset_plan.go`
- `internal/usecase/asset_quarter.go`
- `internal/usecase/asset_risk.go`
- `internal/usecase/fakes_test.go`
- `internal/usecase/query_market.go`
- `internal/usecase/query_market_test.go`
- `prototypes/assets-v3.html`
- `prototypes/index.html`
- `scripts/assets_v3_ui.js`
- `scripts/test_assets_ui.py`
