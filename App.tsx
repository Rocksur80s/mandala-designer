import React, { useState, useEffect, useRef, useCallback } from 'react';
import MandalaCanvas from './components/MandalaCanvas';
import Controls from './components/Controls';
import BlueprintPanel from './components/BlueprintPanel';
import { MandalaConfig, ViewMode, ReferenceImageConfig, Segment, DrawingTool, FreehandPath, GridPoint } from './types';

// Start with a standard 16-spoke grid and 5 concentric circles, but NO drawn lines.
const INITIAL_CONFIG: MandalaConfig = {
  wallDiameterCm: 200,
  tapeWidthMm: 18,
  divisions: 16, 
  radii: [0.2, 0.4, 0.6, 0.8, 0.95],
  segments: [],
  freehandPaths: [],
  tapeColor: '#e5e7eb'
};

const INITIAL_REF_IMAGE: ReferenceImageConfig = {
  url: null,
  opacity: 0.4,
  scale: 1,
  x: 0,
  y: 0,
  rotation: 0
};

const App: React.FC = () => {
  const [config, setConfig] = useState<MandalaConfig>(INITIAL_CONFIG);
  
  // History Stacks
  const [history, setHistory] = useState<MandalaConfig[]>([]);
  const [future, setFuture] = useState<MandalaConfig[]>([]);
  
  const [viewMode, setViewMode] = useState<ViewMode>(ViewMode.BLUEPRINT);
  const [drawingTool, setDrawingTool] = useState<DrawingTool>(DrawingTool.LINE);
  const [referenceImage, setReferenceImage] = useState<ReferenceImageConfig>(INITIAL_REF_IMAGE);
  const [showColorCoding, setShowColorCoding] = useState(true);
  const [showMeasurements, setShowMeasurements] = useState(false);
  
  // View State (Zoom Only)
  const [zoom, setZoom] = useState(1);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  // Ref for the SVG to handle exports
  const svgRef = useRef<SVGSVGElement>(null);
  
  // Symmetry for the NEXT line/path to be drawn. Defaults to divisions.
  const [currentSymmetry, setCurrentSymmetry] = useState(INITIAL_CONFIG.divisions);

  // Sync default symmetry when grid divisions change
  useEffect(() => {
    setCurrentSymmetry(config.divisions);
  }, [config.divisions]);

  // --- Undo / Redo Logic ---
  const saveHistory = useCallback(() => {
    setHistory(prev => {
      const newHistory = [...prev, config];
      if (newHistory.length > 50) return newHistory.slice(newHistory.length - 50);
      return newHistory;
    });
    setFuture([]); // Clear redo stack on new action
  }, [config]);

  const undo = useCallback(() => {
    setHistory(prev => {
      if (prev.length === 0) return prev;
      const previousState = prev[prev.length - 1];
      const newHistory = prev.slice(0, -1);
      
      setFuture(f => [config, ...f]); // Push current to future
      setConfig(previousState);
      
      return newHistory;
    });
  }, [config]);

  const redo = useCallback(() => {
    setFuture(prev => {
      if (prev.length === 0) return prev;
      const nextState = prev[0];
      const newFuture = prev.slice(1);
      
      setHistory(h => [...h, config]); // Push current to history
      setConfig(nextState);
      
      return newFuture;
    });
  }, [config]);

  // --- Keyboard Shortcuts ---
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if user is typing in an input field
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.ctrlKey || e.metaKey) {
        // Undo (Ctrl+Z)
        if (e.key === 'z' || e.key === 'Z') {
          e.preventDefault();
          if (e.shiftKey) {
            redo();
          } else {
            undo();
          }
        }
        // Redo (Ctrl+Y)
        else if (e.key === 'y' || e.key === 'Y') {
          e.preventDefault();
          redo();
        }
        // Zoom Shortcuts
        else if (e.key === '=' || e.key === '+') {
          e.preventDefault();
          setZoom(z => Math.min(5, z + 0.1));
        } else if (e.key === '-') {
          e.preventDefault();
          setZoom(z => Math.max(0.2, z - 0.1));
        } else if (e.key === '0') {
           e.preventDefault();
           setZoom(1);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo]);

  // --- Action Handlers (Wrapped with History) ---

  const handleAddSegment = (segment: Segment) => {
    saveHistory();
    setConfig(prev => ({
      ...prev,
      segments: [...prev.segments, segment]
    }));
  };

  const handleAddFreehandPath = (path: FreehandPath) => {
    saveHistory();
    setConfig(prev => ({
      ...prev,
      freehandPaths: [...prev.freehandPaths, path]
    }));
  };

  const handleMoveNode = (from: GridPoint, to: GridPoint) => {
    saveHistory();
    const isSamePoint = (p1: GridPoint, p2: GridPoint) => 
      p1.rIndex === p2.rIndex && p1.angleIndex === p2.angleIndex;

    setConfig(prev => ({
      ...prev,
      segments: prev.segments.map(seg => {
        let newStart = seg.start;
        let newEnd = seg.end;
        if (isSamePoint(seg.start, from)) newStart = to;
        if (isSamePoint(seg.end, from)) newEnd = to;
        return { ...seg, start: newStart, end: newEnd };
      })
    }));
  };

  const handleDeleteNode = (target: GridPoint) => {
    saveHistory();
    const isSamePoint = (p1: GridPoint, p2: GridPoint) => 
        p1.rIndex === p2.rIndex && p1.angleIndex === p2.angleIndex;

    setConfig(prev => ({
        ...prev,
        segments: prev.segments.filter(seg => 
            !isSamePoint(seg.start, target) && !isSamePoint(seg.end, target)
        )
    }));
  };

  return (
    <div className="flex h-screen w-screen bg-gray-900 text-gray-100 font-sans overflow-hidden">
      
      {/* Left Sidebar: Controls */}
      <div className="w-80 shrink-0 h-full z-10 shadow-xl border-r border-gray-700">
        <Controls 
          config={config} 
          onChange={setConfig}
          onSaveHistory={saveHistory} 
          onUndo={undo}
          onRedo={redo}
          canUndo={history.length > 0}
          canRedo={future.length > 0}
          viewMode={viewMode}
          onToggleView={setViewMode}
          drawingTool={drawingTool}
          onToggleTool={setDrawingTool}
          referenceImage={referenceImage}
          onReferenceChange={setReferenceImage}
          showColorCoding={showColorCoding}
          onToggleColorCoding={setShowColorCoding}
          currentSymmetry={currentSymmetry}
          onSymmetryChange={setCurrentSymmetry}
          showMeasurements={showMeasurements}
          onToggleMeasurements={setShowMeasurements}
          svgRef={svgRef}
          zoom={zoom}
          setZoom={setZoom}
        />
      </div>

      {/* Center: Canvas */}
      <div className="flex-1 relative h-full flex flex-col bg-gray-800 overflow-hidden">
        {/* Sidebar Toggle Button */}
        <button
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          className={`absolute top-4 right-4 z-40 p-2 rounded-lg shadow-lg transition-all duration-200 border border-gray-600 ${
            isSidebarOpen 
              ? 'bg-gray-700 text-gray-400 hover:text-white hover:bg-gray-600' 
              : 'bg-emerald-600 text-white hover:bg-emerald-500'
          }`}
          title={isSidebarOpen ? "Hide Blueprint" : "Show Blueprint"}
        >
          {isSidebarOpen ? (
             <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
             </svg>
          ) : (
             <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
             </svg>
          )}
        </button>

        <MandalaCanvas 
          config={config} 
          viewMode={viewMode} 
          drawingTool={drawingTool}
          referenceImage={referenceImage}
          onAddSegment={handleAddSegment}
          onAddFreehandPath={handleAddFreehandPath}
          onMoveNode={handleMoveNode}
          onDeleteNode={handleDeleteNode}
          showColorCoding={showColorCoding}
          currentSymmetry={currentSymmetry}
          showMeasurements={showMeasurements}
          svgRef={svgRef}
          zoom={zoom}
        />
      </div>

      {/* Right Sidebar: Manifest/Blueprint */}
      <div 
        className={`shrink-0 h-full z-10 bg-gray-800 transition-all duration-300 ease-in-out border-l border-gray-700 ${isSidebarOpen ? 'w-96 translate-x-0' : 'w-0 border-l-0 overflow-hidden'}`}
      >
        <div className="w-96 h-full">
            <BlueprintPanel config={config} />
        </div>
      </div>
      
    </div>
  );
};

export default App;