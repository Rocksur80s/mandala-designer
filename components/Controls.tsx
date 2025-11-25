import React, { useRef, useState, useEffect, useMemo } from 'react';
import { MandalaConfig, ViewMode, ReferenceImageConfig, CIRCLE_COLORS, DrawingTool, ProjectFile } from '../types';

interface ControlsProps {
  config: MandalaConfig;
  onChange: (newConfig: MandalaConfig) => void;
  onSaveHistory: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  viewMode: ViewMode;
  onToggleView: (mode: ViewMode) => void;
  drawingTool: DrawingTool;
  onToggleTool: (tool: DrawingTool) => void;
  referenceImage: ReferenceImageConfig;
  onReferenceChange: (newRef: ReferenceImageConfig) => void;
  showColorCoding: boolean;
  onToggleColorCoding: (val: boolean) => void;
  currentSymmetry: number;
  onSymmetryChange: (val: number) => void;
  showMeasurements: boolean;
  onToggleMeasurements: (val: boolean) => void;
  svgRef: React.RefObject<SVGSVGElement | null>;
  zoom: number;
  setZoom: (z: number) => void;
}

const Slider = ({ label, value, min, max, step, onChange, unit = "" }: any) => {
  const [inputValue, setInputValue] = useState(String(value));

  useEffect(() => {
    setInputValue(String(value));
  }, [value]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setInputValue(raw);
    const val = parseFloat(raw);
    if (!isNaN(val)) {
      onChange(val);
    }
  };

  return (
    <div className="mb-4">
      <div className="flex justify-between items-center mb-1">
        <label className="text-xs text-gray-400 uppercase font-semibold tracking-wider">{label}</label>
        <div className="flex items-center">
          <input
            type="number"
            min={min}
            max={max}
            step={step}
            value={inputValue}
            onChange={handleInputChange}
            className="w-16 bg-gray-900 border border-gray-600 rounded px-1 py-0.5 text-right text-xs text-emerald-400 font-mono focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all"
          />
          <span className="ml-1 text-xs text-emerald-400 font-mono min-w-[20px]">{unit}</span>
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-emerald-500 hover:accent-emerald-400"
      />
    </div>
  );
};

const Controls: React.FC<ControlsProps> = ({ 
  config, 
  onChange, 
  onSaveHistory,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  viewMode, 
  onToggleView, 
  drawingTool, 
  onToggleTool,
  referenceImage, 
  onReferenceChange, 
  showColorCoding, 
  onToggleColorCoding, 
  currentSymmetry, 
  onSymmetryChange,
  showMeasurements,
  onToggleMeasurements,
  svgRef,
  zoom,
  setZoom
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const projectInputRef = useRef<HTMLInputElement>(null);

  const update = (key: keyof MandalaConfig, val: any) => {
    onChange({ ...config, [key]: val });
  };

  const updateRef = (key: keyof ReferenceImageConfig, val: any) => {
    onReferenceChange({ ...referenceImage, [key]: val });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (evt) => {
        // Reset alignment when new image loads
        onReferenceChange({
          url: evt.target?.result as string,
          opacity: 0.4,
          scale: 1,
          x: 0,
          y: 0,
          rotation: 0
        });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSaveProject = () => {
    const projectData: ProjectFile = {
      version: 1,
      timestamp: Date.now(),
      config: config,
      referenceImage: referenceImage,
      currentSymmetry: currentSymmetry
    };
    
    const blob = new Blob([JSON.stringify(projectData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `mandala-project-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleLoadProject = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (evt) => {
        try {
          const raw = evt.target?.result as string;
          const data = JSON.parse(raw) as ProjectFile;
          
          if (data.config) onChange(data.config);
          if (data.referenceImage) onReferenceChange(data.referenceImage);
          if (data.currentSymmetry) onSymmetryChange(data.currentSymmetry);
          
          alert("Project loaded successfully!");
        } catch (err) {
          console.error(err);
          alert("Failed to load project file. Invalid format.");
        }
      };
      reader.readAsText(file);
    }
    // Reset input
    if (e.target) e.target.value = '';
  };

  // Export Functions
  const handleExport = (format: 'svg' | 'png' | 'jpg') => {
    if (!svgRef.current) return;
    const svgData = new XMLSerializer().serializeToString(svgRef.current);
    const svgBlob = new Blob([svgData], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);

    if (format === 'svg') {
      const link = document.createElement("a");
      link.href = url;
      link.download = `mandala-export-${Date.now()}.svg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } else {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const scale = 2; 
        canvas.width = 1000 * scale;
        canvas.height = 1000 * scale;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        ctx.fillStyle = viewMode === ViewMode.REALISTIC ? "black" : "white";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        
        const link = document.createElement("a");
        link.download = `mandala-export-${Date.now()}.${format}`;
        link.href = canvas.toDataURL(`image/${format === 'jpg' ? 'jpeg' : 'png'}`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      };
      img.src = url;
    }
  };

  // Grid Management
  const updateRadius = (index: number, val: number) => {
    const newRadii = [...config.radii];
    newRadii[index] = val;
    update('radii', newRadii);
  };

  const addCircle = () => {
    const currentMax = config.radii.length > 0 ? Math.max(...config.radii) : 0;
    let newR = currentMax + 0.1;
    if (newR > 1.0) newR = 0.98; 
    if (config.radii.length === 0) newR = 0.5;

    const newRadii = [...config.radii, newR];
    update('radii', newRadii);
  };

  const removeCircle = (index: number) => {
    const newRadii = config.radii.filter((_, i) => i !== index);
    update('radii', newRadii);
  };

  const resetView = () => {
      setZoom(1);
  };

  const sortedRadiiList = useMemo(() => {
    return config.radii
      .map((r, originalIndex) => ({ r, originalIndex }))
      .sort((a, b) => a.r - b.r);
  }, [config.radii]);

  return (
    <div className="bg-gray-800 p-6 h-full overflow-y-auto custom-scrollbar">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-xl font-bold text-white tracking-tight">Mandala<span className="text-emerald-500">Construct</span></h1>
        <div className="flex bg-gray-700 rounded-lg p-1">
          <button
            onClick={() => onToggleView(ViewMode.BLUEPRINT)}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${viewMode === ViewMode.BLUEPRINT ? 'bg-emerald-600 text-white shadow' : 'text-gray-400 hover:text-white'}`}
          >
            Edit
          </button>
          <button
            onClick={() => onToggleView(ViewMode.REALISTIC)}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-all ${viewMode === ViewMode.REALISTIC ? 'bg-emerald-600 text-white shadow' : 'text-gray-400 hover:text-white'}`}
          >
            View
          </button>
        </div>
      </div>

      <div className="space-y-6">
        
        {/* Project Management */}
        <div className="bg-gray-700/30 p-4 rounded-lg border border-emerald-900/50">
           <h3 className="text-sm font-semibold text-white mb-2">Project</h3>
           <div className="flex gap-2">
             <button
               onClick={handleSaveProject}
               className="flex-1 bg-gray-700 hover:bg-gray-600 text-emerald-300 text-xs py-2 rounded transition-colors flex items-center justify-center gap-2 border border-emerald-900"
             >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" /></svg>
                Save
             </button>
             <button
               onClick={() => projectInputRef.current?.click()}
               className="flex-1 bg-gray-700 hover:bg-gray-600 text-blue-300 text-xs py-2 rounded transition-colors flex items-center justify-center gap-2 border border-blue-900"
             >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
                Load
             </button>
             <input type="file" ref={projectInputRef} onChange={handleLoadProject} accept=".json" className="hidden" />
           </div>
        </div>

        {/* View Controls (Zoom Only) */}
        <div className="bg-gray-700/30 p-4 rounded-lg border border-gray-700">
           <div className="flex justify-between items-center mb-2">
              <h3 className="text-sm font-semibold text-white">Canvas Zoom</h3>
              <button 
                onClick={resetView} 
                className="text-[10px] text-gray-400 hover:text-white uppercase"
              >
                Reset
              </button>
           </div>
           
           <Slider 
             label="Zoom Level" 
             value={Math.round(zoom * 100)} 
             min={20} 
             max={500} 
             step={10} 
             unit="%" 
             onChange={(val: number) => setZoom(val / 100)} 
           />
           
           <p className="text-[10px] text-gray-500 italic mt-2 text-center">
             Ctrl+Arrows to Pan. Scroll to Move.
           </p>
        </div>

        {/* Tool Selector */}
        <div className="bg-gray-700/30 p-4 rounded-lg border border-gray-700">
           <h3 className="text-sm font-semibold text-white mb-2">Drawing Tool</h3>
           <div className="grid grid-cols-4 gap-2">
             <button
               onClick={() => onToggleTool(DrawingTool.LINE)}
               className={`py-2 px-1 rounded text-xs font-medium flex flex-col items-center justify-center gap-1 transition-colors ${drawingTool === DrawingTool.LINE ? 'bg-emerald-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'}`}
             >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                Lines
             </button>
             <button
               onClick={() => onToggleTool(DrawingTool.FREEHAND)}
               className={`py-2 px-1 rounded text-xs font-medium flex flex-col items-center justify-center gap-1 transition-colors ${drawingTool === DrawingTool.FREEHAND ? 'bg-emerald-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'}`}
             >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg>
                Sketch
             </button>
              <button
               onClick={() => onToggleTool(DrawingTool.MOVE)}
               className={`py-2 px-1 rounded text-xs font-medium flex flex-col items-center justify-center gap-1 transition-colors ${drawingTool === DrawingTool.MOVE ? 'bg-emerald-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'}`}
             >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" /></svg>
                Move
             </button>
             <button
               onClick={() => onToggleTool(DrawingTool.DELETE)}
               className={`py-2 px-1 rounded text-xs font-medium flex flex-col items-center justify-center gap-1 transition-colors ${drawingTool === DrawingTool.DELETE ? 'bg-red-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'}`}
             >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                Delete
             </button>
           </div>
        </div>

        {/* Wall & Grid Specs */}
        <div className="bg-gray-700/30 p-4 rounded-lg border border-gray-700">
           <h3 className="text-sm font-semibold text-white mb-4">Grid Config</h3>
           
           <Slider label="Wall Size" value={config.wallDiameterCm} min={50} max={500} step={1} unit="cm" onChange={(v: number) => update('wallDiameterCm', v)} />
           <Slider label="Tape Width" value={config.tapeWidthMm} min={3} max={50} step={1} unit="mm" onChange={(v: number) => update('tapeWidthMm', v)} />
           <Slider label="Radial Spokes" value={config.divisions} min={4} max={64} step={1} onChange={(v: number) => update('divisions', v)} />
           
           {/* Tape Color Picker */}
           <div className="flex justify-between items-center mb-4">
              <label className="text-xs text-gray-400 uppercase font-semibold tracking-wider">Tape Color</label>
              <input 
                type="color" 
                value={config.tapeColor || '#e5e7eb'}
                onChange={(e) => update('tapeColor', e.target.value)}
                className="w-8 h-6 bg-transparent border-0 p-0 cursor-pointer"
              />
           </div>

           <div className="flex items-center justify-between mt-4 bg-gray-900/50 p-2 rounded">
             <span className="text-xs text-gray-400 font-semibold uppercase">Show Metrics</span>
             <button 
               onClick={() => onToggleMeasurements(!showMeasurements)}
               className={`w-10 h-5 flex items-center rounded-full p-1 transition-colors ${showMeasurements ? 'bg-emerald-600' : 'bg-gray-600'}`}
             >
               <div className={`bg-white w-3 h-3 rounded-full shadow-md transform transition-transform ${showMeasurements ? 'translate-x-5' : 'translate-x-0'}`} />
             </button>
          </div>
        </div>

        {/* Drawing Settings */}
        <div className="bg-gray-700/30 p-4 rounded-lg border border-emerald-900/50">
           <h3 className="text-sm font-semibold text-white mb-4">Symmetry</h3>
           <Slider 
            label="Repeats" 
            value={currentSymmetry} 
            min={1} max={config.divisions} step={1} 
            unit="x"
            onChange={onSymmetryChange} 
          />
          {currentSymmetry !== config.divisions && (
            <button 
              onClick={() => onSymmetryChange(config.divisions)}
              className="w-full text-xs bg-gray-600 hover:bg-emerald-600 text-white py-1 rounded transition-colors mb-2"
            >
              Sync to Grid ({config.divisions})
            </button>
          )}
        </div>

        {/* Concentric Circles Control */}
        <div className="bg-gray-700/30 p-4 rounded-lg border border-gray-700">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-sm font-semibold text-white">Concentric Circles</h3>
            <div className="flex items-center gap-2">
               <button 
                onClick={() => onToggleColorCoding(!showColorCoding)}
                className={`w-4 h-4 rounded-full border border-gray-500 ${showColorCoding ? 'bg-gradient-to-tr from-blue-500 to-pink-500' : 'bg-red-500'}`}
               />
               <button onClick={addCircle} className="text-xs bg-emerald-700 hover:bg-emerald-600 px-2 py-1 rounded text-white transition-colors">+</button>
            </div>
          </div>
          
          <div className="space-y-3 max-h-48 overflow-y-auto pr-2 custom-scrollbar">
            {sortedRadiiList.map((item, displayIndex) => (
              <div key={item.originalIndex} className="flex items-center gap-2">
                <div 
                  className="w-4 h-4 rounded-full shrink-0 border border-gray-600"
                  style={{ backgroundColor: showColorCoding ? CIRCLE_COLORS[item.originalIndex % CIRCLE_COLORS.length] : '#ef4444' }}
                />
                <span className="text-xs text-gray-500 w-4 font-mono">{displayIndex + 1}</span>
                <input
                    type="number" min={0.05} max={1} step={0.01} value={item.r}
                    onChange={(e) => updateRadius(item.originalIndex, parseFloat(e.target.value))}
                    className="w-14 bg-gray-600 border border-gray-500 rounded px-1 py-0.5 text-center text-xs text-emerald-300 font-mono focus:outline-none focus:border-emerald-500"
                />
                <input
                  type="range" min={0.05} max={1} step={0.01} value={item.r}
                  onChange={(e) => updateRadius(item.originalIndex, parseFloat(e.target.value))}
                  className="flex-1 h-1 bg-gray-600 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                />
                <button onClick={() => removeCircle(item.originalIndex)} className="text-gray-500 hover:text-red-400 transition-colors">×</button>
              </div>
            ))}
          </div>
        </div>

        {/* Global Actions */}
        <div className="grid grid-cols-2 gap-2">
          <button 
            onClick={onUndo}
            disabled={!canUndo}
            className="bg-gray-700 hover:bg-gray-600 disabled:opacity-50 text-white text-xs py-2 rounded transition-colors flex items-center justify-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" /></svg>
            Undo (Ctrl+Z)
          </button>
           <button 
            onClick={onRedo}
            disabled={!canRedo}
            className="bg-gray-700 hover:bg-gray-600 disabled:opacity-50 text-white text-xs py-2 rounded transition-colors flex items-center justify-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 10h-10a8 8 0 00-8 8v2M21 10l-6 6m6-6l-6-6" /></svg>
            Redo (Ctrl+Y)
          </button>
        </div>

        {/* Export Section */}
        <div className="bg-gray-700/30 p-4 rounded-lg border border-gray-700">
           <h3 className="text-sm font-semibold text-white mb-2">Export Image</h3>
          <div className="flex gap-2">
            <button onClick={() => handleExport('png')} className="flex-1 bg-gray-600 hover:bg-gray-500 text-white text-xs py-2 rounded transition-colors font-mono">PNG</button>
            <button onClick={() => handleExport('jpg')} className="flex-1 bg-gray-600 hover:bg-gray-500 text-white text-xs py-2 rounded transition-colors font-mono">JPG</button>
            <button onClick={() => handleExport('svg')} className="flex-1 bg-emerald-700 hover:bg-emerald-600 text-white text-xs py-2 rounded transition-colors font-mono">SVG</button>
          </div>
        </div>

        {/* Reference Image */}
        <div className="bg-gray-700/30 p-4 rounded-lg border border-gray-700">
           <h3 className="text-sm font-semibold text-white mb-4">Reference Overlay</h3>
          {!referenceImage.url ? (
            <div 
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-gray-600 rounded-lg p-4 text-center cursor-pointer hover:border-emerald-500 hover:text-emerald-500 transition-all"
            >
              <span className="text-xs font-medium">Upload Image</span>
            </div>
          ) : (
             <div className="space-y-4">
                <div className="space-y-2">
                    <Slider label="Opacity" value={referenceImage.opacity} min={0} max={1} step={0.05} onChange={(v: number) => updateRef('opacity', v)} />
                    <Slider label="Scale" value={referenceImage.scale} min={0.1} max={3} step={0.01} onChange={(v: number) => updateRef('scale', v)} />
                    <Slider label="Rotation" value={referenceImage.rotation} min={-180} max={180} step={1} unit="°" onChange={(v: number) => updateRef('rotation', v)} />
                    <Slider label="Offset X" value={referenceImage.x} min={-500} max={500} step={1} unit="px" onChange={(v: number) => updateRef('x', v)} />
                    <Slider label="Offset Y" value={referenceImage.y} min={-500} max={500} step={1} unit="px" onChange={(v: number) => updateRef('y', v)} />
                </div>
                 <div className="text-center">
                    <button onClick={() => onReferenceChange({...referenceImage, url: null})} className="text-xs text-red-400 hover:text-red-300 underline">Remove Image</button>
                 </div>
             </div>
          )}
          <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept="image/*" className="hidden" />
        </div>

      </div>
    </div>
  );
};

export default Controls;