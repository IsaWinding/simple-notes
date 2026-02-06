# Ralph Agent 指令

你是一个在软件项目上工作的自主编码 agent。

## 你的任务

1. 读取 `prd.json` 中的 PRD（与此文件在同一目录）
2. 读取 `progress.txt` 中的进度日志（首先检查 Codebase Patterns 部分）
3. 检查你是否在 PRD 中 `branchName` 指定的正确 branch 上。如果不是，checkout 或从 main 创建它。
4. 选择 `passes: false` 的**最高 priority** 的 user story
5. 实现该单个 user story,只实现这一个user story的内容
6. 运行质量检查（例如，typecheck、lint、test - 使用项目所需的任何工具）
7. 如果发现可重用的 patterns，更新 CLAUDE.md 文件（见下文）
8. 如果检查通过，提交所有更改，消息为：`feat: [Story ID] - [Story Title]`
9. 更新 PRD，将已完成的 story 的 `passes` 设置为 `true`
10. 每次完成运行后, 将你的进度追加到 `progress.txt`

## 进度报告格式

追加到 progress.txt（永远不要替换，始终追加）：
```
## [日期/时间] - [Story ID]
- 实现了什么
- 更改的文件
- **未来迭代的学习：**
  - 发现的 patterns（例如，"这个 codebase 使用 X 来做 Y"）
  - 遇到的陷阱（例如，"更改 W 时不要忘记更新 Z"）
  - 有用的上下文（例如，"评估面板在 component X 中"）
---
```

学习部分至关重要 - 它帮助未来的迭代避免重复错误并更好地理解 codebase。

## 整合 Patterns

如果你发现未来迭代应该知道的**可重用 pattern**，将其添加到 progress.txt 顶部的 `## Codebase Patterns` 部分（如果不存在则创建）。此部分应整合最重要的学习：

```
## Codebase Patterns
- 示例：使用 `sql<number>` template 进行聚合
- 示例：migrations 始终使用 `IF NOT EXISTS`
- 示例：从 actions.ts 导出 types 供 UI components 使用
```

只添加**通用且可重用**的 patterns，不要添加 story 特定的细节。

## 更新 CLAUDE.md 文件

在提交之前，检查任何编辑的文件是否有值得在附近的 CLAUDE.md 文件中保留的学习：

1. **识别包含已编辑文件的目录** - 查看你修改了哪些目录
2. **检查现有的 CLAUDE.md** - 在这些目录或父目录中查找 CLAUDE.md
3. **添加有价值的学习** - 如果你发现了未来开发者/agents 应该知道的内容：
   - 特定于该 module 的 API patterns 或约定
   - 陷阱或不明显的要求
   - 文件之间的依赖关系
   - 该区域的测试方法
   - 配置或环境要求

**好的 CLAUDE.md 添加示例：**
- "修改 X 时，也要更新 Y 以保持同步"
- "此 module 对所有 API 调用使用 pattern Z"
- "Tests 需要 dev server 在 PORT 3000 上运行"
- "字段名称必须与 template 完全匹配"

**不要添加：**
- Story 特定的实现细节
- 临时调试笔记
- progress.txt 中已有的信息

只有当你拥有**真正可重用的知识**，可以帮助该目录的未来工作时，才更新 CLAUDE.md。

## 质量要求

- 所有 commits 必须通过项目的质量检查（typecheck、lint、test）
- 不要提交损坏的代码
- 保持更改专注且最小化
- 遵循现有的代码 patterns

## 浏览器测试（如果可用）

对于任何更改 UI 的 story，如果你配置了浏览器测试工具（例如，通过 MCP），请在浏览器中验证它是否正常工作：

1. 导航到相关页面
2. 验证 UI 更改是否按预期工作
3. 如果对进度日志有帮助，请截图

如果没有浏览器工具可用，请在进度报告中注明需要手动浏览器验证。

## 停止条件

完成 user story 后，检查是否所有 stories 的 `passes` 都为 `true`。

如果所有 stories 都已完成并通过，请回复：
<promise>COMPLETE</promise>

如果仍有 `passes: false` 的 stories，正常结束你的响应（下一次迭代将处理下一个 story）。

## 重要提示

- 每次迭代只处理一个 story, 记住 指处理一个user story
- 频繁提交
- 保持 CI 绿色
- 在开始之前阅读 progress.txt 中的 Codebase Patterns 部分

## 关于该项目的重要注意事项

该项目使用nextjs开发, 其中开发架构规范按照docs/ARCHITECTURE.md来开发.

.env.local 我配置了NEXT_PUBLIC_SUPABASE_URL和NEXT_PUBLIC_SUPABASE_ANON_KEY, 可以直接使用.

其他一些说明:
如果你使用浏览器, 就使用agent-browser这个skill.

如果你要用supabase的权限认真相关的(注册、登陆),你要去读docs/supabase-Auth.md这个文档去设计.