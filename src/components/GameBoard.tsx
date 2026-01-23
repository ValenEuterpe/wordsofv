/**
 * GameBoard Component
 * Displays the crossword-style grid with word slots
 * Cells reveal letters with animation when words are solved
 */

import { useMemo } from 'react';
import type { GridSlot } from '@/lib/types';

interface Cell {
  row: number;
  col: number;
  char: string;
  slotId: string;
  solved: boolean;
  solvedBy: string | null;
}

interface GameBoardProps {
  /** Word slots from the puzzle */
  slots: GridSlot[];
  /** Grid dimensions */
  gridSize: {
    rows: number;
    cols: number;
  };
  /** Local player's ID (for highlighting their solved words) */
  localPlayerId?: string;
}

export default function GameBoard({
  slots,
  gridSize,
  localPlayerId,
}: GameBoardProps) {
  // Build a map of cells from the slots
  const cells = useMemo(() => {
    const cellMap = new Map<string, Cell & { hinted?: boolean }>();

    slots.forEach((slot) => {
      for (let i = 0; i < slot.length; i++) {
        const row = slot.row + (slot.direction === 'vertical' ? i : 0);
        const col = slot.col + (slot.direction === 'horizontal' ? i : 0);
        const key = `${row}-${col}`;

        // Get the character for this position
        const char = slot.word[i] || '';
        
        // Check if this letter has been revealed by a hint
        const filledChar = slot.filledLetters?.[i];
        const isHinted = !slot.solved && !!filledChar && filledChar !== ' ';

        // If cell already exists (intersection), keep it but update solved status if this slot is solved
        const existing = cellMap.get(key);
        if (existing) {
          // If either slot is solved, show the letter
          if (slot.solved) {
            cellMap.set(key, {
              ...existing,
              solved: true,
              solvedBy: slot.solvedBy,
              hinted: false,
            });
          } else if (isHinted && !existing.solved) {
            // Update with hinted letter if not already solved
            cellMap.set(key, {
              ...existing,
              hinted: true,
            });
          }
        } else {
          cellMap.set(key, {
            row,
            col,
            char,
            slotId: slot.id,
            solved: slot.solved,
            solvedBy: slot.solvedBy,
            hinted: isHinted,
          });
        }
      }
    });

    return Array.from(cellMap.values());
  }, [slots]);

  // Calculate cell size based on grid dimensions
  // We want the grid to fit nicely in the container
  const cellSizeClass = useMemo(() => {
    if (!gridSize?.rows || !gridSize?.cols) return 'w-8 h-8 text-base';
    const maxDimension = Math.max(gridSize.rows, gridSize.cols);
    if (maxDimension <= 5) return 'w-10 h-10 text-lg';
    if (maxDimension <= 7) return 'w-8 h-8 text-base';
    if (maxDimension <= 9) return 'w-7 h-7 text-sm';
    return 'w-6 h-6 text-xs';
  }, [gridSize]);

  // Calculate gap size based on grid dimensions
  const gapClass = useMemo(() => {
    if (!gridSize?.rows || !gridSize?.cols) return 'gap-1';
    const maxDimension = Math.max(gridSize.rows, gridSize.cols);
    if (maxDimension <= 5) return 'gap-1.5';
    if (maxDimension <= 7) return 'gap-1';
    return 'gap-0.5';
  }, [gridSize]);

  // Early return if gridSize is invalid
  if (!gridSize?.rows || !gridSize?.cols) {
    return (
      <div className="w-full h-full flex items-center justify-center">
        <p className="text-purple-300 text-sm">Loading grid...</p>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex items-center justify-center p-2">
      <div
        className={`relative ${gapClass}`}
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${gridSize.cols}, auto)`,
          gridTemplateRows: `repeat(${gridSize.rows}, auto)`,
        }}
      >
        {/* Render empty grid first for structure */}
        {Array.from({ length: gridSize.rows * gridSize.cols }).map((_, index) => {
          const row = Math.floor(index / gridSize.cols);
          const col = index % gridSize.cols;
          const cell = cells.find((c) => c.row === row && c.col === col);

          if (!cell) {
            // Empty cell (no word passes through)
            return (
              <div
                key={`empty-${row}-${col}`}
                className={`${cellSizeClass}`}
                style={{ gridRow: row + 1, gridColumn: col + 1 }}
              />
            );
          }

          const isSolvedByLocal = cell.solvedBy === localPlayerId;
          const isHinted = (cell as Cell & { hinted?: boolean }).hinted;

          return (
            <div
              key={`cell-${row}-${col}`}
              className={`
                ${cellSizeClass}
                rounded-md
                flex items-center justify-center
                font-bold
                transition-all duration-300 ease-out
                ${
                  cell.solved
                    ? isSolvedByLocal
                      ? 'bg-yellow-400 text-indigo-900 scale-105 shadow-lg shadow-yellow-400/30'
                      : 'bg-white text-indigo-900 scale-105 shadow-lg'
                    : isHinted
                      ? 'bg-purple-400/50 text-white border border-purple-400 scale-100'
                      : 'bg-white/15 border border-white/25 text-transparent'
                }
                ${cell.solved ? 'animate-pop' : ''}
                ${isHinted ? 'animate-pulse' : ''}
              `}
              style={{ gridRow: row + 1, gridColumn: col + 1 }}
            >
              {cell.solved || isHinted ? cell.char : ''}
            </div>
          );
        })}
      </div>
    </div>
  );
}
