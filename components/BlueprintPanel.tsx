
import React, { useMemo } from 'react';
import { MandalaConfig } from '../types';

interface BlueprintPanelProps {
  config: MandalaConfig;
}

const BlueprintPanel: React.FC<BlueprintPanelProps> = ({ config }) => {
  const { wallDiameterCm, radii, divisions, segments, freehandPaths } = config;
  const radius = wallDiameterCm / 2;

  const format = (val: number) => val.toFixed(1);
  const toMm = (val: number) => Math.round(val * 10);

  // Calculate ranks (Smallest = 1) for blueprint display
  const radiusRanks = useMemo(() => {
    const indexed = radii.map((r, i) => ({ r, i }));
    indexed.sort((a, b) => a.r - b.r);
    const ranks = new Array(radii.length).fill(0);
    indexed.forEach((item, rankIndex) => {
        ranks[item.i] = rankIndex + 1;
    });
    return ranks;
  }, [radii]);

  // Sorted list for "Concentric Circles" section
  const sortedRadiiList = useMemo(() => {
    return radii
      .map((r, i) => ({ r, i, rank: radiusRanks[i] }))
      .sort((a, b) => a.r - b.r);
  }, [radii, radiusRanks]);

  return (
    <div className="bg-gray-800 p-6 rounded-lg border border-gray-700 h-full overflow-y-auto">
      <h2 className="text-xl font-bold text-white mb-4 border-b border-gray-600 pb-2">
        <span className="text-emerald-400">Construction</span> Manifest
      </h2>

      <div className="space-y-6 text-sm text-gray-300">
        
        <section>
          <h3 className="text-emerald-300 font-semibold mb-2">1. Grid Setup</h3>
          <ul className="list-disc pl-4 space-y-1">
            <li>Mark absolute center.</li>
            <li>Draw <span className="text-white font-bold">{divisions}</span> radial lines (one every {(360/divisions).toFixed(1)}°).</li>
          </ul>
        </section>

        <section>
          <h3 className="text-emerald-300 font-semibold mb-2">2. Concentric Circles</h3>
          <div className="grid grid-cols-2 gap-2">
            {sortedRadiiList.map((item) => (
              <div key={item.i} className="bg-gray-700/50 p-2 rounded flex justify-between items-center">
                <span className="text-xs text-gray-400">Circle C{item.rank}</span>
                <div className="text-right">
                    <span className="text-sm font-mono text-white block leading-tight">{format(item.r * radius)} cm</span>
                    <span className="text-[10px] font-mono text-gray-500 block leading-tight">{toMm(item.r * radius)} mm</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h3 className="text-emerald-300 font-semibold mb-2">3. Taping Instructions</h3>
          {segments.length === 0 && freehandPaths.length === 0 ? (
            <p className="text-gray-500 italic">No lines drawn yet. Connect dots or draw freehand to generate instructions.</p>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-gray-400 mb-2">Execute the following steps:</p>
              
              {/* Grid Lines */}
              {segments.map((seg, i) => {
                // Determine Labels based on Rank
                const startRank = seg.start.rIndex === -1 ? null : radiusRanks[seg.start.rIndex];
                const endRank = seg.end.rIndex === -1 ? null : radiusRanks[seg.end.rIndex];

                const startR = startRank ? `Circle C${startRank}` : "Center";
                const endR = endRank ? `Circle C${endRank}` : "Center";
                
                const angleDiff = seg.end.angleIndex - seg.start.angleIndex;
                const angleText = angleDiff === 0 
                  ? "on the same radial line" 
                  : `offset by ${Math.abs(angleDiff)} spoke${Math.abs(angleDiff) !== 1 ? 's' : ''} (${angleDiff > 0 ? 'CW' : 'CCW'})`;

                return (
                  <div key={seg.id} className="flex gap-2 items-start border-l-2 border-emerald-600 pl-3">
                    <span className="text-gray-500 font-mono text-xs mt-0.5">L{i+1}.</span>
                    <div>
                      <p className="text-emerald-200 font-mono text-xs font-bold mb-0.5">
                        [{seg.repeats}x Repetitions]
                      </p>
                      <p>
                        Connect <span className="text-white">{startR}</span> to <span className="text-white">{endR}</span> {angleText}.
                      </p>
                    </div>
                  </div>
                );
              })}

              {/* Freehand Notes */}
              {freehandPaths.length > 0 && (
                 <div className="mt-4 pt-4 border-t border-gray-700">
                    <h4 className="text-xs text-gray-400 mb-2 font-bold uppercase">Freehand Elements</h4>
                    {freehandPaths.map((path, i) => (
                      <div key={path.id} className="flex gap-2 items-start border-l-2 border-purple-500 pl-3 mb-2">
                        <span className="text-gray-500 font-mono text-xs mt-0.5">F{i+1}.</span>
                        <div>
                          <p className="text-purple-300 font-mono text-xs font-bold mb-0.5">
                             [{path.repeats}x Repetitions]
                          </p>
                          <p className="text-gray-400 text-xs italic">
                            Freehand organic curve. See visual reference for exact shape.
                          </p>
                        </div>
                      </div>
                    ))}
                 </div>
              )}
            </div>
          )}
        </section>

      </div>
    </div>
  );
};

export default BlueprintPanel;
