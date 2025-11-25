

import React, { useMemo, useState, useRef, useEffect } from 'react';
import { MandalaConfig, ViewMode, ReferenceImageConfig, GridPoint, Segment, CIRCLE_COLORS, DrawingTool, FreehandPath, Point } from '../types';

interface MandalaCanvasProps {
  config: MandalaConfig;
  viewMode: ViewMode;
  drawingTool: DrawingTool;
  referenceImage: ReferenceImageConfig;
  onAddSegment: (seg: Segment) => void;
  onAddFreehandPath: (path: FreehandPath) => void;
  onMoveNode: (from: GridPoint, to: GridPoint) => void;
  onDeleteNode: (target: GridPoint) => void;
  showColorCoding: boolean;
  currentSymmetry: number;
  showMeasurements: boolean;
  svgRef: React.RefObject<SVGSVGElement | null>;
  zoom: number;
}

const MandalaCanvas: React.FC<MandalaCanvasProps> = ({ 
  config, 
  viewMode, 
  drawingTool,
  referenceImage, 
  onAddSegment, 
  onAddFreehandPath,
  onMoveNode,
  onDeleteNode,
  showColorCoding, 
  currentSymmetry,
  showMeasurements,
  svgRef,
  zoom
}) => {
  const { wallDiameterCm, tapeWidthMm, divisions, radii, segments, freehandPaths, tapeColor } = config;
  
  // Line Tool State
  const [activePoint, setActivePoint] = useState<GridPoint | null>(null);
  const [hoverPoint, setHoverPoint] = useState<GridPoint | null>(null);

  // Move Tool State
  const [dragStartPoint, setDragStartPoint] = useState<GridPoint | null>(null);

  // Freehand Tool State
  const [isDrawing, setIsDrawing] = useState(false);
  const [currentPathPoints, setCurrentPathPoints] = useState<Point[]>([]);

  // Container Ref for Scrolling
  const containerRef = useRef<HTMLDivElement>(null);

  // Render constants
  const CANVAS_SIZE = 1000;
  const CENTER = CANVAS_SIZE / 2;
  const MAX_RADIUS = (CANVAS_SIZE / 2) * 0.95;

  // Helpers
  const toPx = (normalizedR: number) => normalizedR * MAX_RADIUS;
  
  const getAngle = (index: number) => (index * 360) / divisions;

  const p2c = (rPx: number, angleDeg: number) => {
    const angleRad = (angleDeg - 90) * (Math.PI / 180);
    return {
      x: CENTER + rPx * Math.cos(angleRad),
      y: CENTER + rPx * Math.sin(angleRad),
    };
  };

  // Keyboard Scrolling Effect
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!containerRef.current) return;
      if (!e.ctrlKey) return;

      const SCROLL_SPEED = 20;
      switch (e.key) {
        case 'ArrowUp':
          containerRef.current.scrollBy(0, -SCROLL_SPEED);
          e.preventDefault();
          break;
        case 'ArrowDown':
          containerRef.current.scrollBy(0, SCROLL_SPEED);
          e.preventDefault();
          break;
        case 'ArrowLeft':
          containerRef.current.scrollBy(-SCROLL_SPEED, 0);
          e.preventDefault();
          break;
        case 'ArrowRight':
          containerRef.current.scrollBy(SCROLL_SPEED, 0);
          e.preventDefault();
          break;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Calculate Radius Ranks (Smallest = 1, Largest = N)
  const radiusRanks = useMemo(() => {
    const indexed = radii.map((r, i) => ({ r, i }));
    indexed.sort((a, b) => a.r - b.r);
    const ranks = new Array(radii.length).fill(0);
    indexed.forEach((item, rankIndex) => {
        ranks[item.i] = rankIndex + 1;
    });
    return ranks;
  }, [radii]);

  // Convert GridPoint to Screen Coordinates
  const getCoords = (gp: GridPoint) => {
    if (gp.rIndex === -1) return { x: CENTER, y: CENTER };
    const rVal = radii[gp.rIndex] || 0;
    const angle = getAngle(gp.angleIndex);
    return p2c(toPx(rVal), angle);
  };

  // Convert Screen/Mouse coordinates to SVG User Units (0-1000)
  const getMousePosInSvg = (e: React.MouseEvent | React.TouchEvent): Point | null => {
    if (!svgRef.current) return null;
    const rect = svgRef.current.getBoundingClientRect();
    
    let clientX, clientY;
    if ('touches' in e) {
       clientX = e.touches[0].clientX;
       clientY = e.touches[0].clientY;
    } else {
       clientX = (e as React.MouseEvent).clientX;
       clientY = (e as React.MouseEvent).clientY;
    }

    const x = (clientX - rect.left) * (CANVAS_SIZE / rect.width);
    const y = (clientY - rect.top) * (CANVAS_SIZE / rect.height);
    
    return { x, y };
  };

  // Calculate stroke
  const scaleFactor = (MAX_RADIUS * 2) / (wallDiameterCm * 10);
  const strokeWidthPx = tapeWidthMm * scaleFactor;

  // --- HANDLERS: NODE INTERACTION ---
  const handleNodeMouseDown = (gp: GridPoint) => {
    if (viewMode === ViewMode.REALISTIC) return;

    if (drawingTool === DrawingTool.LINE) {
        if (!activePoint) {
            setActivePoint(gp);
        } else {
            // Finish Line
            const newSeg: Segment = {
                start: activePoint,
                end: gp,
                id: Math.random().toString(36).substr(2, 9),
                repeats: currentSymmetry 
            };
            onAddSegment(newSeg);
            setActivePoint(null);
        }
    } else if (drawingTool === DrawingTool.MOVE) {
        setDragStartPoint(gp);
    } else if (drawingTool === DrawingTool.DELETE) {
        onDeleteNode(gp);
    }
  };

  const handleNodeMouseUp = (gp: GridPoint) => {
    if (viewMode === ViewMode.REALISTIC) return;

    if (drawingTool === DrawingTool.MOVE && dragStartPoint) {
        if (dragStartPoint.rIndex !== gp.rIndex || dragStartPoint.angleIndex !== gp.angleIndex) {
             onMoveNode(dragStartPoint, gp);
        }
        setDragStartPoint(null);
    }
  };

  // --- HANDLERS: FREEHAND TOOL & GLOBAL EVENTS ---
  const handleSvgMouseDown = (e: React.MouseEvent | React.TouchEvent) => {
    if (viewMode === ViewMode.REALISTIC) return;
    
    if (drawingTool === DrawingTool.FREEHAND) {
        const pos = getMousePosInSvg(e);
        if (pos) {
          setIsDrawing(true);
          setCurrentPathPoints([pos]);
        }
    }
  };

  const handleSvgMouseMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (drawingTool === DrawingTool.FREEHAND && isDrawing) {
        const pos = getMousePosInSvg(e);
        if (pos) {
          setCurrentPathPoints(prev => [...prev, pos]);
        }
    }
  };

  const handleSvgMouseUp = () => {
    if (drawingTool === DrawingTool.FREEHAND && isDrawing) {
        setIsDrawing(false);
        if (currentPathPoints.length > 2) {
          const newPath: FreehandPath = {
            id: Math.random().toString(36).substr(2, 9),
            points: currentPathPoints,
            repeats: currentSymmetry
          };
          onAddFreehandPath(newPath);
        }
        setCurrentPathPoints([]);
    }
    
    if (drawingTool === DrawingTool.MOVE) {
        setDragStartPoint(null);
    }
  };

  // --- RENDERING ---

  const isRealistic = viewMode === ViewMode.REALISTIC;
  const finalTapeColor = isRealistic ? (tapeColor || '#e5e7eb') : 'currentColor';

  // Memoize set of points that are part of an existing segment
  const connectedNodeKeys = useMemo(() => {
    const keys = new Set<string>();
    segments.forEach(s => {
        keys.add(`${s.start.rIndex}:${s.start.angleIndex}`);
        keys.add(`${s.end.rIndex}:${s.end.angleIndex}`);
    });
    return keys;
  }, [segments]);

  // Generate Interaction Nodes (Intersections)
  const interactionNodes = useMemo(() => {
    if (viewMode === ViewMode.REALISTIC || drawingTool === DrawingTool.FREEHAND) return null;

    const nodes = [];
    nodes.push({ rIndex: -1, angleIndex: 0 }); // Center

    for (let r = 0; r < radii.length; r++) {
      for (let a = 0; a < divisions; a++) {
        nodes.push({ rIndex: r, angleIndex: a });
      }
    }

    return nodes.map((gp, i) => {
      const { x, y } = getCoords(gp);
      const isStart = activePoint && activePoint.rIndex === gp.rIndex && activePoint.angleIndex === gp.angleIndex;
      const isDragStart = dragStartPoint && dragStartPoint.rIndex === gp.rIndex && dragStartPoint.angleIndex === gp.angleIndex;
      const isHover = hoverPoint && hoverPoint.rIndex === gp.rIndex && hoverPoint.angleIndex === gp.angleIndex;
      const isConnected = connectedNodeKeys.has(`${gp.rIndex}:${gp.angleIndex}`);
      
      let fillColor = "transparent";
      let strokeColor = "transparent";
      let radius = 4;

      if (drawingTool === DrawingTool.LINE) {
        if (isStart) { fillColor = "#10b981"; strokeColor = "#fff"; radius = 6; }
        else if (isHover) { fillColor = "#34d399"; radius = 5; }
      } else if (drawingTool === DrawingTool.MOVE) {
        if (isDragStart) { fillColor = "#fbbf24"; strokeColor="#fff"; radius = 7; }
        else if (isHover) { fillColor = "#fcd34d"; radius = 6; }
        else if (isConnected) { fillColor = "#3b82f6"; strokeColor = "white"; radius = 5; }
      } else if (drawingTool === DrawingTool.DELETE) {
         if (isHover && isConnected) { fillColor = "#ef4444"; strokeColor="white"; radius = 7; }
         else if (isConnected) { fillColor = "#fca5a5"; strokeColor="#fee2e2"; radius = 5; }
      }

      return (
        <circle
          key={`node-${i}`}
          cx={x} cy={y}
          r={radius} 
          fill={fillColor} 
          stroke={strokeColor}
          strokeWidth={1}
          className={`${drawingTool === DrawingTool.MOVE && isConnected ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'} transition-all duration-200`}
          style={{ pointerEvents: 'all' }} 
          onMouseEnter={() => setHoverPoint(gp)}
          onMouseLeave={() => setHoverPoint(null)}
          onMouseDown={(e) => {
             e.stopPropagation();
             handleNodeMouseDown(gp);
          }}
          onMouseUp={(e) => {
              e.stopPropagation();
              handleNodeMouseUp(gp);
          }}
        />
      );
    });
  }, [radii, divisions, activePoint, dragStartPoint, hoverPoint, viewMode, drawingTool, connectedNodeKeys]);

  /**
   * ADVANCED PATH GENERATION
   * Groups connected segments into single <path> elements to ensure Miter Joins (sharp corners) work.
   */
  const segmentPaths = useMemo(() => {
    // 1. Group segments by Repeats count (symmetries)
    const groups: { [repeats: number]: Segment[] } = {};
    segments.forEach(seg => {
        if (!groups[seg.repeats]) groups[seg.repeats] = [];
        groups[seg.repeats].push(seg);
    });

    const renderedGroups = [];

    // 2. Process each symmetry group
    for (const [repeatsStr, segs] of Object.entries(groups)) {
        const repeats = parseInt(repeatsStr);
        const rotationStep = 360 / repeats;

        const pointToCoord = new Map<string, {x:number, y:number}>();
        const getKey = (gp: GridPoint) => `${gp.rIndex}:${gp.angleIndex}`;
        
        segs.forEach(seg => {
            const k1 = getKey(seg.start);
            const k2 = getKey(seg.end);
            
            // Store base coordinates (rotation 0)
            const r1 = seg.start.rIndex === -1 ? 0 : radii[seg.start.rIndex];
            const a1 = seg.start.rIndex === -1 ? 0 : getAngle(seg.start.angleIndex);
            pointToCoord.set(k1, p2c(toPx(r1), a1));

            const r2 = seg.end.rIndex === -1 ? 0 : radii[seg.end.rIndex];
            const a2 = seg.end.rIndex === -1 ? 0 : getAngle(seg.end.angleIndex);
            pointToCoord.set(k2, p2c(toPx(r2), a2));
        });

        // Combine all segments of this symmetry group into one massive path description
        let combinedD = segs.map(seg => {
            const k1 = getKey(seg.start);
            const k2 = getKey(seg.end);
            const p1 = pointToCoord.get(k1)!;
            const p2 = pointToCoord.get(k2)!;
            return `M ${p1.x} ${p1.y} L ${p2.x} ${p2.y}`;
        }).join(" ");

        // Create the rotated copies
        const copies = [];
        for (let i = 0; i < repeats; i++) {
             const rot = i * rotationStep;
             copies.push(
                <path
                    key={`group-${repeats}-${i}`}
                    d={combinedD}
                    transform={`rotate(${rot}, ${CENTER}, ${CENTER})`}
                    fill="none"
                    stroke={finalTapeColor}
                    strokeOpacity={isRealistic ? 0.9 : 1}
                    strokeWidth={strokeWidthPx}
                    strokeLinecap="round" // Round caps
                    strokeLinejoin="miter" // Sharp joins
                    strokeMiterlimit="4"
                    className="pointer-events-none"
                />
             );
        }
        renderedGroups.push(<g key={`grp-${repeats}`}>{copies}</g>);
    }

    return renderedGroups;
  }, [segments, divisions, radii, strokeWidthPx, isRealistic, finalTapeColor, CENTER]);

  // Generate Freehand Paths
  const freehandRendered = useMemo(() => {
    return freehandPaths.map((path) => {
      const d = path.points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
      const rotationStep = 360 / path.repeats;
      
      const copies = [];
      for(let i=0; i<path.repeats; i++) {
        const rot = i * rotationStep;
        copies.push(
          <path 
            key={`${path.id}-${i}`}
            d={d}
            transform={`rotate(${rot}, ${CENTER}, ${CENTER})`}
            fill="none"
            stroke={finalTapeColor}
            strokeOpacity={isRealistic ? 0.9 : 1}
            strokeWidth={strokeWidthPx}
            strokeLinejoin="miter" // Sharp corners
            strokeMiterlimit="10"
            strokeLinecap="round" // Round caps
            className="pointer-events-none"
          />
        )
      }
      return <g key={path.id}>{copies}</g>;
    });
  }, [freehandPaths, strokeWidthPx, isRealistic, finalTapeColor, CENTER]);

  // Generate Current Drawing Temp Path
  const activeDrawingRendered = useMemo(() => {
    if (currentPathPoints.length < 2) return null;
    const d = currentPathPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
    const rotationStep = 360 / currentSymmetry;

    const copies = [];
      for(let i=0; i<currentSymmetry; i++) {
        const rot = i * rotationStep;
        copies.push(
          <path 
            key={`temp-${i}`}
            d={d}
            transform={`rotate(${rot}, ${CENTER}, ${CENTER})`}
            fill="none"
            stroke="#ef4444" 
            strokeWidth={strokeWidthPx}
            strokeLinecap="round"
            strokeLinejoin="miter"
            strokeDasharray="4 4"
            opacity={0.7}
            className="pointer-events-none"
          />
        )
      }
      return <g>{copies}</g>;
  }, [currentPathPoints, currentSymmetry, strokeWidthPx, CENTER]);

  // Generate Temporary Line
  const tempLine = useMemo(() => {
    if (drawingTool === DrawingTool.LINE && activePoint && hoverPoint) {
        const p1 = getCoords(activePoint);
        const p2 = getCoords(hoverPoint);
        return (
          <line 
            x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y}
            stroke="#10b981" strokeWidth="2" strokeDasharray="5 5"
            className="animate-pulse pointer-events-none"
          />
        );
    }
    
    if (drawingTool === DrawingTool.MOVE && dragStartPoint && hoverPoint) {
         const p1 = getCoords(dragStartPoint);
         const p2 = getCoords(hoverPoint);
         return (
            <line 
                x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y}
                stroke="#fbbf24" strokeWidth="2" strokeDasharray="4 2"
                className="pointer-events-none"
            />
         );
    }
    return null;
  }, [activePoint, hoverPoint, dragStartPoint, drawingTool]);


  // Blueprint Guides
  const guides = (
    <g className="pointer-events-none">
       {/* Radial Lines (Spokes) */}
       {Array.from({ length: divisions }).map((_, i) => {
          const deg = getAngle(i);
          const p = p2c(MAX_RADIUS, deg);
          const labelP = p2c(MAX_RADIUS + 20, deg);
          
          const isHorizontal = Math.abs(deg % 180) < 0.1;
          const isVertical = Math.abs(deg % 180 - 90) < 0.1;
          const isMainAxis = isHorizontal || isVertical;
          
          const colorIndex = divisions % 2 === 0 ? i % (divisions / 2) : i;
          
          let spokeColor;
          let spokeWidth;
          let spokeOpacity;

          if (isMainAxis) {
             spokeColor = '#000000';
             spokeWidth = '2';
             spokeOpacity = '1';
          } else {
             spokeColor = showColorCoding ? CIRCLE_COLORS[colorIndex % CIRCLE_COLORS.length] : 'red';
             spokeWidth = showColorCoding ? "1.5" : "1";
             spokeOpacity = showColorCoding ? "0.6" : "0.2";
          }
          
          return (
             <g key={`rad-${i}`}>
               <line 
                 x1={CENTER} y1={CENTER} x2={p.x} y2={p.y}
                 stroke={spokeColor} 
                 strokeWidth={spokeWidth} 
                 opacity={spokeOpacity}
               />
               {/* Spoke Index Label */}
               {showMeasurements && (
                 <text
                    x={labelP.x} y={labelP.y}
                    fill={spokeColor}
                    fontSize="10"
                    fontFamily="monospace"
                    textAnchor="middle"
                    alignmentBaseline="middle"
                    fontWeight="bold"
                    opacity={0.8}
                 >
                   {i}
                 </text>
               )}
             </g>
          )
       })}
       
       {/* Concentric Circles */}
       {radii.map((r, i) => (
         <circle 
           key={`circ-${i}`}
           cx={CENTER} cy={CENTER} r={toPx(r)}
           fill="none" 
           stroke={showColorCoding ? CIRCLE_COLORS[i % CIRCLE_COLORS.length] : 'red'} 
           strokeWidth="1.5" 
           opacity={showColorCoding ? 0.6 : 0.2}
         />
       ))}
    </g>
  );

  // Measurement Labels
  const measurements = useMemo(() => {
    if (!showMeasurements) return null;
    const maxRadiusMm = (wallDiameterCm / 2) * 10;
    
    return (
      <g className="pointer-events-none select-none">
        {radii.map((r, i) => {
          const px = toPx(r);
          const mm = Math.round(r * maxRadiusMm);
          const color = showColorCoding ? CIRCLE_COLORS[i % CIRCLE_COLORS.length] : (isRealistic ? "#fff" : "#000");
          const rank = radiusRanks[i]; 

          return (
            <g key={`measure-${i}`}>
              <rect 
                x={CENTER - 26} y={CENTER - px - 11} width={52} height={15} 
                fill={isRealistic ? "rgba(0,0,0,0.8)" : "rgba(255,255,255,0.9)"} rx={3}
              />
              <text
                x={CENTER} y={CENTER - px} dy={1} 
                textAnchor="middle" alignmentBaseline="middle"
                fontSize={10} fontFamily="monospace"
                fill={color} fontWeight="bold"
              >
                C{rank}: {mm}mm
              </text>
            </g>
          );
        })}
      </g>
    );
  }, [radii, showMeasurements, wallDiameterCm, isRealistic, showColorCoding, radiusRanks]);

  return (
    <div 
      ref={containerRef}
      className={`relative w-full h-full overflow-auto grid place-items-center ${isRealistic ? 'bg-black' : 'bg-gray-50'}`}
    >
      
      <svg 
        ref={svgRef}
        viewBox="0 0 1000 1000"
        style={{ width: `${1000 * zoom}px`, height: `${1000 * zoom}px` }}
        className={`bg-transparent z-10 ${isRealistic ? 'text-white' : 'text-black'} touch-none shrink-0`}
        xmlns="http://www.w3.org/2000/svg"
        onMouseDown={handleSvgMouseDown}
        onMouseMove={handleSvgMouseMove}
        onMouseUp={handleSvgMouseUp}
        onMouseLeave={handleSvgMouseUp}
        onTouchStart={handleSvgMouseDown}
        onTouchMove={handleSvgMouseMove}
        onTouchEnd={handleSvgMouseUp}
      >
        <defs>
          <filter id="glow">
            <feGaussianBlur stdDeviation="1.5" result="coloredBlur"/>
            <feMerge><feMergeNode in="coloredBlur"/><feMergeNode in="SourceGraphic"/></feMerge>
          </filter>
        </defs>

        {referenceImage.url && (
            <image
                href={referenceImage.url}
                x="0" y="0" width="1000" height="1000"
                preserveAspectRatio="xMidYMid meet"
                opacity={referenceImage.opacity}
                transform={`
                    translate(${referenceImage.x}, ${referenceImage.y}) 
                    rotate(${referenceImage.rotation}, 500, 500) 
                    translate(500, 500) scale(${referenceImage.scale}) translate(-500, -500)
                `}
                className="pointer-events-none"
            />
        )}
        
        <rect 
            x="0" y="0" width="1000" height="1000"
            fill={isRealistic ? "black" : "white"} 
            fillOpacity={drawingTool === DrawingTool.FREEHAND && !isRealistic ? 0.01 : 0} 
            style={{ cursor: drawingTool === DrawingTool.FREEHAND && !isRealistic ? 'crosshair' : 'default' }}
        />

        {!isRealistic && guides}

        <g filter={isRealistic ? "url(#glow)" : ""}>
          {segmentPaths}
          {freehandRendered}
          {activeDrawingRendered}
        </g>
        
        {measurements}

        {!isRealistic && interactionNodes}
        {!isRealistic && tempLine}

      </svg>
      
      {!isRealistic && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 bg-gray-900/80 text-white px-4 py-2 rounded-full text-xs pointer-events-none backdrop-blur-sm shadow-xl flex flex-col items-center z-50">
          <span>
            {drawingTool === DrawingTool.FREEHAND && "Click and drag to draw freehand"}
            {drawingTool === DrawingTool.LINE && (activePoint ? "Click a second point to connect" : "Click any intersection point to start a line")}
            {drawingTool === DrawingTool.MOVE && "Drag a blue node to a new position"}
            {drawingTool === DrawingTool.DELETE && "Click a highlighted node to delete connected lines"}
          </span>
          {!activePoint && !dragStartPoint && (
             <span className="text-emerald-400 font-mono text-[10px] mt-0.5">
               Active Symmetry: {currentSymmetry}x copies
             </span>
          )}
        </div>
      )}
    </div>
  );
};

export default MandalaCanvas;