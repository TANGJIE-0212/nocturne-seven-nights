# 夜航 · 七晚睡眠记录

解压后双击 [reference/index.html](reference/index.html)。单独复制这个文件也可离线运行。默认打开 11 月 1 日，点手机关闭它，再关手表，最后点重置。展开设备明细能查原始时刻和 UTC 偏移。

![双设备](evidence/webkit1280Both.png)

## 交给作答者

仅发 brief.md、records.csv 与 fields.md。评测者保留其余文件。判分见 rubric.md，逐项映射和题型对照见 mapping.md，授权见 rights.md。页面已内置同一份 CSV，无构建步骤。

## 可选复测

在本目录用 Node 22 或更高版本运行以下命令。前两行无需外部包。浏览器复测可在副本中安装测试依赖，生成的截图会覆盖副本中的同名文件。

    TZ=Asia/Shanghai node intervals.mjs
    TZ=America/New_York node intervals.mjs
    npm install --no-save --package-lock=false playwright@1.64.1
    npx playwright install chromium webkit
    node audit.cjs

本次使用 Node v24.24.0。两个时区的数值输出见 evidence/shanghai.txt 与 new-york.txt。audit.cjs 将网页单独放入临时目录，在离线浏览器中切换七晚和四个来源组合，用 CSV 逐分钟集合独立核对四列数字，检查明细条数、回拨刻度碰撞、重置、横向溢出和脚本错误。结果见 evidence/browser.txt。
