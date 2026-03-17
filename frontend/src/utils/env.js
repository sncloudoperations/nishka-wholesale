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
        const { hostname } = window.location;

        // If on localhost or an IP, assume the backend is on port 5000 (standard dev port)
        if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname.match(/^\d+\.\d+\.\d+\.\d+$/)) {
            // Standardize to 127.0.0.1 to avoid localhost vs 127.0.0.1 mismatches
            const targetHost = (hostname === 'localhost') ? '127.0.0.1' : hostname;
            const url = `http://${targetHost}:5000/api`;
            console.log(`[Env] Backend API URL: ${url}`);
            return url;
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

    // In Browser context
    if (typeof window !== 'undefined') {
        const { hostname, protocol, origin } = window.location;
        
        // If on localhost or an IP, assume the backend is on port 5000
        if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname.match(/^\d+\.\d+\.\d+\.\d+$/)) {
            const targetHost = (hostname === 'localhost') ? '127.0.0.1' : hostname;
            return `${protocol === 'https:' ? 'wss:' : 'http:'}//${targetHost}:5000`;
        }

        // For production VPS: if we're on a domain but NO explicit socket URL is provided,
        // assume the socket is served on the same origin (handled by Nginx reverse proxy)
        return origin;
    }

    // SSR or fallback
    return 'http://127.0.0.1:5000';
};
