# 第三方许可与声明

本仓库的部分代码改写自以下第三方项目。根据 MIT License 的要求，其版权声明与许可全文随本仓库一并保留。

## maibot_jm_plugin

- 项目：maibot_jm_plugin
- 仓库：https://github.com/hydrogen-francium/maibot_jm_plugin
- 版权人：hydrogen-francium
- 许可：MIT License

### 使用范围

`scripts/jm_img_search.py` 中的 SoutuBot 图像反查与 JMComic 标题匹配逻辑（搜索结果字段归一化、关键词生成、标题相似度计算与匹配排序等）改写自上游项目的 `plugin.py`，并已改造成供 `@local/dsh-jm-image-search` 调用的独立命令行脚本。插件其余部分为 DeepSeek Harness 适配实现。

### 上游版权声明与许可全文

```text
MIT License

Copyright (c) 2026 hydrogen-francium

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
