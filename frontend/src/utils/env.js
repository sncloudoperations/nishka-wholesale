export const validateEnv = () => {
    const required = {
        NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
        NEXT_PUBLIC_SOCKET_URL: process.env.NEXT_PUBLIC_SOCKET_URL
    };

    const missing = Object.entries(required)
        .filter(([_, value]) => !value)
        .map(([key]) => key);

    if (missing.length > 0) {
        if (typeof window !== 'undefined') {
            console.error('❌ Missing required frontend environment variables:', missing);
        } else {
            console.warn('⚠️ Build-time environment variables missing:', missing);
        }
    } else {
        console.log('✅ Frontend environment validated.');
    }

    return {
        apiUrl: process.env.NEXT_PUBLIC_API_URL,
        socketUrl: process.env.NEXT_PUBLIC_SOCKET_URL
    };
};

export const getApiUrl = () => {
    // 1. High priority: Explicitly set environment variable
    if (process.env.NEXT_PUBLIC_API_URL) {
        return process.env.NEXT_PUBLIC_API_URL;
    }

    // 2. Browser context fallback logic
    if (typeof window !== 'undefined') {
        const { hostname, protocol, port } = window.location;

        // If on localhost or an IP, assume the backend is on port 5000 (standard dev port)
        if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname.match(/^\d+\.\d+\.\d+\.\d+$/)) {
            return `http://${hostname}:5000/api`;
        }

        // For production VPS: if we're on a domain but NO API url is provided,
        // assume the backend is served via reverse proxy on the same host at /api
        return '/api';
    }

    // 3. SSR context fallback
    return 'http://127.0.0.1:5000/api';
};

export const getSocketUrl = () => {
    if (process.env.NEXT_PUBLIC_SOCKET_URL) {
        return process.env.NEXT_PUBLIC_SOCKET_URL;
    }

    // In Browser: fallback to current hostname on port 5000 for local network access
    if (typeof window !== 'undefined') {
        const { hostname, protocol } = window.location;
        if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname.match(/^\d+\.\d+\.\d+\.\d+$/)) {
            return `${protocol === 'https:' ? 'wss:' : 'http:'}//${hostname}:5000`;
        }
    }

    console.warn('⚠️ NEXT_PUBLIC_SOCKET_URL is not defined! Falling back to 127.0.0.1');
    return 'http://127.0.0.1:5000';
};
