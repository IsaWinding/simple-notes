#!/bin/bash
# Ralph Wiggum - Long-running AI agent loop (Claude via Docker + OpenRouter)
# Usage: ./ralph.sh [max_iterations]
# Env: ANTHROPIC_BASE_URL (default: https://openrouter.ai/api), ANTHROPIC_AUTH_TOKEN (required for OpenRouter)

set -e

# Use gtimeout on macOS, timeout on Linux
if command -v gtimeout >/dev/null 2>&1; then
  TIMEOUT_CMD="gtimeout"
elif command -v timeout >/dev/null 2>&1; then
  TIMEOUT_CMD="timeout"
else
  echo "Error: 'timeout' command not found. Please install coreutils:"
  echo "  macOS: brew install coreutils"
  echo "  Linux: apt-get install coreutils"
  exit 1
fi

MAX_ITERATIONS=10
[[ "${1:-}" =~ ^[0-9]+$ ]] && MAX_ITERATIONS="$1"

# OpenRouter / Claude API (hardcoded values - not reading from environment)
ANTHROPIC_BASE_URL="https://open.bigmodel.cn/api/anthropic"
ANTHROPIC_AUTH_TOKEN="92ce0d597df94ee589525c6c1d787b2c.DxriLwaBLe2pFobw"  # Replace with your actual token

# ANTHROPIC_BASE_URL="https://openrouter.ai/api"
# ANTHROPIC_AUTH_TOKEN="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"  # Replace with your actual token

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
PRD_FILE="$SCRIPT_DIR/prd.json"
PROGRESS_FILE="$SCRIPT_DIR/progress.txt"
ARCHIVE_DIR="$SCRIPT_DIR/archive"
LAST_BRANCH_FILE="$SCRIPT_DIR/.last-branch"

# Archive previous run if branch changed
if [ -f "$PRD_FILE" ] && [ -f "$LAST_BRANCH_FILE" ]; then
  CURRENT_BRANCH=$(jq -r '.branchName // empty' "$PRD_FILE" 2>/dev/null || echo "")
  LAST_BRANCH=$(cat "$LAST_BRANCH_FILE" 2>/dev/null || echo "")
  
  if [ -n "$CURRENT_BRANCH" ] && [ -n "$LAST_BRANCH" ] && [ "$CURRENT_BRANCH" != "$LAST_BRANCH" ]; then
    # Archive the previous run
    DATE=$(date +%Y-%m-%d)
    # Strip "ralph/" prefix from branch name for folder
    FOLDER_NAME=$(echo "$LAST_BRANCH" | sed 's|^ralph/||')
    ARCHIVE_FOLDER="$ARCHIVE_DIR/$DATE-$FOLDER_NAME"
    
    echo "Archiving previous run: $LAST_BRANCH"
    mkdir -p "$ARCHIVE_FOLDER"
    [ -f "$PRD_FILE" ] && cp "$PRD_FILE" "$ARCHIVE_FOLDER/"
    [ -f "$PROGRESS_FILE" ] && cp "$PROGRESS_FILE" "$ARCHIVE_FOLDER/"
    echo "   Archived to: $ARCHIVE_FOLDER"
    
    # Reset progress file for new run
    echo "# Ralph 进度日志" > "$PROGRESS_FILE"
    echo "开始时间: $(date)" >> "$PROGRESS_FILE"
    echo "---" >> "$PROGRESS_FILE"
  fi
fi

# Track current branch
if [ -f "$PRD_FILE" ]; then
  CURRENT_BRANCH=$(jq -r '.branchName // empty' "$PRD_FILE" 2>/dev/null || echo "")
  if [ -n "$CURRENT_BRANCH" ]; then
    echo "$CURRENT_BRANCH" > "$LAST_BRANCH_FILE"
  fi
fi

# Initialize progress file if it doesn't exist
if [ ! -f "$PROGRESS_FILE" ]; then
  echo "# Ralph 进度日志" > "$PROGRESS_FILE"
  echo "开始时间: $(date)" >> "$PROGRESS_FILE"
  echo "---" >> "$PROGRESS_FILE"
fi

echo "Starting Ralph (Claude) - Max iterations: $MAX_ITERATIONS"

for i in $(seq 1 $MAX_ITERATIONS); do
  echo ""
  echo "==============================================================="
  echo "  Ralph Iteration $i of $MAX_ITERATIONS"
  echo "==============================================================="

  # Wrap entire iteration in error handler - catch any error and continue to next iteration
  (
    # Pass prompt as argument (docker sandbox has no -i); --workspace so agent sees repo
    PROMPT=$(cat "$SCRIPT_DIR/CLAUDE.md")

    echo "Starting iteration $(date '+%Y-%m-%d %H:%M:%S') (timeout: 20 minutes)"

    # ------------------------------------------------------------------
    # Core fix: Use script command to provide pseudo-TTY
    # ------------------------------------------------------------------
    # This solves the TTY conflict where docker sandbox requires a TTY
    # but running in a script environment without one causes it to fail.
    # The 'script' command creates a pseudo-terminal (PTY) that makes
    # Docker think it's running in a real terminal, preventing both:
    # 1. "the input device is not a TTY" errors
    # 2. Pipe deadlocks from using $(...) capture

    set +e  # Don't exit on error for this command
    OUTPUT=$(docker sandbox run \
      --workspace "$PROJECT_ROOT" \
      -e ANTHROPIC_BASE_URL="$ANTHROPIC_BASE_URL" \
      -e ANTHROPIC_AUTH_TOKEN="$ANTHROPIC_AUTH_TOKEN" \
      claude --print "$PROMPT" \
      2>&1)
    EXIT_CODE=$?
    set -e  # Restore exit on error

    # Clean output: remove carriage returns that script command sometimes adds
    CLEAN_OUTPUT=$(echo "$OUTPUT" | tr -d '\r')
    echo "$CLEAN_OUTPUT"

    # Check if timeout occurred (exit code 124)
    if [ $EXIT_CODE -eq 124 ]; then
      echo ""
      echo "⚠️  TIMEOUT: Iteration exceeded 20 minutes"
      echo "   Docker sandbox was terminated. Will retry in next iteration..."
      echo "   Timestamp: $(date '+%Y-%m-%d %H:%M:%S')"
      exit 124
    fi

    # Check for completion signal
    if echo "$CLEAN_OUTPUT" | grep -q "<promise>COMPLETE</promise>"; then
      echo ""
      echo "✅ Ralph completed all tasks!"
      echo "   Completed at iteration $i of $MAX_ITERATIONS"
      echo "   Timestamp: $(date '+%Y-%m-%d %H:%M:%S')"
      exit 42  # Use special exit code to signal completion
    fi

    echo "✓ Iteration $i complete. Continuing..."
  ) || EXIT_CODE=$?  # Capture exit code from subshell

  # Check if timeout occurred - skip to next iteration
  if [ "${EXIT_CODE:-0}" -eq 124 ]; then
    echo "Waiting 5 seconds before retry..."
    sleep 5
    continue
  fi

  # Check if completion signal was received
  if [ "${EXIT_CODE:-0}" -eq 42 ]; then
    exit 0
  fi

  sleep 2
done

echo ""
echo "Ralph reached max iterations ($MAX_ITERATIONS) without completing all tasks."
echo "Check $PROGRESS_FILE for status."
exit 1
