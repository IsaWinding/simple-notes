# Frosted Notes 数据库持久化实施计划

## 📋 项目概述

**目标：** 将 Frosted Notes 应用从 LocalStorage 迁移到 PostgreSQL 数据库持久化, 前端项目结构尽量保持不变，然后在当前的目录下，建一个文件夹(`server`)开发后端

**技术栈：**
- **前端：** React 18 + TypeScript + React Query（现有）
- **后端：** Python 3.10+ + FastAPI
- **数据库：** PostgreSQL 15+
- **ORM：** SQLAlchemy 2.0 (异步)
- **迁移工具：** Alembic

**数据库连接：**
```
postgresql://postgres:postgres@localhost:5432/auto_coding
```

**设计原则：**
1. ✅ **不修改现有前端目录结构** - 在项目根目录新建 `server/` 目录
2. ✅ **前端最小化改动** - 仅修改 `useNotes.ts` 和添加 `api/` 目录
3. ✅ **保持前端接口不变** - `useNotes` Hook 的返回值和函数签名完全一致
4. ✅ **渐进式迁移** - 可以先测试后端，再切换前端

---

## 🗂️ 最终项目结构

```
frosted-notes/
├── src/                              # 前端代码（保持不变）
│   ├── components/
│   ├── hooks/
│   │   └── useNotes.ts              # ⚠️ 需要修改（使用 API）
│   ├── pages/
│   ├── types/
│   ├── api/                         # ✨ 新增目录
│   │   └── notesApi.ts              # ✨ 新增文件
│   └── ...
│
├── server/                           # ✨ 新增：Python 后端项目
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py                  # FastAPI 应用入口
│   │   ├── api/
│   │   │   ├── __init__.py
│   │   │   └── notes.py             # 笔记 API 路由
│   │   ├── core/
│   │   │   ├── __init__.py
│   │   │   └── config.py            # 配置管理
│   │   ├── db/
│   │   │   ├── __init__.py
│   │   │   ├── base.py              # SQLAlchemy Base
│   │   │   └── session.py           # 数据库会话管理
│   │   ├── models/
│   │   │   ├── __init__.py
│   │   │   └── note.py              # Note 数据库模型
│   │   ├── schemas/
│   │   │   ├── __init__.py
│   │   │   └── note.py              # Pydantic 数据验证
│   │   └── services/
│   │       ├── __init__.py
│   │       └── note_service.py      # 业务逻辑层
│   ├── alembic/                     # 数据库迁移
│   │   ├── versions/
│   │   │   └── xxx_initial_migration.py
│   │   ├── env.py
│   │   └── script.py.mako
│   ├── tests/                       # 测试（可选）
│   │   ├── __init__.py
│   │   └── test_notes.py
│   ├── .env                         # 环境变量
│   ├── .env.example                 # 环境变量示例
│   ├── .gitignore
│   ├── alembic.ini                  # Alembic 配置
│   ├── requirements.txt             # Python 依赖
│   └── README.md                    # 后端启动文档
│
├── .env                              # ⚠️ 前端环境变量（新增）
├── docs/
│   ├── database-persistence-plan.md # 📄 本文档
│   └── api-documentation.md         # 📄 API 文档
└── ...
```

---

## 🔧 数据模型设计

### 当前前端 TypeScript 接口

```typescript
// src/types/note.ts
export interface Note {
  id: string;        // UUID
  title: string;
  content: string;
  createdAt: Date;
  updatedAt: Date;
}
```

### 数据库表设计

```sql
CREATE TABLE notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(255) NOT NULL DEFAULT '新笔记',
    content TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- 索引优化
CREATE INDEX idx_notes_updated_at ON notes(updated_at DESC);
CREATE INDEX idx_notes_title_gin ON notes USING gin(to_tsvector('simple', title));
CREATE INDEX idx_notes_content_gin ON notes USING gin(to_tsvector('simple', content));
```

### SQLAlchemy 模型

```python
# server/app/models/note.py
from sqlalchemy import Column, String, Text, DateTime
from sqlalchemy.dialects.postgresql import UUID
from datetime import datetime
import uuid
from app.db.base import Base

class Note(Base):
    __tablename__ = "notes"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    title = Column(String(255), nullable=False, default="新笔记")
    content = Column(Text, nullable=False, default="")
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at = Column(
        DateTime,
        nullable=False,
        default=datetime.utcnow,
        onupdate=datetime.utcnow
    )
```

### Pydantic Schemas

```python
# server/app/schemas/note.py
from pydantic import BaseModel, Field
from datetime import datetime
from uuid import UUID
from typing import Optional

class NoteCreate(BaseModel):
    title: str = Field(default="新笔记", max_length=255)
    content: str = Field(default="")

class NoteUpdate(BaseModel):
    title: Optional[str] = Field(None, max_length=255)
    content: Optional[str] = None

class NoteResponse(BaseModel):
    id: UUID
    title: str
    content: str
    createdAt: datetime  # 前端使用 camelCase
    updatedAt: datetime

    @classmethod
    def from_orm_model(cls, note):
        return cls(
            id=note.id,
            title=note.title,
            content=note.content,
            createdAt=note.created_at,
            updatedAt=note.updated_at
        )
```

---

## 🌐 API 接口设计

### RESTful API 端点

| 方法 | 端点 | 描述 | 请求体 | 响应 |
|------|------|------|--------|------|
| GET | `/api/notes` | 获取所有笔记 | - | `NoteResponse[]` |
| GET | `/api/notes/search?q=关键词` | 搜索笔记 | - | `NoteResponse[]` |
| GET | `/api/notes/{id}` | 获取单个笔记 | - | `NoteResponse` |
| POST | `/api/notes` | 创建新笔记 | `NoteCreate` | `NoteResponse` |
| PUT | `/api/notes/{id}` | 更新笔记 | `NoteUpdate` | `NoteResponse` |
| DELETE | `/api/notes/{id}` | 删除笔记 | - | `204 No Content` |

### API 响应示例

**GET /api/notes**
```json
[
  {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "title": "我的第一篇笔记",
    "content": "# Hello World\n\n这是内容",
    "createdAt": "2026-02-06T10:30:00Z",
    "updatedAt": "2026-02-06T11:45:00Z"
  }
]
```

**POST /api/notes**

请求：
```json
{
  "title": "新笔记",
  "content": ""
}
```

响应（201 Created）：
```json
{
  "id": "new-uuid-here",
  "title": "新笔记",
  "content": "",
  "createdAt": "2026-02-06T12:00:00Z",
  "updatedAt": "2026-02-06T12:00:00Z"
}
```

**PUT /api/notes/{id}**

请求：
```json
{
  "title": "更新后的标题",
  "content": "更新后的内容"
}
```

响应：
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "title": "更新后的标题",
  "content": "更新后的内容",
  "createdAt": "2026-02-06T10:30:00Z",
  "updatedAt": "2026-02-06T12:05:00Z"
}
```

**DELETE /api/notes/{id}**

响应：`204 No Content`

**错误响应示例**

```json
{
  "detail": "笔记不存在"
}
```

---

## 📝 前端改动清单

### 改动 1：添加 API 客户端（新文件）

**文件：** `src/api/notesApi.ts`

```typescript
import axios from 'axios';
import { Note } from '@/types/note';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// 响应拦截器：将后端的 ISO 字符串转换为 Date 对象
apiClient.interceptors.response.use(
  (response) => {
    if (response.data) {
      // 单个 Note
      if (response.data.createdAt && response.data.updatedAt) {
        response.data.createdAt = new Date(response.data.createdAt);
        response.data.updatedAt = new Date(response.data.updatedAt);
      }
      // Note 数组
      if (Array.isArray(response.data)) {
        response.data = response.data.map((note: any) => ({
          ...note,
          createdAt: new Date(note.createdAt),
          updatedAt: new Date(note.updatedAt),
        }));
      }
    }
    return response;
  },
  (error) => {
    console.error('API Error:', error.response?.data || error.message);
    return Promise.reject(error);
  }
);

export const notesApi = {
  getAll: () => apiClient.get<Note[]>('/notes'),

  create: (data: { title: string; content: string }) =>
    apiClient.post<Note>('/notes', data),

  update: (id: string, data: { title?: string; content?: string }) =>
    apiClient.put<Note>(`/notes/${id}`, data),

  delete: (id: string) => apiClient.delete(`/notes/${id}`),

  search: (query: string) =>
    apiClient.get<Note[]>('/notes/search', { params: { q: query } }),
};
```

### 改动 2：修改 useNotes Hook

**文件：** `src/hooks/useNotes.ts`

**改动策略：**
1. 移除 `localStorage` 相关代码
2. 使用 `React Query` 替代 `useState`
3. **保持返回接口完全一致**，确保组件无需修改

**新代码：**

```typescript
import { useState, useCallback, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { notesApi } from '@/api/notesApi';
import { Note } from '@/types/note';
import { useToast } from '@/hooks/use-toast';

export const useNotes = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);

  // 获取所有笔记
  const { data: notes = [], isLoading } = useQuery({
    queryKey: ['notes'],
    queryFn: async () => {
      const { data } = await notesApi.getAll();
      return data;
    },
    onError: (error: any) => {
      toast({
        title: '加载失败',
        description: error.response?.data?.detail || '无法加载笔记',
        variant: 'destructive',
      });
    },
  });

  // 自动选择第一个笔记
  useEffect(() => {
    if (notes.length > 0 && !activeNoteId) {
      setActiveNoteId(notes[0].id);
    }
  }, [notes, activeNoteId]);

  const activeNote = notes.find((n) => n.id === activeNoteId) || null;

  // 创建笔记
  const createMutation = useMutation({
    mutationFn: () => notesApi.create({ title: '新笔记', content: '' }),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['notes'] });
      setActiveNoteId(response.data.id);
      toast({
        title: '创建成功',
        description: '新笔记已创建',
      });
    },
    onError: (error: any) => {
      toast({
        title: '创建失败',
        description: error.response?.data?.detail || '无法创建笔记',
        variant: 'destructive',
      });
    },
  });

  // 更新笔记
  const updateMutation = useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: { title?: string; content?: string } }) =>
      notesApi.update(id, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notes'] });
    },
    onError: (error: any) => {
      toast({
        title: '保存失败',
        description: error.response?.data?.detail || '无法保存笔记',
        variant: 'destructive',
      });
    },
  });

  // 删除笔记
  const deleteMutation = useMutation({
    mutationFn: (id: string) => notesApi.delete(id),
    onSuccess: (_, deletedId) => {
      queryClient.invalidateQueries({ queryKey: ['notes'] });
      if (activeNoteId === deletedId) {
        const remaining = notes.filter((n) => n.id !== deletedId);
        setActiveNoteId(remaining[0]?.id || null);
      }
      toast({
        title: '删除成功',
        description: '笔记已删除',
      });
    },
    onError: (error: any) => {
      toast({
        title: '删除失败',
        description: error.response?.data?.detail || '无法删除笔记',
        variant: 'destructive',
      });
    },
  });

  // 包装函数，保持原有接口
  const createNote = useCallback(() => {
    createMutation.mutate();
    // 返回一个临时的 Note 对象（为了类型兼容）
    return {
      id: crypto.randomUUID(),
      title: '新笔记',
      content: '',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }, [createMutation]);

  const updateNote = useCallback(
    (id: string, updates: Partial<Pick<Note, 'title' | 'content'>>) => {
      updateMutation.mutate({ id, updates });
    },
    [updateMutation]
  );

  const deleteNote = useCallback(
    (id: string) => {
      deleteMutation.mutate(id);
    },
    [deleteMutation]
  );

  const searchNotes = useCallback(
    (query: string) => {
      if (!query.trim()) return notes;
      const lower = query.toLowerCase();
      return notes.filter(
        (n) =>
          n.title.toLowerCase().includes(lower) ||
          n.content.toLowerCase().includes(lower)
      );
    },
    [notes]
  );

  return {
    notes,
    activeNote,
    activeNoteId,
    setActiveNoteId,
    createNote,
    updateNote,
    deleteNote,
    searchNotes,
    isLoading, // 可选：暴露加载状态
  };
};
```

### 改动 3：添加环境变量

**文件：** `.env` (项目根目录)

```env
VITE_API_URL=http://localhost:8000/api
```

**文件：** `.env.example`

```env
# API 后端地址
VITE_API_URL=http://localhost:8000/api
```

### 改动 4：安装 axios（如果尚未安装）

```bash
npm install axios
```

**总结：前端仅需改动 3 个文件 + 1 个新目录**
- ✅ 新建 `src/api/notesApi.ts`
- ✅ 修改 `src/hooks/useNotes.ts`
- ✅ 新建 `.env`
- ✅ 安装 `axios`

---

## 🐍 后端实施步骤

### 步骤 1：创建项目结构

```bash
cd /Users/dulei/Documents/project/frosted-notes
mkdir -p server/app/{api,core,db,models,schemas,services}
mkdir -p server/alembic/versions
mkdir -p server/tests
```

### 步骤 2：创建 Python 虚拟环境

```bash
cd server
python3 -m venv venv
source venv/bin/activate  # macOS/Linux
# Windows: venv\Scripts\activate
```

### 步骤 3：安装依赖

**创建 `server/requirements.txt`：**

```txt
# Web Framework
fastapi==0.115.0
uvicorn[standard]==0.34.0

# Database
sqlalchemy==2.0.36
asyncpg==0.30.0
psycopg2-binary==2.9.10
alembic==1.14.0

# Utilities
pydantic==2.10.5
pydantic-settings==2.7.0
python-dotenv==1.0.1

# Development
pytest==8.3.4
pytest-asyncio==0.24.0
httpx==0.28.1
black==24.10.0
flake8==7.1.1
```

安装：
```bash
pip install -r requirements.txt
```

### 步骤 4：创建配置文件

**文件：** `server/.env`

```env
DATABASE_URL=postgresql+asyncpg://postgres:postgres@localhost:5432/auto_coding
DATABASE_URL_SYNC=postgresql://postgres:postgres@localhost:5432/auto_coding
DEBUG=True
CORS_ORIGINS=["http://localhost:5173", "http://localhost:5174"]
```

**文件：** `server/.env.example`

```env
DATABASE_URL=postgresql+asyncpg://USER:PASSWORD@HOST:PORT/DATABASE
DATABASE_URL_SYNC=postgresql://USER:PASSWORD@HOST:PORT/DATABASE
DEBUG=True
CORS_ORIGINS=["http://localhost:5173"]
```

**文件：** `server/.gitignore`

```gitignore
# Python
__pycache__/
*.py[cod]
*$py.class
*.so
.Python
venv/
env/
*.egg-info/

# Environment
.env
.env.local

# IDE
.vscode/
.idea/
*.swp

# Alembic
alembic/versions/*.pyc

# Testing
.pytest_cache/
htmlcov/
.coverage
```

### 步骤 5：实现核心代码

详细代码见下方代码文件列表。

### 步骤 6：初始化数据库

```bash
cd server

# 初始化 Alembic
alembic init alembic

# 生成初始迁移
alembic revision --autogenerate -m "Initial migration"

# 应用迁移
alembic upgrade head
```

### 步骤 7：启动后端服务

```bash
cd server
source venv/bin/activate
uvicorn app.main:app --reload --port 8000
```

访问：
- API: http://localhost:8000
- Swagger 文档: http://localhost:8000/docs
- ReDoc 文档: http://localhost:8000/redoc

---

## 📄 后端代码文件清单

### 1. `server/app/core/config.py`

```python
from pydantic_settings import BaseSettings
from typing import List

class Settings(BaseSettings):
    DATABASE_URL: str
    DATABASE_URL_SYNC: str
    DEBUG: bool = False
    CORS_ORIGINS: List[str]

    class Config:
        env_file = ".env"

settings = Settings()
```

### 2. `server/app/db/base.py`

```python
from sqlalchemy.ext.declarative import declarative_base

Base = declarative_base()
```

### 3. `server/app/db/session.py`

```python
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import sessionmaker
from app.core.config import settings

engine = create_async_engine(
    settings.DATABASE_URL,
    echo=settings.DEBUG,
    future=True
)

AsyncSessionLocal = sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False
)

async def get_db():
    async with AsyncSessionLocal() as session:
        yield session
```

### 4. `server/app/models/note.py`

```python
from sqlalchemy import Column, String, Text, DateTime
from sqlalchemy.dialects.postgresql import UUID
from datetime import datetime
import uuid
from app.db.base import Base

class Note(Base):
    __tablename__ = "notes"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    title = Column(String(255), nullable=False, default="新笔记")
    content = Column(Text, nullable=False, default="")
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at = Column(
        DateTime,
        nullable=False,
        default=datetime.utcnow,
        onupdate=datetime.utcnow
    )

    def __repr__(self):
        return f"<Note {self.title}>"
```

### 5. `server/app/schemas/note.py`

```python
from pydantic import BaseModel, Field
from datetime import datetime
from uuid import UUID
from typing import Optional

class NoteCreate(BaseModel):
    title: str = Field(default="新笔记", max_length=255)
    content: str = Field(default="")

class NoteUpdate(BaseModel):
    title: Optional[str] = Field(None, max_length=255)
    content: Optional[str] = None

class NoteResponse(BaseModel):
    id: UUID
    title: str
    content: str
    createdAt: datetime
    updatedAt: datetime

    class Config:
        from_attributes = True

    @classmethod
    def from_orm_model(cls, note):
        return cls(
            id=note.id,
            title=note.title,
            content=note.content,
            createdAt=note.created_at,
            updatedAt=note.updated_at
        )
```

### 6. `server/app/services/note_service.py`

```python
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_, desc
from app.models.note import Note
from app.schemas.note import NoteCreate, NoteUpdate
from typing import List, Optional
from uuid import UUID

class NoteService:
    @staticmethod
    async def get_all(db: AsyncSession) -> List[Note]:
        result = await db.execute(
            select(Note).order_by(desc(Note.updated_at))
        )
        return result.scalars().all()

    @staticmethod
    async def get_by_id(db: AsyncSession, note_id: UUID) -> Optional[Note]:
        result = await db.execute(select(Note).where(Note.id == note_id))
        return result.scalar_one_or_none()

    @staticmethod
    async def create(db: AsyncSession, note_data: NoteCreate) -> Note:
        note = Note(
            title=note_data.title,
            content=note_data.content
        )
        db.add(note)
        await db.commit()
        await db.refresh(note)
        return note

    @staticmethod
    async def update(
        db: AsyncSession,
        note_id: UUID,
        note_data: NoteUpdate
    ) -> Optional[Note]:
        note = await NoteService.get_by_id(db, note_id)
        if not note:
            return None

        if note_data.title is not None:
            note.title = note_data.title
        if note_data.content is not None:
            note.content = note_data.content

        await db.commit()
        await db.refresh(note)
        return note

    @staticmethod
    async def delete(db: AsyncSession, note_id: UUID) -> bool:
        note = await NoteService.get_by_id(db, note_id)
        if not note:
            return False

        await db.delete(note)
        await db.commit()
        return True

    @staticmethod
    async def search(db: AsyncSession, query: str) -> List[Note]:
        search_pattern = f"%{query}%"
        result = await db.execute(
            select(Note).where(
                or_(
                    Note.title.ilike(search_pattern),
                    Note.content.ilike(search_pattern)
                )
            ).order_by(desc(Note.updated_at))
        )
        return result.scalars().all()
```

### 7. `server/app/api/notes.py`

```python
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from typing import List
from uuid import UUID

from app.db.session import get_db
from app.schemas.note import NoteResponse, NoteCreate, NoteUpdate
from app.services.note_service import NoteService

router = APIRouter(prefix="/notes", tags=["notes"])

@router.get("/", response_model=List[NoteResponse])
async def get_all_notes(db: AsyncSession = Depends(get_db)):
    """获取所有笔记"""
    notes = await NoteService.get_all(db)
    return [NoteResponse.from_orm_model(note) for note in notes]

@router.get("/search", response_model=List[NoteResponse])
async def search_notes(
    q: str = Query(..., min_length=1, description="搜索关键词"),
    db: AsyncSession = Depends(get_db)
):
    """搜索笔记"""
    notes = await NoteService.search(db, q)
    return [NoteResponse.from_orm_model(note) for note in notes]

@router.get("/{note_id}", response_model=NoteResponse)
async def get_note(note_id: UUID, db: AsyncSession = Depends(get_db)):
    """获取单个笔记"""
    note = await NoteService.get_by_id(db, note_id)
    if not note:
        raise HTTPException(status_code=404, detail="笔记不存在")
    return NoteResponse.from_orm_model(note)

@router.post("/", response_model=NoteResponse, status_code=201)
async def create_note(
    note_data: NoteCreate,
    db: AsyncSession = Depends(get_db)
):
    """创建新笔记"""
    note = await NoteService.create(db, note_data)
    return NoteResponse.from_orm_model(note)

@router.put("/{note_id}", response_model=NoteResponse)
async def update_note(
    note_id: UUID,
    note_data: NoteUpdate,
    db: AsyncSession = Depends(get_db)
):
    """更新笔记"""
    note = await NoteService.update(db, note_id, note_data)
    if not note:
        raise HTTPException(status_code=404, detail="笔记不存在")
    return NoteResponse.from_orm_model(note)

@router.delete("/{note_id}", status_code=204)
async def delete_note(note_id: UUID, db: AsyncSession = Depends(get_db)):
    """删除笔记"""
    success = await NoteService.delete(db, note_id)
    if not success:
        raise HTTPException(status_code=404, detail="笔记不存在")
    return None
```

### 8. `server/app/main.py`

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.api import notes

app = FastAPI(
    title="Frosted Notes API",
    description="基于 FastAPI 的 Markdown 笔记应用后端",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(notes.router, prefix="/api")

@app.get("/health")
async def health_check():
    return {"status": "healthy", "service": "frosted-notes-api"}

@app.on_event("startup")
async def startup_event():
    print("🚀 Frosted Notes API 启动成功！")
    print(f"📝 Swagger 文档: http://localhost:8000/docs")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=8000,
        reload=settings.DEBUG
    )
```

### 9. `server/app/__init__.py`

```python
# Empty file
```

### 10. `server/alembic/env.py`

```python
from logging.config import fileConfig
from sqlalchemy import engine_from_config, pool
from alembic import context
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from app.core.config import settings
from app.db.base import Base
from app.models.note import Note

config = context.config
config.set_main_option("sqlalchemy.url", settings.DATABASE_URL_SYNC)

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata

def run_migrations_offline() -> None:
    url = config.get_main_option("sqlalchemy.url")
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )

    with context.begin_transaction():
        context.run_migrations()

def run_migrations_online() -> None:
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        context.configure(
            connection=connection, target_metadata=target_metadata
        )

        with context.begin_transaction():
            context.run_migrations()

if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
```

---

## 🚀 启动流程

### 1. 启动后端

```bash
cd server
source venv/bin/activate
uvicorn app.main:app --reload --port 8000
```

### 2. 启动前端

```bash
# 在项目根目录
npm run dev
```

### 3. 访问应用

- 前端：http://localhost:5173
- 后端 API：http://localhost:8000
- API 文档：http://localhost:8000/docs

---

## ✅ 测试清单

### 后端测试

1. **健康检查**
   ```bash
   curl http://localhost:8000/health
   ```

2. **创建笔记**
   ```bash
   curl -X POST http://localhost:8000/api/notes \
     -H "Content-Type: application/json" \
     -d '{"title":"测试笔记","content":"测试内容"}'
   ```

3. **获取所有笔记**
   ```bash
   curl http://localhost:8000/api/notes
   ```

4. **搜索笔记**
   ```bash
   curl "http://localhost:8000/api/notes/search?q=测试"
   ```

5. **更新笔记**
   ```bash
   curl -X PUT http://localhost:8000/api/notes/{note_id} \
     -H "Content-Type: application/json" \
     -d '{"title":"更新后的标题"}'
   ```

6. **删除笔记**
   ```bash
   curl -X DELETE http://localhost:8000/api/notes/{note_id}
   ```

### 前端测试

1. 打开浏览器访问 http://localhost:5173
2. 测试创建笔记
3. 测试编辑笔记
4. 测试搜索功能
5. 测试删除笔记
6. 刷新页面确认数据持久化

---

## 🔄 数据迁移方案（可选）

如果需要将现有 LocalStorage 数据迁移到数据库：

### 方案 1：手动导出导入

1. 在浏览器控制台运行：
   ```javascript
   const data = localStorage.getItem('notes-app-data');
   console.log(data);
   // 复制输出的 JSON
   ```

2. 使用 Python 脚本导入：
   ```python
   import json
   import requests

   with open('notes_export.json', 'r') as f:
       notes = json.load(f)

   for note in notes:
       response = requests.post(
           'http://localhost:8000/api/notes',
           json={
               'title': note['title'],
               'content': note['content']
           }
       )
       print(f"Imported: {note['title']}")
   ```

### 方案 2：添加导入 API（推荐）

在后端添加批量导入接口，前端添加"导入旧数据"按钮。

---

## 📊 性能优化建议

### 数据库优化

1. **添加索引**（已在表设计中包含）
   - `updated_at` 降序索引（用于排序）
   - `title` 和 `content` 全文索引（用于搜索）

2. **连接池配置**
   ```python
   engine = create_async_engine(
       settings.DATABASE_URL,
       echo=settings.DEBUG,
       pool_size=10,
       max_overflow=20
   )
   ```

3. **分页支持**（笔记数量 > 100 时）
   ```python
   @router.get("/", response_model=List[NoteResponse])
   async def get_all_notes(
       skip: int = 0,
       limit: int = 100,
       db: AsyncSession = Depends(get_db)
   ):
       # 添加 offset 和 limit
   ```

### 前端优化

1. **乐观更新**
   ```typescript
   updateMutation.mutate(
     { id, updates },
     {
       onMutate: async ({ id, updates }) => {
         // 立即更新 UI
         queryClient.setQueryData(['notes'], (old) => {
           // 更新本地数据
         });
       },
     }
   );
   ```

2. **防抖输入**
   ```typescript
   const debouncedUpdate = useMemo(
     () => debounce(updateNote, 500),
     [updateNote]
   );
   ```

---

## 🔐 安全性建议

1. **输入验证**：已通过 Pydantic 实现
2. **SQL 注入防护**：使用 SQLAlchemy ORM
3. **CORS 配置**：限制允许的源
4. **Rate Limiting**：使用 `slowapi`
   ```bash
   pip install slowapi
   ```

5. **用户认证**（进阶）：
   - 使用 JWT
   - 添加用户表
   - 每个笔记关联用户

---

## 📈 后续增强功能

### 短期（1-2 周）

- [ ] 用户认证与授权
- [ ] 笔记分类/标签系统
- [ ] 导出功能（Markdown/PDF）
- [ ] 笔记分享功能

### 中期（1 个月）

- [ ] 实时协作（WebSocket）
- [ ] 离线支持（Service Worker + IndexedDB）
- [ ] 图片上传（集成对象存储）
- [ ] 版本历史

### 长期（3 个月）

- [ ] 移动应用（React Native）
- [ ] 浏览器扩展
- [ ] AI 辅助写作
- [ ] 多语言支持

---

## 🐛 故障排查

### 常见问题

**1. 数据库连接失败**
```
sqlalchemy.exc.OperationalError: could not connect to server
```
解决：
- 检查 PostgreSQL 是否运行
- 验证 `.env` 中的数据库连接字符串
- 确认数据库 `auto_coding` 是否存在

**2. CORS 错误**
```
Access to XMLHttpRequest blocked by CORS policy
```
解决：
- 检查 `server/.env` 中的 `CORS_ORIGINS`
- 确认前端端口号正确

**3. Alembic 迁移失败**
```
alembic.util.exc.CommandError: Target database is not up to date.
```
解决：
```bash
alembic upgrade head
```

**4. 前端 API 调用失败**
```
Network Error
```
解决：
- 检查后端是否启动
- 验证 `.env` 中的 `VITE_API_URL`
- 查看浏览器网络面板

---

## 📞 支持与反馈

如有问题，请检查：
1. 后端日志（终端输出）
2. 前端控制台（浏览器 DevTools）
3. API 文档：http://localhost:8000/docs
4. 数据库日志

---

**文档版本：** 1.0.0
**最后更新：** 2026-02-06
**维护者：** Claude + 杜磊
