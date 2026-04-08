# Simple Notes

一个基于浏览器的简易笔记系统，使用纯原生 HTML/CSS/JavaScript 构建，无需任何框架或后端服务。

## ✨ 功能特性

- 📝 **Markdown 编辑器** — 支持完整 Markdown 语法，实时预览渲染
- 💾 **本地持久化** — 数据存储在浏览器 IndexedDB，无需服务器
- 🏷️ **标签分类** — 为笔记添加多个标签，按标签过滤笔记列表
- 🔍 **全文搜索** — 实时搜索笔记标题、内容和标签
- 📤 **导出功能** — 一键导出所有笔记为 Markdown 文件
- 📱 **响应式布局** — 支持桌面和移动端

## 🚀 使用方法

1. 直接在浏览器中打开 `index.html`
2. 点击 **New Note** 创建第一条笔记
3. 在左侧列表选择笔记，右侧编辑器中输入 Markdown 内容
4. 使用顶部搜索框搜索笔记，点击标签 pill 过滤笔记
5. 使用 `Editor Only / Both / Preview Only` 切换视图布局
6. 点击 **Export** 下载所有笔记

## ⌨️ 快捷键

| 快捷键 | 功能 |
|--------|------|
| `Ctrl+S` | 保存当前笔记 |
| `Ctrl+N` | 新建笔记 |

## 📁 项目结构

```
simple-notes/
├── index.html          # 主页面
├── src/
│   ├── css/
│   │   └── style.css   # 样式
│   └── js/
│       ├── database.js # IndexedDB 存储层
│       ├── markdown.js # 轻量 Markdown 渲染器
│       └── app.js      # 主应用逻辑
└── README.md
```

## 🛠️ 技术栈

- **HTML5** — 语义化结构
- **CSS3** — 自定义属性、Flexbox 布局、响应式设计
- **JavaScript (ES6+)** — 模块化逻辑、IndexedDB API、Blob/File API
- **Font Awesome 6** — 图标库（CDN）

---

*由 AI 自动开发 · AiAutoCoding2.0 框架 · DeepSeek Agent*
