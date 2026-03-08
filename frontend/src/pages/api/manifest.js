import axios from 'axios';

export default async function handler(req, res) {
    try {
        // Determine the Backend API URL
        // We try to find it from environment or assume standard port
        const backendUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

        // Fetch company profile from backend
        const { data: company } = await axios.get(`${backendUrl}/company`);

        const manifest = {
            name: company.companyName || "Nishka",
            short_name: company.companyName?.substring(0, 10) || "JMS",
            description: "Professional Jewellery Management ERP",
            start_url: "/pos",
            display: "standalone",
            background_color: "#ffffff",
            theme_color: company.primaryColor || "#0f172a",
            icons: [
                {
                    src: "/api/icon?size=192",
                    sizes: "192x192",
                    type: "image/png",
                    purpose: "any maskable"
                },
                {
                    src: "/api/icon?size=512",
                    sizes: "512x512",
                    type: "image/png",
                    purpose: "any maskable"
                }
            ],
            orientation: "any"
        };

        res.status(200).json(manifest);
    } catch (error) {
        console.error('Manifest generation error:', error);
        // Fallback to a default manifest if backend is down
        res.status(200).json({
            name: "Nishka",
            short_name: "JMS",
            start_url: "/pos",
            display: "standalone",
            icons: [
                { src: "/icon-192x192.png", sizes: "192x192", type: "image/png" },
                { src: "/icon-512x512.png", sizes: "512x512", type: "image/png" }
            ]
        });
    }
}
