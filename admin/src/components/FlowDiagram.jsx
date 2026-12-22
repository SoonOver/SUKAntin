import { useMemo } from 'react';
import { Background, Controls, Handle, MarkerType, Position, ReactFlow } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { layoutFlow } from '../lib/flow-layout.js';

function StatusNode({ data }) {
  return (
    <div className={`status-node is-${String(data.status || '').toLowerCase()}`}>
      <Handle type="target" position={Position.Left} />
      <span>{data.label}</span>
      <strong>{data.count}</strong>
      <Handle type="source" position={Position.Right} />
    </div>
  );
}

const nodeTypes = { status: StatusNode };

export function FlowDiagram({ flow, onSelect }) {
  const { nodes, edges, empty } = useMemo(() => layoutFlow(flow), [flow]);
  const decoratedEdges = useMemo(
    () => edges.map((edge) => ({ ...edge, markerEnd: { type: MarkerType.ArrowClosed, color: '#b8a99c' }, labelBgStyle: { fill: '#faf6f0' } })),
    [edges],
  );

  return (
    <section className="panel flow-panel" aria-label="Diagram alur pesanan">
      <div className="panel-head">
        <h2>Alur pesanan & pembayaran</h2>
        {empty && <span className="pill pill-muted">Belum ada pesanan</span>}
      </div>
      <div className="flow-canvas">
        <ReactFlow
          nodes={nodes}
          edges={decoratedEdges}
          nodeTypes={nodeTypes}
          fitView
          nodesConnectable={false}
          nodesDraggable={false}
          elementsSelectable={false}
          onNodeClick={(event, node) => {
            if (String(node.id).startsWith('pay-')) return;
            onSelect?.({ id: node.id, data: { kind: 'order', status: node.data.status, label: node.data.label } });
          }}
        >
          <Background gap={18} color="#e7dcd2" />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
      <p className="flow-legend">Jumlah di node = pesanan saat ini (final: hari ini). Label panah = transisi hari ini.</p>
    </section>
  );
}
