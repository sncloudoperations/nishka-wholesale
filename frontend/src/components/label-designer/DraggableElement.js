import React, { useRef, useEffect } from 'react';
import Draggable from 'react-draggable';
import { ResizableBox } from 'react-resizable';
import 'react-resizable/css/styles.css';

const DraggableElement = ({ element, isSelected, onSelect, onChange, scale = 1 }) => {
    const nodeRef = useRef(null);

    // Convert mm to pixels (4px per mm is current constant in parent)
    const MM_TO_PX = 4;

    const handleDrag = (e, data) => {
        onChange(element.id, {
            xPosition: data.x / MM_TO_PX,
            yPosition: data.y / MM_TO_PX
        });
    };

    const handleResize = (e, { size }) => {
        onChange(element.id, {
            width: size.width / MM_TO_PX,
            height: size.height / MM_TO_PX
        });
    };

    return (
        <Draggable
            nodeRef={nodeRef}
            position={{ x: element.xPosition * MM_TO_PX, y: element.yPosition * MM_TO_PX }}
            onStop={handleDrag}
            onStart={() => onSelect(element.id)}
            bounds="parent"
            scale={scale} // Pass scale to draggable for correct delta calculation
            grid={[MM_TO_PX, MM_TO_PX]} // Snap to 1mm grid
        >
            <div ref={nodeRef}
                className={`absolute cursor-move group ${isSelected ? 'z-50' : 'z-10'}`}
                style={{
                    top: 0, left: 0,
                    transformOrigin: 'top left'
                }}
                onClick={(e) => {
                    e.stopPropagation();
                    onSelect(element.id);
                }}
            >
                <ResizableBox
                    width={element.width ? element.width * MM_TO_PX : (element.type === 'BARCODE' ? 100 : 100)}
                    height={element.height ? element.height * MM_TO_PX : 24}
                    axis={element.type === 'LINE' ? 'both' : (element.type === 'BARCODE' ? 'x' : 'both')}
                    onResizeStop={handleResize}
                    draggableOpts={{ enableUserSelectHack: false }}
                    minConstraints={[10, 10]}
                    maxConstraints={[500, 500]}
                    className={`relative ${isSelected ? 'ring-2 ring-blue-500' : 'hover:ring-1 hover:ring-blue-300'}`}
                >
                    <div className="w-full h-full flex items-center justify-center overflow-hidden bg-white/50"
                        style={{
                            fontFamily: element.fontFamily === '0' ? 'Arial' : 'Courier New',
                            fontSize: `${element.fontSize}px`, // Simple mapping
                            fontWeight: element.isBold ? 'bold' : 'normal',
                            transform: `rotate(${element.rotation}deg)`
                        }}
                    >
                        {element.type === 'BARCODE' ? (
                            <div className="flex flex-col items-center">
                                <div className="h-full w-full bg-black/10 flex items-center justify-center text-[10px]">
                                    ||| || ||| ||
                                </div>
                            </div>
                        ) : (
                            <span>{element.staticText || `{${element.fieldName}}`}</span>
                        )}
                    </div>
                </ResizableBox>
            </div>
        </Draggable>
    );
};

export default DraggableElement;
