import { useMemo } from 'react';
import { Background, Controls, Handle, Position, ReactFlow } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { layoutRelations } from '../lib/flow-layout.js';

function RelationNode({ data }) {
  const kindLabel = data.kind === 'kantin' ? 'Kantin' : data.kind === 'menu' ? 'Menu' : 'Pesanan';
  return (
    <div className={`relation-node is-${data.kind}`}>
      <Handle type="target" position={Position.Left} />
      <span>{kindLabel}</span>
      <b>{data.label}</b>
      {data.count !== null && data.count !== undefined && <strong>{data.count}</strong>}
      <Handle type="source" position={Position.Right} />
    </div>
  );
}

const nodeTypes = { relation: RelationNode };

export function RelationDiagram({ relations, onSelect }) {
  const { nodes, edges } = useMemo(() => layoutRelations(relations), [relations]);
  return (
    <section className="panel flow-panel" aria-label="Diagram relasi kantin, menu, dan pesanan">
      <div className="panel-head">
        <h2>Relasi kantin, menu, pesanan</h2>
      </div>
      <div className="flow-canvas">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          fitView
          nodesConnectable={false}
          nodesDraggable={false}
          onNodeClick={(event, node) => onSelect?.(node)}
        >
          <Background gap={18} color="#e7dcd2" />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
      <p className="flow-legend">Klik node untuk melihat detail. Angka di panah = jumlah agregat.</p>
    </section>
  );
}
