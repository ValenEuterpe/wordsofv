/**
 * LetterWheel Component
 * Circular arrangement of letters with swipe-to-select functionality
 * Ported from HTML prototype with SVG line drawing
 */

import { useRef, useState, useCallback, useEffect } from 'react';

interface LetterNode {
  index: number;
  char: string;
  x: number; // center x position relative to wheel
  y: number; // center y position relative to wheel
}

interface LetterWheelProps {
  /** Array of letters to display in the wheel */
  letters: string[];
  /** Callback when a word is submitted (on release) */
  onWordSubmit: (word: string) => void;
  /** Callback as letters are selected (for live preview) */
  onSelectionChange?: (word: string) => void;
  /** Size of the wheel in pixels (default: 200) */
  size?: number;
}

export default function LetterWheel({
  letters,
  onWordSubmit,
  onSelectionChange,
  size = 200,
}: LetterWheelProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [nodes, setNodes] = useState<LetterNode[]>([]);
  const [selection, setSelection] = useState<LetterNode[]>([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);

  // Calculate node positions when letters change
  useEffect(() => {
    const radius = size * 0.35; // Letter circle radius
    const center = size / 2;

    const newNodes: LetterNode[] = letters.map((char, i) => {
      const angle = (i / letters.length) * Math.PI * 2 - Math.PI / 2; // Start from top
      return {
        index: i,
        char,
        x: center + radius * Math.cos(angle),
        y: center + radius * Math.sin(angle),
      };
    });

    setNodes(newNodes);
  }, [letters, size]);

  // Get point relative to wheel container
  const getRelativePoint = useCallback(
    (clientX: number, clientY: number): { x: number; y: number } | null => {
      if (!containerRef.current) return null;
      const rect = containerRef.current.getBoundingClientRect();
      return {
        x: clientX - rect.left,
        y: clientY - rect.top,
      };
    },
    []
  );

  // Find node at given position (with hit radius)
  const findNodeAt = useCallback(
    (x: number, y: number): LetterNode | null => {
      const hitRadius = size * 0.12; // Hit area radius
      return (
        nodes.find((n) => {
          const dx = n.x - x;
          const dy = n.y - y;
          return Math.sqrt(dx * dx + dy * dy) < hitRadius;
        }) || null
      );
    },
    [nodes, size]
  );

  // Add node to selection
  const addToSelection = useCallback((node: LetterNode) => {
    setSelection((prev) => {
      // Don't add if already in selection
      if (prev.some((n) => n.index === node.index)) return prev;
      const newSelection = [...prev, node];
      return newSelection;
    });
  }, []);

  // Update parent with current word
  useEffect(() => {
    const word = selection.map((n) => n.char).join('');
    onSelectionChange?.(word);
  }, [selection, onSelectionChange]);

  // Handle pointer down
  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault();
      const point = getRelativePoint(e.clientX, e.clientY);
      if (!point) return;

      const node = findNodeAt(point.x, point.y);
      if (node) {
        setIsDrawing(true);
        setSelection([node]);
        setCursorPos(point);
      }
    },
    [getRelativePoint, findNodeAt]
  );

  // Handle pointer move
  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!isDrawing) return;
      e.preventDefault();

      const point = getRelativePoint(e.clientX, e.clientY);
      if (!point) return;

      setCursorPos(point);

      const node = findNodeAt(point.x, point.y);
      if (node) {
        addToSelection(node);
      }
    },
    [isDrawing, getRelativePoint, findNodeAt, addToSelection]
  );

  // Handle pointer up
  const handlePointerUp = useCallback(() => {
    if (!isDrawing) return;

    const word = selection.map((n) => n.char).join('');
    if (word.length > 0) {
      onWordSubmit(word);
    }

    setIsDrawing(false);
    setSelection([]);
    setCursorPos(null);
  }, [isDrawing, selection, onWordSubmit]);

  // Handle pointer leave
  const handlePointerLeave = useCallback(() => {
    if (isDrawing) {
      handlePointerUp();
    }
  }, [isDrawing, handlePointerUp]);

  // Generate SVG path for selection lines
  const generatePath = (): string => {
    if (selection.length === 0) return '';

    let path = `M ${selection[0].x} ${selection[0].y}`;

    for (let i = 1; i < selection.length; i++) {
      path += ` L ${selection[i].x} ${selection[i].y}`;
    }

    // Add line to current cursor position
    if (cursorPos && isDrawing) {
      path += ` L ${cursorPos.x} ${cursorPos.y}`;
    }

    return path;
  };

  const nodeSize = size * 0.18;
  const fontSize = size * 0.08;

  return (
    <div
      ref={containerRef}
      className="relative select-none touch-none"
      style={{ width: size, height: size }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerLeave}
    >
      {/* Background circle */}
      <div
        className="absolute inset-0 rounded-full bg-white/15 border-4 border-white/25"
        style={{ width: size, height: size }}
      />

      {/* SVG for drawing lines */}
      <svg
        className="absolute inset-0 pointer-events-none"
        width={size}
        height={size}
        style={{ zIndex: 5 }}
      >
        {selection.length > 0 && (
          <path
            d={generatePath()}
            stroke="white"
            strokeWidth={size * 0.03}
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={0.6}
          />
        )}
      </svg>

      {/* Letter nodes */}
      {nodes.map((node) => {
        const isActive = selection.some((n) => n.index === node.index);
        return (
          <div
            key={node.index}
            className={`absolute rounded-full flex items-center justify-center font-bold shadow-lg transition-all duration-150 ${
              isActive
                ? 'bg-yellow-400 text-white scale-110'
                : 'bg-white text-indigo-900'
            }`}
            style={{
              width: nodeSize,
              height: nodeSize,
              left: node.x - nodeSize / 2,
              top: node.y - nodeSize / 2,
              fontSize: fontSize,
              zIndex: 10,
            }}
          >
            {node.char}
          </div>
        );
      })}
    </div>
  );
}
