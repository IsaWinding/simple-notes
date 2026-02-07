#!/usr/bin/env python3
"""
Ralph - 自主 AI Agent 循环执行器 (简化版)
"""

import os
import sys
import subprocess
import time
from pathlib import Path

# 配置
MAX_ITERATIONS = 50
TIMEOUT_SECONDS = 10 * 60

# API 配置
ANTHROPIC_BASE_URL = os.getenv("ANTHROPIC_BASE_URL", "https://open.bigmodel.cn/api/anthropic")
ANTHROPIC_AUTH_TOKEN = os.getenv("ANTHROPIC_AUTH_TOKEN", "92ce0d597df94ee589525c6c1d787b2c.DxriLwaBLe2pFobw")

# 目录配置
SCRIPT_DIR = Path(__file__).parent.resolve()
PROJECT_ROOT = SCRIPT_DIR.parent.parent
CLAUDE_INSTRUCTION_FILE = SCRIPT_DIR / "CLAUDE.md"


def run_iteration(iteration: int) -> bool:
    """执行单次迭代，返回是否完成所有任务"""
    print(f"\n{'='*64}\n  迭代 {iteration}/{MAX_ITERATIONS}\n{'='*64}")
    
    if not CLAUDE_INSTRUCTION_FILE.exists():
        print(f"❌ 错误: {CLAUDE_INSTRUCTION_FILE} 不存在")
        return False
    
    # 读取指令
    prompt = CLAUDE_INSTRUCTION_FILE.read_text()
    
    # 构建 docker 命令
    cmd = [
        "docker", "sandbox", "run",
        "--workspace", str(PROJECT_ROOT),
        "-e", f"ANTHROPIC_BASE_URL={ANTHROPIC_BASE_URL}",
        "-e", f"ANTHROPIC_AUTH_TOKEN={ANTHROPIC_AUTH_TOKEN}",
        "claude", "--print", prompt
    ]
    
    try:
        # 启动进程
        process = subprocess.Popen(
            ["script", "-q", "/dev/null"] + cmd,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True
        )
        
        # 记录开始时间
        start_time = time.time()
        
        # 轮询检查进程状态和超时
        while True:
            # 检查进程是否结束
            ret_code = process.poll()
            if ret_code is not None:
                # 进程已结束，读取所有输出
                stdout, stderr = process.communicate()
                output = stdout + stderr
                
                # 打印输出
                print(output.replace('\r', ''))
                
                # 检查完成标志
                if "<promise>COMPLETE</promise>" in output:
                    print("\n✅ 所有任务已完成!")
                    return True
                
                print("\n✓ 迭代完成")
                return False
            
            # 计算已运行时间
            elapsed_time = time.time() - start_time
            
            # 检查是否超时
            if elapsed_time > TIMEOUT_SECONDS:
                print(f"\n⚠️  超时! 已运行 {int(elapsed_time)} 秒，超过限制 {TIMEOUT_SECONDS} 秒")
                print("   正在终止进程...")
                
                # 杀掉进程
                process.terminate()
                try:
                    process.wait(timeout=5)  # 等待最多5秒让进程优雅退出
                except subprocess.TimeoutExpired:
                    process.kill()  # 如果还没退出，强制杀掉
                    process.wait()
                
                print("   进程已终止，继续下一次迭代")
                return False
            
            # 每1分钟检查一次
            time.sleep(60)
            
    except Exception as e:
        print(f"\n❌ 错误: {e}")
    
    return False


def main():
    """主函数"""
    print(f"启动 Ralph - 最大迭代次数: {MAX_ITERATIONS}")
    
    for i in range(1, MAX_ITERATIONS + 1):
        try:
            if run_iteration(i):
                sys.exit(0)
        except KeyboardInterrupt:
            print("\n\n⚠️  用户中断")
            sys.exit(130)
    
    print(f"\n已达到最大迭代次数 ({MAX_ITERATIONS})")
    sys.exit(1)


if __name__ == "__main__":
    main()
