# 本地待办清单项目

这是一个轻量但已经接近日常可用的本地 Todo 应用雏形，适合学习和继续扩展。

## 技术结构

- `Node.js + Express`
  - 提供前端静态文件
  - 提供待办事项 REST API
  - 启动时自动拉起 Python 服务
  - 启动时自动打开浏览器
- `Python`
  - 提供辅助服务接口
  - 返回当前时间、健康状态和简易专注建议
- `JSON 文件`
  - 本地持久化存储待办数据
  - 使用临时文件写入和备份回退，降低数据损坏风险

## 已实现功能

- 添加任务
- 删除任务
- 勾选完成 / 取消完成
- 编辑任务标题
- 搜索任务
- 按 `全部 / 未完成 / 已完成` 筛选
- 清空已完成任务
- 空状态提示
- 页面显示 Python 服务返回的时间、健康状态和建议信息

## 目录结构

- `package.json`：项目入口和 npm 脚本
- `server/index.js`：Node 服务入口和 API
- `server/todoStore.js`：本地数据读写与持久化保护
- `server/validators.js`：接口参数校验
- `python/service.py`：Python 辅助服务
- `public/index.html`：页面结构
- `public/styles.css`：页面样式
- `public/app.js`：前端交互逻辑
- `data/todos.json`：待办数据
- `data/todos.backup.json`：数据备份文件，运行后按需生成

## 启动方式

先安装 Node 依赖：

```powershell
npm.cmd install
```

然后启动：

```powershell
npm.cmd start
```

## 启动后的行为

执行 `npm.cmd start` 后会：

- 启动 Node 服务，默认地址：`http://127.0.0.1:3000`
- 尝试启动 Python 服务，默认地址：`http://127.0.0.1:5050`
- 自动打开浏览器访问主页

## API 说明

### Node Todo API

- `GET /api/todos`
  - 返回所有任务
- `POST /api/todos`
  - 创建任务
  - 请求体示例：

```json
{
  "title": "整理项目说明"
}
```

- `PATCH /api/todos/:id`
  - 更新任务标题或完成状态
  - 请求体示例：

```json
{
  "title": "新的标题",
  "completed": true
}
```

- `DELETE /api/todos/:id`
  
  - 删除单条任务

- `DELETE /api/todos?completed=true`
  
  - 清空所有已完成任务

### Python API

- `GET /health`
  - 返回服务健康状态
- `GET /time`
  - 返回当前本地时间
- `GET /focus?pending=2&completed=5`
  - 返回基于任务数量生成的简单建议

## 数据持久化说明

Todo 数据保存在：

```text
data/todos.json
```

为了尽量避免异常中断造成的数据损坏，保存时会：

1. 先复制当前数据为备份
2. 写入临时文件
3. 再用临时文件替换正式文件

如果正式文件读取失败，会尝试从备份文件恢复。

## 开发说明

- 项目保持轻量，没有引入前端大框架
- 前端使用原生 HTML / CSS / JavaScript
- 后端保持简单 REST 风格，便于继续学习和扩展

## 可继续升级的方向

- 增加任务优先级、截止日期、标签
- 增加批量操作
- 增加任务排序
- 增加导入导出功能
- 增加简单自动化测试
- 将 JSON 升级为 SQLite 这类更稳的本地数据库
