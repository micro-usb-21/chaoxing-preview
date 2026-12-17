# chaoxing-preview

一个面向学习通在线复习的非官方 Agent Skill。用户在独立浏览器窗口中手动登录，助手在正常预览范围内读取指定的一页，解释可见公式、表格或图示。

> 示例请求
>
> 请打开我指定的已完成章节，看看第 3 页的公式，解释每个符号的含义。只看这一页，不保存截图。

## 安装

准备 Node.js 20 或更新版本、桌面版 Chrome 或 Edge，以及支持本地工具调用的 Agent。下载仓库 ZIP 并解压，将含有 `SKILL.md` 的目录改名为 `chaoxing-preview`，放到宿主能发现的位置。

| 宿主 | 可选安装位置 | 注意事项 |
| --- | --- | --- |
| Codex | `~/.agents/skills/chaoxing-preview/` | 有持久 Node REPL 和图片输入时可按技能示例运行 |
| Claude Code | `~/.claude/skills/chaoxing-preview/` | 需适配其可用的浏览器和图像输入工具 |
| GitHub Copilot | 项目内 `.github/skills/chaoxing-preview/` | 使用支持 Agent Skills 的本地环境 |
| 其他 Agent | 按宿主支持的技能目录安装 | 只有 MCP 客户端时无法直接加载本项目 |

进入上述目录，在终端运行以下命令。Windows PowerShell 环境可将 npm 写作 npm.cmd。

```sh
npm ci --ignore-scripts --no-audit --no-fund
node --test tests/preview.test.cjs
```

测试使用模拟画面，拦截测试页请求，无需登录。默认测试 Chrome。仅安装 Edge 时，在 PowerShell 中先运行 `$env:TEST_BROWSER = "msedge"`，在 Bash 中用 `export TEST_BROWSER=msedge`。

重启或刷新 Agent，指定技能、课程、章节和页码。遇到登录窗口请自己完成登录。实际操作见 [SKILL.md](SKILL.md)。

## 能力与限制

- [Node.js 模块](scripts/preview.cjs) 导出 `open()` 和 `readPage(page, title, pageNumber)`。后者返回内存中的 PNG 和页码、耗时信息。识别与讲解由支持视觉输入的模型完成。
- 适用于有数字页码、页面图片和“文档”预览框的章节。教学平台改版、文字型页面、画布或其他预览器可能需要调整。页面结构不符时脚本会停止。
- 技能遵循 [Agent Skills 目录格式](https://agentskills.io/specification)。识别技能目录、运行本地 Node.js、传递内存图片是三个独立能力。不同宿主的支持程度不同。未在所有 Agent 或操作系统上实测。
- 参考 [Claude Code 技能说明](https://code.claude.com/docs/en/skills) 和 [GitHub Copilot 技能说明](https://docs.github.com/en/copilot/concepts/agents/about-agent-skills)。

## 隐私与使用边界

- 每个人使用自己的账号。仅阅读获得授权的内容，遵守学校和平台规则。请勿批量抓取、下载原件、绕过保护、刷课或自动提交。
- 脚本通过 Playwright 启动独立临时浏览器，不读取个人浏览器配置，不导出登录状态，不主动将截图写入文件，不含遥测或图床上传。浏览器访问网站时正常联网，平台可能记录浏览行为。
- 登录后，控制浏览器的 Agent 可以操作这个会话。只在可信环境使用。请勿向 Agent 提供密码、验证码、Cookie 或带认证参数的链接。使用结束时关闭独立窗口。
- 把图片交给云端模型会让图片进入该服务的处理范围，可能留在会话记录中。先确认画面没有姓名、学号、水印等不宜分享的信息。请勿在公开 Issue 中粘贴未脱敏的截图或日志。
