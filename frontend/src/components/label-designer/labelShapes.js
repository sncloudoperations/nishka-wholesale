export const LABEL_SHAPES = [
    {
        id: 'rectangular',
        name: 'Rectangular (Standard)',
        // Standard rectangle, no special masking needed usually, or just a box
        mask: null
    },
    {
        id: 'dumbbell',
        name: 'Dumbbell (Ring Tag)',
        // A shape that resembles a dumbbell: two rectangular areas connected by a thin bridge.
        // We'll use a CSS mask or background to visualize this.
        // For a 50mm x 25mm label:
        // Left part: Printable
        // Middle: Bridge (Non-printable)
        // Right: Printable (often folded)
        // Let's assume standard Dumbbell tag: 
        // Total width might be longer, usually wrapped around ring.
        // Visual representation: Gray out the center strip.
        mask: (width, height) => (
            <div className="absolute inset-0 pointer-events-none z-0" style={{ display: 'flex' }}>
                {/* Left Printable Area */}
                <div style={{ width: '40%', height: '100%', background: 'transparent', border: '1px solid #94a3b8', borderRight: 'none', borderRadius: '4px 0 0 4px' }}></div>

                {/* Center Bridge (Dumbbell Strap) */}
                <div style={{ width: '20%', height: '100%', display: 'flex', flexDirection: 'column' }}>
                    {/* Top Cutout */}
                    <div style={{ flex: 1, background: '#f1f5f9', borderBottom: '1px solid #94a3b8' }}></div>
                    {/* Strap */}
                    <div style={{ height: '30%', background: 'rgba(255,255,255,0.5)', borderLeft: '1px dashed #94a3b8', borderRight: '1px dashed #94a3b8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <span className="text-[6px] text-slate-400 -rotate-90">STRAP</span>
                    </div>
                    {/* Bottom Cutout */}
                    <div style={{ flex: 1, background: '#f1f5f9', borderTop: '1px solid #94a3b8' }}></div>
                </div>

                {/* Right Printable Area */}
                <div style={{ width: '40%', height: '100%', background: 'transparent', border: '1px solid #94a3b8', borderLeft: 'none', borderRadius: '0 4px 4px 0' }}></div>
            </div>
        )
    },
    {
        id: 'rattail',
        name: 'Rat Tail (Long Tail)',
        mask: (width, height) => (
            <div className="absolute inset-0 pointer-events-none z-0" style={{ display: 'flex' }}>
                {/* Left Printable Area */}
                <div style={{ width: '60%', height: '100%', background: 'transparent', border: '1px solid #94a3b8', borderRight: 'none', borderRadius: '4px 0 0 4px' }}></div>

                {/* Right Tail */}
                <div style={{ width: '40%', height: '100%', display: 'flex', flexDirection: 'column' }}>
                    {/* Top Cutout */}
                    <div style={{ flex: 1, background: '#f1f5f9', borderBottom: '1px solid #94a3b8', borderLeft: '1px solid #94a3b8' }}></div>
                    {/* Tail */}
                    <div style={{ height: '20%', background: 'rgba(255,255,255,0.5)', borderRight: '1px solid #94a3b8', borderTop: '1px solid #94a3b8', borderBottom: '1px solid #94a3b8', borderRadius: '0 4px 4px 0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <span className="text-[6px] text-slate-400">TAIL</span>
                    </div>
                    {/* Bottom Cutout */}
                    <div style={{ flex: 1, background: '#f1f5f9', borderTop: '1px solid #94a3b8', borderLeft: '1px solid #94a3b8' }}></div>
                </div>
            </div>
        )
    },
    {
        id: 'butterfly',
        name: 'Butterfly / Bow Tie',
        mask: (width, height) => (
            <div className="absolute inset-0 pointer-events-none z-0" style={{ display: 'flex' }}>
                {/* Left Wing */}
                <div style={{ width: '40%', height: '100%', background: 'transparent', border: '1px solid #94a3b8', borderRight: 'none', borderRadius: '8px 0 0 8px' }}></div>

                {/* Center Bridge */}
                <div style={{ width: '20%', height: '100%', display: 'flex', flexDirection: 'column' }}>
                    <div style={{ flex: 1, background: '#f1f5f9', borderBottom: '1px solid #94a3b8', borderRadius: '0 0 50% 50%' }}></div>
                    <div style={{ height: '30%', background: 'rgba(255,255,255,0.5)', borderLeft: '1px dashed #94a3b8', borderRight: '1px dashed #94a3b8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <span className="text-[6px] text-slate-400 -rotate-90">STRAP</span>
                    </div>
                    <div style={{ flex: 1, background: '#f1f5f9', borderTop: '1px solid #94a3b8', borderRadius: '50% 50% 0 0' }}></div>
                </div>

                {/* Right Wing */}
                <div style={{ width: '40%', height: '100%', background: 'transparent', border: '1px solid #94a3b8', borderLeft: 'none', borderRadius: '0 8px 8px 0' }}></div>
            </div>
        )
    },
    {
        id: 't_shape',
        name: 'T-Shape (Vertical Tail)',
        mask: (width, height) => (
            <div className="absolute inset-0 pointer-events-none z-0" style={{ display: 'flex', flexDirection: 'column' }}>
                {/* Top Block */}
                <div style={{ height: '40%', width: '100%', display: 'flex' }}>
                    {/* Main Label Body */}
                    <div style={{ flex: 1, background: 'transparent', border: '1px solid #94a3b8', borderRadius: '4px 4px 0 0' }}></div>
                </div>

                {/* Bottom Section with Tail */}
                <div style={{ flex: 1, width: '100%', display: 'flex' }}>
                    {/* Left Cutout */}
                    <div style={{ flex: 1, background: '#f1f5f9', borderTop: '1px solid #94a3b8', borderRight: '1px solid #94a3b8' }}></div>
                    {/* Tail */}
                    <div style={{ width: '20%', background: 'rgba(255,255,255,0.5)', borderRight: '1px solid #94a3b8', borderLeft: '1px solid #94a3b8', borderBottom: '1px solid #94a3b8', borderRadius: '0 0 4px 4px', display: 'flex', justifyContent: 'center', paddingTop: '4px' }}>
                        <span className="text-[6px] text-slate-400" tyle={{ writingMode: 'vertical-rl' }}>TAIL</span>
                    </div>
                    {/* Right Cutout */}
                    <div style={{ flex: 1, background: '#f1f5f9', borderTop: '1px solid #94a3b8', borderLeft: '1px solid #94a3b8' }}></div>
                </div>
            </div>
        )
    },
    {
        id: 'loop_tag',
        name: 'Loop / Spectacle Tag',
        mask: (width, height) => (
            <div className="absolute inset-0 pointer-events-none z-0" style={{ display: 'flex' }}>
                {/* Left Round */}
                <div style={{ width: '35%', height: '100%', background: 'transparent', border: '1px solid #94a3b8', borderRight: 'none', borderRadius: '50% 0 0 50%' }}></div>

                {/* Bridge */}
                <div style={{ width: '30%', height: '100%', display: 'flex', flexDirection: 'column' }}>
                    <div style={{ flex: 1, background: '#f1f5f9', borderBottom: '1px solid #94a3b8' }}></div>
                    <div style={{ height: '20%', background: 'rgba(255,255,255,0.5)', borderLeft: '1px dashed #94a3b8', borderRight: '1px dashed #94a3b8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <span className="text-[6px] text-slate-400 -rotate-90">LOOP</span>
                    </div>
                    <div style={{ flex: 1, background: '#f1f5f9', borderTop: '1px solid #94a3b8' }}></div>
                </div>

                {/* Right Round */}
                <div style={{ width: '35%', height: '100%', background: 'transparent', border: '1px solid #94a3b8', borderLeft: 'none', borderRadius: '0 50% 50% 0' }}></div>
            </div>
        )
    }
];
