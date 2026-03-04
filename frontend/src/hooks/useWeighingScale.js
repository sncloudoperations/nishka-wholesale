import { useState, useEffect, useRef, useCallback } from 'react';

/**
 * useWeighingScale - React hook for Web Serial API weighing scale integration
 * 
 * @param {Object} settings - Scale configuration from WeighingScaleSetting
 * @returns {Object} - { connect, disconnect, isConnected, currentWeight, isStable, error, isSupported }
 */
export default function useWeighingScale(settings = {}) {
    const [isConnected, setIsConnected] = useState(false);
    const [currentWeight, setCurrentWeight] = useState(0);
    const [isStable, setIsStable] = useState(false);
    const [error, setError] = useState(null);

    const portRef = useRef(null);
    const readerRef = useRef(null);
    const readingRef = useRef(false);
    const lastWeightRef = useRef(0);
    const stabilityTimerRef = useRef(null);
    const bufferRef = useRef('');

    // Check if Web Serial API is supported
    const isSupported = typeof navigator !== 'undefined' && 'serial' in navigator;

    const {
        baudRate = 9600,
        dataBits = 8,
        stopBits = 1,
        parity = 'none',
        flowControl = 'none',
        weightRegex = '([\\d.]+)',
        decimalPlaces = 3,
        stabilityDelay = 500,
        lineEnding = '\\r\\n',
    } = settings;

    // Parse weight from raw data using configured regex
    const parseWeight = useCallback((rawData) => {
        try {
            const regex = new RegExp(weightRegex);
            const match = rawData.match(regex);
            if (match && match[1]) {
                const weight = parseFloat(match[1]);
                if (!isNaN(weight) && weight >= 0) {
                    return parseFloat(weight.toFixed(decimalPlaces));
                }
            }
        } catch (e) {
            console.warn('Weight parse error:', e);
        }
        return null;
    }, [weightRegex, decimalPlaces]);

    // Check stability - weight hasn't changed for stabilityDelay ms
    const checkStability = useCallback((weight) => {
        if (stabilityTimerRef.current) {
            clearTimeout(stabilityTimerRef.current);
        }

        if (Math.abs(weight - lastWeightRef.current) < 0.001) {
            // Weight same as last reading, start stability timer
            stabilityTimerRef.current = setTimeout(() => {
                setIsStable(true);
            }, stabilityDelay);
        } else {
            setIsStable(false);
            lastWeightRef.current = weight;
        }
    }, [stabilityDelay]);

    // Read loop for serial data
    const readLoop = useCallback(async (reader) => {
        const decoder = new TextDecoder();
        bufferRef.current = '';

        // Determine the actual line ending characters
        const actualLineEnding = lineEnding
            .replace(/\\r/g, '\r')
            .replace(/\\n/g, '\n');

        while (readingRef.current) {
            try {
                const { value, done } = await reader.read();
                if (done) break;

                const chunk = decoder.decode(value, { stream: true });
                bufferRef.current += chunk;

                // Process complete lines
                const lines = bufferRef.current.split(actualLineEnding);
                // Keep the last (possibly incomplete) chunk in buffer
                bufferRef.current = lines.pop() || '';

                for (const line of lines) {
                    const trimmed = line.trim();
                    if (!trimmed) continue;

                    const weight = parseWeight(trimmed);
                    if (weight !== null) {
                        setCurrentWeight(weight);
                        checkStability(weight);
                    }
                }
            } catch (err) {
                if (readingRef.current) {
                    console.error('Scale read error:', err);
                    setError('Connection lost. Please reconnect.');
                    setIsConnected(false);
                    readingRef.current = false;
                }
                break;
            }
        }
    }, [parseWeight, checkStability, lineEnding]);

    // Disconnect from scale
    const disconnect = useCallback(async () => {
        readingRef.current = false;

        if (stabilityTimerRef.current) {
            clearTimeout(stabilityTimerRef.current);
        }

        try {
            if (readerRef.current) {
                await readerRef.current.cancel();
                readerRef.current.releaseLock();
                readerRef.current = null;
            }

            if (portRef.current) {
                await portRef.current.close();
                portRef.current = null;
            }
        } catch (err) {
            console.error('Disconnect error:', err);
        }

        setIsConnected(false);
        setCurrentWeight(0);
        setIsStable(false);
        setError(null);
        lastWeightRef.current = 0;
        bufferRef.current = '';
    }, []);

    // Connect to scale
    const connect = useCallback(async () => {
        if (!isSupported) {
            setError('Web Serial API is not supported in this browser. Use Chrome or Edge.');
            return false;
        }

        try {
            setError(null);

            // If already connected, disconnect first
            if (isConnected || portRef.current) {
                await disconnect();
            }

            // Request port access from user
            let port;
            try {
                port = await navigator.serial.requestPort();
            } catch (err) {
                if (err.name === 'NotFoundError') {
                    // User cancelled the selection
                    console.log('User cancelled serial port selection');
                    return false;
                }
                throw err;
            }

            // Check if port is already open (though requestPort should give us a fresh handle)
            // but just in case of lingering state
            if (port.readable || port.writable) {
                console.warn('Selected port is already open. Attempting to close first...');
                try { await port.close(); } catch (e) { }
            }

            // Open with configured settings
            await port.open({
                baudRate: baudRate,
                dataBits: dataBits,
                stopBits: stopBits,
                parity: parity,
                flowControl: flowControl,
            });

            portRef.current = port;
            readingRef.current = true;

            // Start reading
            const reader = port.readable.getReader();
            readerRef.current = reader;
            setIsConnected(true);

            // Start the read loop (non-blocking)
            readLoop(reader).catch(console.error);

            return true;
        } catch (err) {
            if (err.name === 'SecurityError') {
                setError('Serial port access denied by browser.');
            } else if (err.name === 'NetworkError') {
                setError('Scale connection busy. Please ensure no other programs (like weighing scale drivers or terminals) are using this COM port.');
            } else if (err.name === 'InvalidStateError') {
                setError('Port is already open. Please refresh and try again.');
            } else {
                setError(`Connection failed: ${err.message}`);
            }
            console.error('Scale connect error:', err);
            return false;
        }
    }, [isSupported, isConnected, baudRate, dataBits, stopBits, parity, flowControl, readLoop, disconnect]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            readingRef.current = false;
            if (stabilityTimerRef.current) {
                clearTimeout(stabilityTimerRef.current);
            }
            if (readerRef.current) {
                readerRef.current.cancel().catch(() => { });
            }
            if (portRef.current) {
                portRef.current.close().catch(() => { });
            }
        };
    }, []);

    return {
        connect,
        disconnect,
        isConnected,
        currentWeight,
        isStable,
        error,
        isSupported,
    };
}
