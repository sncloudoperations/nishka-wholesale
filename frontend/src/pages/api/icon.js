import axios from 'axios';

export default async function handler(req, res) {
    try {
        const backendUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
        const serverUrl = backendUrl.replace('/api', '');

        // Fetch company profile to get the logo URL
        const { data: company } = await axios.get(`${backendUrl}/company`);

        if (company.logoUrl) {
            // Redirect to the actual logo file
            // PWA manifest icons often require full URLs or absolute paths from the root
            res.redirect(`${serverUrl}${company.logoUrl}`);
        } else {
            // Fallback to default icon if no logo is set
            res.redirect('/icon-512x512.png');
        }
    } catch (error) {
        console.error('Icon redirection error:', error);
        res.redirect('/icon-512x512.png');
    }
}
